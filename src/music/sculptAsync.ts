import type { MarbleSongDef } from "../data/marbleSongs.ts";
import { getSongMotionSettings } from "../engine/physicsTuning.ts";
import type { WorldState } from "../engine/types.ts";
import {
  getCachedSculptedSong,
  putCachedSculptedSong,
  sculptMarbleSong,
  type SongSculptOptions,
} from "./MarbleSongSculptor.ts";
import type { SculptWorkerRequest, SculptWorkerResponse } from "./sculptWorker.ts";

let workerInstance: Worker | null = null;
let workerUnavailable = false;
let nextRequestId = 1;

interface PendingJob {
  resolve: (w: WorldState | null) => void;
  song: MarbleSongDef;
  options: SongSculptOptions;
}

const pendingJobs = new Map<number, PendingJob>();

function cancelPendingWorkerJobs(): void {
  if (pendingJobs.size === 0) return;
  for (const [id, job] of pendingJobs.entries()) {
    pendingJobs.delete(id);
    job.resolve(null);
  }
  if (workerInstance) {
    try {
      workerInstance.terminate();
    } catch {
      // ignore terminate errors
    }
    workerInstance = null;
  }
}

function getWorker(): Worker | null {
  if (workerUnavailable || typeof Worker === "undefined") return null;
  if (workerInstance) return workerInstance;
  try {
    const w = new Worker(new URL("./sculptWorker.ts", import.meta.url), {
      type: "module",
    });
    w.onmessage = (event: MessageEvent<SculptWorkerResponse>) => {
      const { id, world, error } = event.data;
      const job = pendingJobs.get(id);
      if (!job) return;
      pendingJobs.delete(id);
      if (error || !world) {
        // Fallback synchronously if worker reported an error
        try {
          const fallback = sculptMarbleSong(job.song, job.options);
          job.resolve(fallback);
        } catch {
          job.resolve(null);
        }
        return;
      }
      putCachedSculptedSong(job.song, job.options, world);
      job.resolve(world);
    };
    w.onerror = () => {
      workerUnavailable = true;
      workerInstance = null;
      // Gracefully resolve any in-flight jobs synchronously on fallback
      for (const [id, job] of pendingJobs.entries()) {
        pendingJobs.delete(id);
        try {
          const fallbackWorld = sculptMarbleSong(job.song, job.options);
          job.resolve(fallbackWorld);
        } catch {
          job.resolve(null);
        }
      }
    };
    workerInstance = w;
    return w;
  } catch {
    workerUnavailable = true;
    return null;
  }
}

export function cancelActiveSongSculpt(): void {
  cancelPendingWorkerJobs();
}

/**
 * Resolves a song's sculpted physics world without blocking the main UI thread.
 * - Instant synchronous return when already in the main-thread LRU cache (~0.2ms).
 * - Offloads cold sculpts to a dedicated Web Worker so 60fps canvas rendering,
 *   sliders, and buttons stay completely fluid with zero frame freeze.
 * - Supersedes any in-flight stale sculpt job when replaceActive is true (default).
 */
export function sculptMarbleSongAsync(
  song: MarbleSongDef,
  options?: SongSculptOptions,
  replaceActive = true
): { immediate?: WorldState; promise: Promise<WorldState | null> } {
  // Always snapshot current global motion settings so worker thread matches main thread exactly
  const motion = getSongMotionSettings();
  const fullOptions: SongSculptOptions = {
    fallSpeedScale: motion.fallSpeedScale,
    barSpacingScale: motion.barSpacingScale,
    ...options,
  };

  const cached = getCachedSculptedSong(song, fullOptions);
  if (cached) {
    if (replaceActive) cancelPendingWorkerJobs();
    return { immediate: cached, promise: Promise.resolve(cached) };
  }

  if (replaceActive) {
    cancelPendingWorkerJobs();
  }

  const worker = getWorker();
  if (!worker) {
    const world = sculptMarbleSong(song, fullOptions);
    return { immediate: world, promise: Promise.resolve(world) };
  }

  const id = nextRequestId++;
  const promise = new Promise<WorldState | null>((resolve) => {
    pendingJobs.set(id, { resolve, song, options: fullOptions });
    const msg: SculptWorkerRequest = { id, song, options: fullOptions };
    worker.postMessage(msg);
  });
  return { promise };
}
