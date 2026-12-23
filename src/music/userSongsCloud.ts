import type { User } from "firebase/auth";
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from "firebase/firestore";
import type { DrumId, MelodicInstrumentId } from "../audio/instruments/types.ts";
import {
  buildCreatorPersonalSongDrafts,
  isVerifiedCreatorEmail,
} from "../data/creatorPersonalSongs.ts";
import { db, handleFirestoreError, OperationType } from "../firebase.ts";
import type {
  CustomSongDraft,
  DrumNoteInput,
  SongNoteInput,
} from "./midi/MidiToMarbleSong.ts";

export type UserSongSource =
  | "custom"
  | "midi"
  | "mp3"
  | "creator_vault"
  | "imported";

const VALID_VOICES = new Set<MelodicInstrumentId>([
  "marimba",
  "brass",
  "ceramic",
  "bass",
  "piano",
  "feltPiano",
  "harp",
  "kalimba",
  "celesta",
  "guitar",
  "vibraphone",
  "electricPiano",
  "strings",
  "koto",
  "musicBox",
  "synthLead",
  "subBass",
]);

const VALID_DRUMS = new Set<DrumId>([
  "kick",
  "snare",
  "hihat_closed",
  "hihat_open",
  "clap",
  "shaker",
]);

const VALID_SOURCES = new Set<UserSongSource>([
  "custom",
  "midi",
  "mp3",
  "creator_vault",
  "imported",
]);

const ID_REGEX = /^[a-zA-Z0-9_-]+$/;
const MAX_TITLE_LENGTH = 120;
const MAX_DISPLAY_NAME_LENGTH = 80;
const MAX_NOTES_PER_LANE = 512;
const VOCAL_NOTES_SIDECAR_KEY = "orbital_chime_vocal_notes_v1";

function readVocalNotesSidecarMap(): Record<string, SongNoteInput[]> {
  try {
    if (typeof localStorage === "undefined") return {};
    const raw = localStorage.getItem(VOCAL_NOTES_SIDECAR_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? (parsed as Record<string, SongNoteInput[]>) : {};
  } catch {
    return {};
  }
}

function readVocalNotesSidecar(songId: string): SongNoteInput[] {
  const map = readVocalNotesSidecarMap();
  const list = map[songId];
  return Array.isArray(list) ? list : [];
}

function saveVocalNotesSidecar(songId: string, notes: SongNoteInput[]): void {
  try {
    if (typeof localStorage === "undefined") return;
    const map = readVocalNotesSidecarMap();
    if (notes.length > 0) {
      map[songId] = notes;
    } else {
      delete map[songId];
    }
    localStorage.setItem(VOCAL_NOTES_SIDECAR_KEY, JSON.stringify(map));
  } catch {
    // Non-fatal storage quota / private mode
  }
}

function isPermissionDeniedError(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const e = err as { code?: unknown; message?: unknown };
  const code = typeof e.code === "string" ? e.code : "";
  const msg = typeof e.message === "string" ? e.message : "";
  return (
    code === "permission-denied" ||
    msg.includes("permission-denied") ||
    msg.includes("Missing or insufficient permissions")
  );
}

function omitVocalNotes<T extends { vocalNotes?: SongNoteInput[] }>(
  obj: T
): Omit<T, "vocalNotes"> {
  const { vocalNotes: _ignored, ...rest } = obj;
  void _ignored;
  return rest;
}

export function sanitizeFirestoreSongId(rawId: string): string {
  const cleaned = rawId.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 120);
  if (cleaned.length >= 1 && ID_REGEX.test(cleaned)) {
    return cleaned;
  }
  return `custom_${Date.now()}`;
}

function sanitizeVoice(voice: MelodicInstrumentId | string | undefined, fallback: MelodicInstrumentId): MelodicInstrumentId {
  if (voice && VALID_VOICES.has(voice as MelodicInstrumentId)) {
    return voice as MelodicInstrumentId;
  }
  return fallback;
}

function sanitizeNoteArray(notes: SongNoteInput[] | undefined, loopBeats: number): SongNoteInput[] {
  if (!Array.isArray(notes)) return [];
  const out: SongNoteInput[] = [];
  for (const n of notes) {
    if (out.length >= MAX_NOTES_PER_LANE) break;
    if (!n || typeof n.beat !== "number" || typeof n.midi !== "number") continue;
    if (!Number.isFinite(n.beat) || !Number.isFinite(n.midi)) continue;
    const beat = Math.max(0, Math.min(loopBeats, Math.round(n.beat * 100) / 100));
    const midi = Math.max(12, Math.min(127, Math.round(n.midi)));
    out.push({ beat, midi });
  }
  return out;
}

