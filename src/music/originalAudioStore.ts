/**
 * Local-only IndexedDB + in-memory store for user-imported original audio tracks.
 * Audio bytes NEVER leave the browser (never uploaded to Firestore or remote servers).
 */

export type OriginalAudioMode = "original_only" | "original_asmr" | "synth_only";

export interface OriginalAudioRecord {
  songId: string;
  fileName: string;
  mimeType: string;
  audioBytes: ArrayBuffer;
  startOffsetSec: number;
  durationSec: number;
  bpm: number;
  mode: OriginalAudioMode;
  updatedAt: number;
}

export interface LoadedOriginalAudio {
  songId: string;
  fileName: string;
  buffer: AudioBuffer;
  startOffsetSec: number;
  durationSec: number;
  bpm: number;
  mode: OriginalAudioMode;
}

const DB_NAME = "orbital_chime_original_audio_v1";
const STORE_NAME = "tracks";
const DB_VERSION = 1;

// Fast in-memory cache of decoded AudioBuffers keyed by songId
const memoryCache = new Map<string, LoadedOriginalAudio>();

let dbPromise: Promise<IDBDatabase | null> | null = null;

function openAudioDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === "undefined") return Promise.resolve(null);
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: "songId" });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
  return dbPromise;
}

/**
 * Saves an imported original audio clip locally in IndexedDB and primes the memory cache
 * with its already-decoded AudioBuffer for instant zero-latency playback.
 */
export async function saveOriginalAudioLocal(
  record: Omit<OriginalAudioRecord, "updatedAt">,
  decodedBuffer?: AudioBuffer
): Promise<LoadedOriginalAudio | null> {
  const fullRecord: OriginalAudioRecord = {
    ...record,
    updatedAt: Date.now(),
  };

  let loaded: LoadedOriginalAudio | null = null;
  if (decodedBuffer) {
    loaded = {
      songId: fullRecord.songId,
      fileName: fullRecord.fileName,
      buffer: decodedBuffer,
      startOffsetSec: fullRecord.startOffsetSec,
      durationSec: fullRecord.durationSec,
      bpm: fullRecord.bpm,
      mode: fullRecord.mode,
    };
    memoryCache.set(fullRecord.songId, loaded);
  }

  const db = await openAudioDb();
  if (db) {
    await new Promise<void>((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, "readwrite");
        tx.objectStore(STORE_NAME).put(fullRecord);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
        tx.onabort = () => resolve();
      } catch {
        resolve();
      }
    });
  }
  return loaded;
}

interface BundledOriginalAudioSpec {
  url: string;
  fileName: string;
  startOffsetSec: number;
  durationSec: number;
  bpm: number;
  defaultMode: OriginalAudioMode;
}

const BUNDLED_ORIGINAL_AUDIO: Record<string, BundledOriginalAudioSpec> = {
  creator_forget_pogo: {
    url: "./assets/aistudio/Download-_1__d18ee3ac.mp3",
    fileName: "Forget — Pogo (Original).mp3",
    startOffsetSec: 0.14,
    durationSec: 15.6,
    bpm: 108,
    defaultMode: "original_only",
  },
  forget_pogo: {
    url: "./assets/aistudio/Download-_1__d18ee3ac.mp3",
    fileName: "Forget — Pogo (Original).mp3",
    startOffsetSec: 0.14,
    durationSec: 15.6,
    bpm: 108,
    defaultMode: "original_only",
  },
  creator_forget_pogo_vocal: {
    url: "./assets/aistudio/Download-_1__d18ee3ac.mp3",
    fileName: "Forget — Pogo (Original).mp3",
    startOffsetSec: 0.14,
    durationSec: 15.6,
    bpm: 108,
    defaultMode: "original_only",
  },
  forget_pogo_vocal: {
    url: "./assets/aistudio/Download-_1__d18ee3ac.mp3",
    fileName: "Forget — Pogo (Original).mp3",
    startOffsetSec: 0.14,
    durationSec: 15.6,
    bpm: 108,
    defaultMode: "original_only",
  },
};

const MODE_PREF_PREFIX = "orbital_chime_orig_mode_";

