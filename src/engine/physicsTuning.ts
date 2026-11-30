export const SONG_MOTION_STORAGE_KEY = "orbital_chime_song_motion_v1";

export const DEFAULT_FALL_SPEED_SCALE = 0.7;
export const MIN_FALL_SPEED_SCALE = 0.45;
export const MAX_FALL_SPEED_SCALE = 1.15;

export const DEFAULT_BAR_SPACING_SCALE = 1.0;
export const MIN_BAR_SPACING_SCALE = 0.82;
export const MAX_BAR_SPACING_SCALE = 1.6;

/** Backward-compatible default gravity scale export */
export const MARBLE_GRAVITY_SCALE = DEFAULT_FALL_SPEED_SCALE;

export interface SongMotionSettings {
  /** Multiplier applied to marble fall gravity in sculpted songs (lower = slower fall, same BPM) */
  fallSpeedScale: number;
  /** Multiplier applied to horizontal & vertical bar spacing in sculpted songs */
  barSpacingScale: number;
}

export function clampFallSpeedScale(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_FALL_SPEED_SCALE;
  const clamped = Math.max(MIN_FALL_SPEED_SCALE, Math.min(MAX_FALL_SPEED_SCALE, value));
  return Math.round(clamped * 100) / 100;
}

export function clampBarSpacingScale(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_BAR_SPACING_SCALE;
  const clamped = Math.max(MIN_BAR_SPACING_SCALE, Math.min(MAX_BAR_SPACING_SCALE, value));
  return Math.round(clamped * 100) / 100;
}

function loadSettings(): SongMotionSettings {
  try {
    if (typeof window !== "undefined" && window.localStorage) {
      const raw = window.localStorage.getItem(SONG_MOTION_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<SongMotionSettings>;
        return {
          fallSpeedScale: clampFallSpeedScale(
            typeof parsed.fallSpeedScale === "number"
              ? parsed.fallSpeedScale
              : DEFAULT_FALL_SPEED_SCALE
          ),
          barSpacingScale: clampBarSpacingScale(
            typeof parsed.barSpacingScale === "number"
              ? parsed.barSpacingScale
              : DEFAULT_BAR_SPACING_SCALE
          ),
        };
      }
    }
  } catch {
    // ignore storage read failures
  }
  return {
    fallSpeedScale: DEFAULT_FALL_SPEED_SCALE,
    barSpacingScale: DEFAULT_BAR_SPACING_SCALE,
  };
}

function persistSettings(next: SongMotionSettings): void {
  try {
    if (typeof window !== "undefined" && window.localStorage) {
      window.localStorage.setItem(SONG_MOTION_STORAGE_KEY, JSON.stringify(next));
    }
  } catch {
    // ignore storage write failures
  }
}

let currentSettings: SongMotionSettings = loadSettings();
const listeners = new Set<(settings: SongMotionSettings) => void>();

export function getSongMotionSettings(): SongMotionSettings {
  return { ...currentSettings };
}

export function setSongMotionSettings(
  patch: Partial<SongMotionSettings>
): SongMotionSettings {
  const next: SongMotionSettings = {
    fallSpeedScale:
      patch.fallSpeedScale !== undefined
        ? clampFallSpeedScale(patch.fallSpeedScale)
        : currentSettings.fallSpeedScale,
    barSpacingScale:
      patch.barSpacingScale !== undefined
        ? clampBarSpacingScale(patch.barSpacingScale)
        : currentSettings.barSpacingScale,
  };
  if (
    next.fallSpeedScale === currentSettings.fallSpeedScale &&
    next.barSpacingScale === currentSettings.barSpacingScale
  ) {
    return { ...currentSettings };
  }
  currentSettings = next;
  persistSettings(next);
  for (const fn of listeners) {
    fn({ ...next });
  }
  return { ...next };
}

export function resetSongMotionSettings(): SongMotionSettings {
  return setSongMotionSettings({
    fallSpeedScale: DEFAULT_FALL_SPEED_SCALE,
    barSpacingScale: DEFAULT_BAR_SPACING_SCALE,
  });
}

export function subscribeSongMotion(
  listener: (settings: SongMotionSettings) => void
): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