function sanitizeDrumArray(notes: DrumNoteInput[] | undefined, loopBeats: number): DrumNoteInput[] {
  if (!Array.isArray(notes)) return [];
  const out: DrumNoteInput[] = [];
  for (const n of notes) {
    if (out.length >= MAX_NOTES_PER_LANE) break;
    if (!n || typeof n.beat !== "number" || typeof n.drum !== "string") continue;
    if (!Number.isFinite(n.beat) || !VALID_DRUMS.has(n.drum as DrumId)) continue;
    const beat = Math.max(0, Math.min(loopBeats, Math.round(n.beat * 100) / 100));
    out.push({ beat, drum: n.drum as DrumId });
  }
  return out;
}

function sanitizeDisplayName(name: string | null | undefined): string {
  return (name ?? "").trim().slice(0, MAX_DISPLAY_NAME_LENGTH);
}

function buildValidatedSongFields(
  draft: CustomSongDraft,
  ownerId: string,
  source: UserSongSource
) {
  const safeId = sanitizeFirestoreSongId(draft.id);
  const title = (draft.title ?? "").trim().slice(0, MAX_TITLE_LENGTH) || "My Marble Melody";
  const bpm = Math.max(40, Math.min(240, Math.round(Number(draft.bpm) || 108)));
  const loopBeats = Math.max(4, Math.min(128, Math.round(Number(draft.loopBeats) || 16)));
  const gridStep: 0.25 | 0.5 = draft.gridStep === 0.25 ? 0.25 : 0.5;
  const leadVoice = sanitizeVoice(draft.leadVoice, "piano");
  const bassVoice = sanitizeVoice(draft.bassVoice, "bass");
  const safeSource: UserSongSource = VALID_SOURCES.has(source) ? source : "custom";

  return {
    id: safeId,
    ownerId,
    title,
    bpm,
    loopBeats,
    gridStep,
    leadVoice,
    bassVoice,
    vocalNotes: sanitizeNoteArray(draft.vocalNotes, loopBeats),
    melodyNotes: sanitizeNoteArray(draft.melodyNotes, loopBeats),
    harmonyNotes: sanitizeNoteArray(draft.harmonyNotes, loopBeats),
    bassNotes: sanitizeNoteArray(draft.bassNotes, loopBeats),
    drumNotes: sanitizeDrumArray(draft.drumNotes, loopBeats),
    source: safeSource,
  };
}

function docToCustomSongDraft(data: Record<string, unknown>, docId: string): CustomSongDraft {
  const createdAtRaw = data.createdAt;
  const createdAt =
    createdAtRaw instanceof Timestamp
      ? createdAtRaw.toMillis()
      : typeof createdAtRaw === "number"
        ? createdAtRaw
        : Date.now();
  const loopBeats = Math.max(4, Math.min(128, Number(data.loopBeats) || 16));
  const id = typeof data.id === "string" && data.id ? data.id : docId;
  let vocalNotes = sanitizeNoteArray(data.vocalNotes as SongNoteInput[], loopBeats);
  if (vocalNotes.length === 0) {
    const sidecar = readVocalNotesSidecar(id);
    if (sidecar.length > 0) {
      vocalNotes = sanitizeNoteArray(sidecar, loopBeats);
    } else if (id.startsWith("creator_")) {
      const builtIn = buildCreatorPersonalSongDrafts().find((d) => d.id === id);
      if (builtIn?.vocalNotes && builtIn.vocalNotes.length > 0) {
        vocalNotes = sanitizeNoteArray(builtIn.vocalNotes, loopBeats);
      }
    }
  }
  return {
    id,
    title: typeof data.title === "string" && data.title ? data.title : "My Song",
    bpm: Math.max(40, Math.min(240, Number(data.bpm) || 108)),
    loopBeats,
    gridStep: data.gridStep === 0.25 ? 0.25 : 0.5,
    leadVoice: sanitizeVoice(data.leadVoice as string, "piano"),
    bassVoice: sanitizeVoice(data.bassVoice as string, "bass"),
    vocalNotes,
    melodyNotes: sanitizeNoteArray(data.melodyNotes as SongNoteInput[], loopBeats),
    harmonyNotes: sanitizeNoteArray(data.harmonyNotes as SongNoteInput[], loopBeats),
    bassNotes: sanitizeNoteArray(data.bassNotes as SongNoteInput[], loopBeats),
    drumNotes: sanitizeDrumArray(data.drumNotes as DrumNoteInput[], loopBeats),
    createdAt,
  };
}

/**
 * Ensures the signed-in user's private workspace root (/users/{uid}) exists.
 * If and ONLY if the verified user is the creator, atomically migrates the 9 copyrighted
 * arrangements once into the creator's private /users/{uid}/songs collection.
 */