function readModePref(songId: string, fallback: OriginalAudioMode): OriginalAudioMode {
  try {
    if (typeof localStorage === "undefined") return fallback;
    const raw = localStorage.getItem(`${MODE_PREF_PREFIX}${songId}`);
    if (raw === "original_only" || raw === "original_asmr" || raw === "synth_only") {
      return raw;
    }
  } catch {
    // ignore storage errors
  }
  return fallback;
}

function writeModePref(songId: string, mode: OriginalAudioMode): void {
  try {
    if (typeof localStorage === "undefined") return;
    localStorage.setItem(`${MODE_PREF_PREFIX}${songId}`, mode);
  } catch {
    // ignore storage errors
  }
}

export function getBundledOriginalAudioMode(songId: string): OriginalAudioMode | null {
  const spec = BUNDLED_ORIGINAL_AUDIO[songId];
  if (!spec) return null;
  return readModePref(songId, spec.defaultMode);
}

/**
 * Loads and decodes a song's local original audio track if one exists
 * (either user-imported in IndexedDB or bundled locally for creator tracks).
 * Returns immediately from memory cache when already decoded.
 */
export async function loadOriginalAudioLocal(
  songId: string,
  audioCtx: AudioContext | null
): Promise<LoadedOriginalAudio | null> {
  const cached = memoryCache.get(songId);
  if (cached) return cached;

  const ctx =
    audioCtx ??
    (typeof window !== "undefined"
      ? new (window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)()
      : null);
  if (!ctx) return null;

  const db = await openAudioDb();
  if (db) {
    const record = await new Promise<OriginalAudioRecord | null>((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, "readonly");
        const req = tx.objectStore(STORE_NAME).get(songId);
        req.onsuccess = () => resolve((req.result as OriginalAudioRecord | undefined) ?? null);
        req.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });

    if (record && record.audioBytes && record.audioBytes.byteLength > 0) {
      try {
        const buffer = await ctx.decodeAudioData(record.audioBytes.slice(0));
        const loaded: LoadedOriginalAudio = {
          songId: record.songId,
          fileName: record.fileName,
          buffer,
          startOffsetSec: record.startOffsetSec,
          durationSec: record.durationSec,
          bpm: record.bpm,
          mode: record.mode ?? "original_only",
        };
        memoryCache.set(songId, loaded);
        return loaded;
      } catch {
        // Fall through to bundled spec if decode fails
      }
    }
  }

  const bundled = BUNDLED_ORIGINAL_AUDIO[songId];
  if (!bundled || typeof fetch === "undefined") {
    return null;
  }

  try {
    const res = await fetch(bundled.url);
    if (!res.ok) return null;
    const bytes = await res.arrayBuffer();
    if (!bytes || bytes.byteLength === 0) return null;
    const buffer = await ctx.decodeAudioData(bytes.slice(0));
    const loaded: LoadedOriginalAudio = {
      songId,
      fileName: bundled.fileName,
      buffer,
      startOffsetSec: bundled.startOffsetSec,
      durationSec: Math.min(
        bundled.durationSec,
        Math.max(1, buffer.duration - bundled.startOffsetSec)
      ),
      bpm: bundled.bpm,
      mode: readModePref(songId, bundled.defaultMode),
    };
    memoryCache.set(songId, loaded);
    return loaded;
  } catch {
    return null;
  }
}

export async function updateOriginalAudioModeLocal(
  songId: string,
  mode: OriginalAudioMode
): Promise<void> {
  writeModePref(songId, mode);
  const cached = memoryCache.get(songId);
  if (cached) {
    cached.mode = mode;
  }

  const db = await openAudioDb();
  if (!db) return;

  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, "readwrite");
      const store = tx.objectStore(STORE_NAME);
      const getReq = store.get(songId);
      getReq.onsuccess = () => {
        const rec = getReq.result as OriginalAudioRecord | undefined;
        if (rec) {
          rec.mode = mode;
          rec.updatedAt = Date.now();
          store.put(rec);
        }
      };
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
      tx.onabort = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function deleteOriginalAudioLocal(songId: string): Promise<void> {
  memoryCache.delete(songId);
  const db = await openAudioDb();
  if (!db) return;

  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).delete(songId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
      tx.onabort = () => resolve();
    } catch {
      resolve();
    }
  });
}

export function getCachedOriginalAudio(songId: string): LoadedOriginalAudio | null {
  return memoryCache.get(songId) ?? null;
}