export async function ensureUserWorkspaceAndCreatorPack(user: User): Promise<void> {
  if (!user.uid || !user.emailVerified) return;
  const uid = user.uid;
  const userPath = `users/${uid}`;
  const userRef = doc(db, "users", uid);
  const isCreator = isVerifiedCreatorEmail(user.email, user.emailVerified);
  const displayName = sanitizeDisplayName(user.displayName);

  let existingSnap;
  try {
    existingSnap = await getDoc(userRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, userPath);
  }

  if (!existingSnap.exists()) {
    const batch = writeBatch(db);
    batch.set(userRef, {
      uid,
      displayName,
      creatorPackImported: isCreator,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    if (isCreator) {
      const creatorDrafts = buildCreatorPersonalSongDrafts();
      for (const draft of creatorDrafts) {
        const fields = buildValidatedSongFields(draft, uid, "creator_vault");
        const songRef = doc(db, "users", uid, "songs", fields.id);
        batch.set(songRef, {
          ...fields,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    }

    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, userPath);
    }
    return;
  }

  const data = existingSnap.data();
  if (isCreator && data?.creatorPackImported === false) {
    const batch = writeBatch(db);
    batch.update(userRef, {
      creatorPackImported: true,
      updatedAt: serverTimestamp(),
    });
    const creatorDrafts = buildCreatorPersonalSongDrafts();
    for (const draft of creatorDrafts) {
      const fields = buildValidatedSongFields(draft, uid, "creator_vault");
      const songRef = doc(db, "users", uid, "songs", fields.id);
      batch.set(songRef, {
        ...fields,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, userPath);
    }
    return;
  }

  // Seamless one-time upgrade for the creator's already-migrated "Cause I Love You" arrangement
  // when replacing the legacy 96 BPM draft with the exact 90 BPM 16th-note sheet music transcription.
  if (isCreator && data?.creatorPackImported === true) {
    const targetId = "creator_cause_i_love_you";
    const songRef = doc(db, "users", uid, "songs", targetId);
    try {
      const existingSong = await getDoc(songRef);
      if (existingSong.exists()) {
        const sData = existingSong.data();
        if (sData?.source === "creator_vault" && (sData?.bpm !== 90 || sData?.gridStep !== 0.25)) {
          const updatedDraft = buildCreatorPersonalSongDrafts().find((d) => d.id === targetId);
          if (updatedDraft) {
            const fields = buildValidatedSongFields(updatedDraft, uid, "creator_vault");
            await updateDoc(songRef, {
              title: fields.title,
              bpm: fields.bpm,
              loopBeats: fields.loopBeats,
              gridStep: fields.gridStep,
              leadVoice: fields.leadVoice,
              bassVoice: fields.bassVoice,
              vocalNotes: fields.vocalNotes,
              melodyNotes: fields.melodyNotes,
              harmonyNotes: fields.harmonyNotes,
              bassNotes: fields.bassNotes,
              drumNotes: fields.drumNotes,
              source: fields.source,
              updatedAt: serverTimestamp(),
            });
          }
        }
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `users/${uid}/songs/${targetId}`);
    }

    // Also seed any newly added creator vault tracks (e.g. Astronomia EDM, Forget - Pogo, Vocal/Lyric Edition) if not yet present.
    // Query via owner-scoped list (rather than getDoc on a non-existent ID) so strict Firestore rules pass cleanly.
    const autoSeedIds = [
      "creator_astronomia_coffin_dance",
      "creator_forget_pogo",
      "creator_forget_pogo_vocal",
    ];
    try {
      const existingListSnap = await getDocs(
        query(
          collection(db, "users", uid, "songs"),
          where("ownerId", "==", uid),
          limit(100)
        )
      );
      const existingIds = new Set(existingListSnap.docs.map((d) => d.id));
      const allCreatorDrafts = buildCreatorPersonalSongDrafts();
      for (const seedId of autoSeedIds) {
        const draft = allCreatorDrafts.find((d) => d.id === seedId);
        if (!draft) continue;
        const fields = buildValidatedSongFields(draft, uid, "creator_vault");
        if (fields.vocalNotes.length > 0) {
          saveVocalNotesSidecar(fields.id, fields.vocalNotes);
        }
        const seedRef = doc(db, "users", uid, "songs", seedId);
        if (!existingIds.has(seedId)) {
          try {
            await setDoc(seedRef, {
              ...fields,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          } catch (seedErr) {
            if (isPermissionDeniedError(seedErr)) {
              await setDoc(seedRef, {
                ...omitVocalNotes(fields),
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              });
            } else {
              throw seedErr;
            }
          }
        } else if (seedId === "creator_forget_pogo") {
          // One-time upgrade for Forget — Pogo to the 108 BPM / 28-beat Original Audio synced rail choreography
          const existingDoc = existingListSnap.docs.find((d) => d.id === seedId);
          const sData = existingDoc?.data();
          if (
            sData?.source === "creator_vault" &&
            (sData?.bpm !== 108 ||
              sData?.loopBeats !== 28 ||
              !Array.isArray(sData?.bassNotes) ||
              sData.bassNotes.length < 40)
          ) {
            await updateDoc(seedRef, {
              title: fields.title,
              bpm: fields.bpm,
              loopBeats: fields.loopBeats,
              gridStep: fields.gridStep,
              leadVoice: fields.leadVoice,
              bassVoice: fields.bassVoice,
              vocalNotes: fields.vocalNotes,
              melodyNotes: fields.melodyNotes,
              harmonyNotes: fields.harmonyNotes,
              bassNotes: fields.bassNotes,
              drumNotes: fields.drumNotes,
              source: fields.source,
              updatedAt: serverTimestamp(),
            });
          }
        }
      }
    } catch (error) {
      // Non-fatal: never block workspace load if seeding fails
      console.warn("Could not auto-seed new creator vault tracks:", error);
    }
  }
}

export async function fetchUserSongsCloud(uid: string): Promise<CustomSongDraft[]> {
  const songsPath = `users/${uid}/songs`;
  try {
    const q = query(
      collection(db, "users", uid, "songs"),
      where("ownerId", "==", uid),
      limit(100)
    );
    const snap = await getDocs(q);
    const songs = snap.docs.map((d) =>
      docToCustomSongDraft(d.data() as Record<string, unknown>, d.id)
    );
    songs.sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0));
    return songs;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, songsPath);
  }
}

export async function upsertUserSongCloud(
  user: User,
  draft: CustomSongDraft,
  source: UserSongSource = "custom"
): Promise<CustomSongDraft> {
  const uid = user.uid;
  const fields = buildValidatedSongFields(draft, uid, source);
  saveVocalNotesSidecar(fields.id, fields.vocalNotes);
  const songPath = `users/${uid}/songs/${fields.id}`;
  const songRef = doc(db, "users", uid, "songs", fields.id);

  let existsAlready = false;
  try {
    const existing = await getDoc(songRef);
    existsAlready = existing.exists();
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, songPath);
  }

  if (existsAlready) {
    const updatePayload = {
      title: fields.title,
      bpm: fields.bpm,
      loopBeats: fields.loopBeats,
      gridStep: fields.gridStep,
      leadVoice: fields.leadVoice,
      bassVoice: fields.bassVoice,
      vocalNotes: fields.vocalNotes,
      melodyNotes: fields.melodyNotes,
      harmonyNotes: fields.harmonyNotes,
      bassNotes: fields.bassNotes,
      drumNotes: fields.drumNotes,
      source: fields.source,
      updatedAt: serverTimestamp(),
    };
    try {
      await updateDoc(songRef, updatePayload);
    } catch (error) {
      if (isPermissionDeniedError(error)) {
        try {
          await updateDoc(songRef, omitVocalNotes(updatePayload));
        } catch (retryErr) {
          handleFirestoreError(retryErr, OperationType.UPDATE, songPath);
        }
      } else {
        handleFirestoreError(error, OperationType.UPDATE, songPath);
      }
    }
  } else {
    const userRef = doc(db, "users", uid);
    let hasUserDoc = false;
    try {
      const uSnap = await getDoc(userRef);
      hasUserDoc = uSnap.exists();
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, `users/${uid}`);
    }

    const commitCreate = async (includeVocal: boolean) => {
      const batch = writeBatch(db);
      if (!hasUserDoc) {
        batch.set(userRef, {
          uid,
          displayName: sanitizeDisplayName(user.displayName),
          creatorPackImported: false,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      batch.set(songRef, {
        ...(includeVocal ? fields : omitVocalNotes(fields)),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
    };
    try {
      await commitCreate(true);
    } catch (error) {
      if (isPermissionDeniedError(error)) {
        try {
          await commitCreate(false);
        } catch (retryErr) {
          handleFirestoreError(retryErr, OperationType.CREATE, songPath);
        }
      } else {
        handleFirestoreError(error, OperationType.CREATE, songPath);
      }
    }
  }

  return {
    id: fields.id,
    title: fields.title,
    bpm: fields.bpm,
    loopBeats: fields.loopBeats,
    gridStep: fields.gridStep,
    leadVoice: fields.leadVoice,
    bassVoice: fields.bassVoice,
    vocalNotes: fields.vocalNotes,
    melodyNotes: fields.melodyNotes,
    harmonyNotes: fields.harmonyNotes,
    bassNotes: fields.bassNotes,
    drumNotes: fields.drumNotes,
    createdAt: draft.createdAt || Date.now(),
  };
}

export async function deleteUserSongCloud(uid: string, songId: string): Promise<void> {
  const safeId = sanitizeFirestoreSongId(songId);
  const songPath = `users/${uid}/songs/${safeId}`;
  try {
    await deleteDoc(doc(db, "users", uid, "songs", safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, songPath);
  }
}
