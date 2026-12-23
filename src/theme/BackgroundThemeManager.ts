import {
  BACKGROUND_THEMES,
  DEFAULT_BACKGROUND_THEME_ID,
  getBackgroundTheme,
  isValidBackgroundThemeId,
  type BackdropDensityMode,
  type BackgroundThemeConfig,
  type BackgroundThemeId,
  type GraphicsQuality,
} from "./backgroundThemes.ts";
import { paintWorldBackdrop2D } from "./worlds/worldPainters2d.ts";

const THEME_STORAGE_KEY = "orbital_chime_bg_theme_v5";
const QUALITY_STORAGE_KEY = "orbital_chime_gfx_quality_v2";
const BACKDROP_MODE_STORAGE_KEY = "orbital_chime_backdrop_mode_v1";
const TRANSITION_SEC = 0.52;
const FOCUS_TRANSITION_SEC = 0.38;

export interface ThemeTransitionState {
  appliedId: BackgroundThemeId;
  previewId: BackgroundThemeId | null;
  effectiveId: BackgroundThemeId;
  fromTheme: BackgroundThemeConfig;
  toTheme: BackgroundThemeConfig;
  blend: number;
  isTransitioning: boolean;
  quality: GraphicsQuality;
  backdropMode: BackdropDensityMode;
  /** Smoothly interpolated focus amount: 1.0 = Focus Stage, 0.0 = Scenic */
  focusBlend: number;
}

function smoothstep(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
}

function parseUrlOverrides(): {
  worldId?: BackgroundThemeId;
  backdropMode?: BackdropDensityMode;
} {
  try {
    if (typeof window === "undefined") return {};
    const search = new URLSearchParams(window.location.search);
    const hashRaw = window.location.hash.startsWith("#")
      ? window.location.hash.slice(1)
      : window.location.hash;
    const hash = new URLSearchParams(hashRaw);
    const worldParam = hash.get("world") ?? search.get("world");
    const backdropParam = hash.get("backdrop") ?? search.get("backdrop");
    return {
      worldId: worldParam && isValidBackgroundThemeId(worldParam) ? worldParam : undefined,
      backdropMode:
        backdropParam === "focus" || backdropParam === "scenic" ? backdropParam : undefined,
    };
  } catch {
    return {};
  }
}

function loadPersistedThemeId(): BackgroundThemeId {
  const url = parseUrlOverrides();
  if (url.worldId) return url.worldId;
  try {
    if (typeof window === "undefined" || !window.localStorage) {
      return DEFAULT_BACKGROUND_THEME_ID;
    }
    const raw = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (raw && isValidBackgroundThemeId(raw)) {
      return raw;
    }
  } catch {
    // ignore storage failures
  }
  return DEFAULT_BACKGROUND_THEME_ID;
}

function savePersistedThemeId(id: BackgroundThemeId): void {
  try {
    if (typeof window !== "undefined" && window.localStorage) {
      window.localStorage.setItem(THEME_STORAGE_KEY, id);
    }
  } catch {
    // ignore storage quota/privacy failures
  }
}

function detectPreferLiteQuality(): boolean {
  try {
    if (typeof window === "undefined" || typeof navigator === "undefined") return false;
    const cores = typeof navigator.hardwareConcurrency === "number" ? navigator.hardwareConcurrency : 8;
    const mem = typeof (navigator as Navigator & { deviceMemory?: number }).deviceMemory === "number"
      ? (navigator as Navigator & { deviceMemory?: number }).deviceMemory!
      : 8;
    const isNarrowTouchMobile =
      window.innerWidth <= 640 &&
      typeof navigator.maxTouchPoints === "number" &&
      navigator.maxTouchPoints > 0;
    const reducedMotion =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (cores <= 2 || mem <= 2 || reducedMotion || (isNarrowTouchMobile && cores <= 4)) {
      return true;
    }
  } catch {
    // ignore detection errors
  }
  return false;
}

function loadPersistedQuality(): GraphicsQuality {
  try {
    if (typeof window === "undefined" || !window.localStorage) {
      return detectPreferLiteQuality() ? "low" : "high";
    }
    const raw = window.localStorage.getItem(QUALITY_STORAGE_KEY);
    if (raw === "low" || raw === "high") return raw;
  } catch {
    // ignore storage errors
  }
  return detectPreferLiteQuality() ? "low" : "high";
}

function savePersistedQuality(q: GraphicsQuality): void {
  try {
    if (typeof window !== "undefined" && window.localStorage) {
      window.localStorage.setItem(QUALITY_STORAGE_KEY, q);
    }
  } catch {
    // ignore storage errors
  }
}

function loadPersistedBackdropMode(): BackdropDensityMode {
  const url = parseUrlOverrides();
  if (url.backdropMode) return url.backdropMode;
  try {
    if (typeof window === "undefined" || !window.localStorage) {
      return "focus";
    }
    const raw = window.localStorage.getItem(BACKDROP_MODE_STORAGE_KEY);
    if (raw === "focus" || raw === "scenic") return raw;
  } catch {
    // ignore storage errors
  }
  return "focus";
}

function savePersistedBackdropMode(mode: BackdropDensityMode): void {
  try {
    if (typeof window !== "undefined" && window.localStorage) {
      window.localStorage.setItem(BACKDROP_MODE_STORAGE_KEY, mode);
    }
  } catch {
    // ignore storage errors
  }
}

class BackgroundThemeManager {
  private appliedId: BackgroundThemeId;
  private previewId: BackgroundThemeId | null = null;
  private fromId: BackgroundThemeId;
  private toId: BackgroundThemeId;
  private blend = 1;
  private transitionStartTime = performance.now();
  private quality: GraphicsQuality;
  private backdropMode: BackdropDensityMode;
  private focusFrom: number;
  private focusTo: number;
  private focusStartTime = performance.now();
  private listeners = new Set<() => void>();

  private cache2D = new Map<BackgroundThemeId, HTMLCanvasElement>();
  private cacheThumbs = new Map<BackgroundThemeId, string>();

  constructor() {
    const saved = loadPersistedThemeId();
    this.appliedId = saved;
    this.fromId = saved;
    this.toId = saved;
    this.quality = loadPersistedQuality();
    this.backdropMode = loadPersistedBackdropMode();
    const initialFocus = this.backdropMode === "focus" ? 1 : 0;
    this.focusFrom = initialFocus;
    this.focusTo = initialFocus;
  }

  public getAllThemes(): readonly BackgroundThemeConfig[] {
    return BACKGROUND_THEMES;
  }

  public getAppliedId(): BackgroundThemeId {
    return this.appliedId;
  }

  public getPreviewId(): BackgroundThemeId | null {
    return this.previewId;
  }

  public getEffectiveId(): BackgroundThemeId {
    return this.previewId ?? this.appliedId;
  }

  public getAppliedTheme(): BackgroundThemeConfig {
    return getBackgroundTheme(this.appliedId);
  }

  public getEffectiveTheme(): BackgroundThemeConfig {
    return getBackgroundTheme(this.getEffectiveId());
  }

  public getQuality(): GraphicsQuality {
    return this.quality;
  }

  public setQuality(next: GraphicsQuality): void {
    if (this.quality === next) return;
    this.quality = next;
    savePersistedQuality(next);
    this.notify();
  }

  public getBackdropMode(): BackdropDensityMode {
    return this.backdropMode;
  }

  public setBackdropMode(next: BackdropDensityMode): void {
    if (this.backdropMode === next) return;
    const now = performance.now();
    this.focusFrom = this.computeFocusBlend(now);
    this.focusTo = next === "focus" ? 1 : 0;
    this.focusStartTime = now;
    this.backdropMode = next;
    savePersistedBackdropMode(next);
    this.notify();
  }

  private computeFocusBlend(now: number): number {
    if (Math.abs(this.focusFrom - this.focusTo) < 0.001) return this.focusTo;
    const elapsed = Math.max(0, (now - this.focusStartTime) / 1000);
    const t = smoothstep(Math.min(1, elapsed / FOCUS_TRANSITION_SEC));
    if (t >= 1) {
      this.focusFrom = this.focusTo;
      return this.focusTo;
    }
    return this.focusFrom + (this.focusTo - this.focusFrom) * t;
  }

  public subscribe(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  }

  private notify(): void {
    for (const fn of this.listeners) {
      fn();
    }
  }

  public previewTheme(id: BackgroundThemeId, immediate = false): void {
    if (!isValidBackgroundThemeId(id)) return;
    const currentEffective = this.getEffectiveId();
    this.previewId = id;
    if (immediate) {
      this.fromId = id;
      this.toId = id;
      this.blend = 1;
    } else if (id !== currentEffective) {
      this.fromId = this.blend >= 0.99 ? currentEffective : this.toId;
      this.toId = id;
      this.blend = 0;
      this.transitionStartTime = performance.now();
    }
    this.notify();
  }

  public applyTheme(id?: BackgroundThemeId, immediate = false): void {
    const next = id && isValidBackgroundThemeId(id) ? id : this.getEffectiveId();
    const prevEffective = this.getEffectiveId();
    this.appliedId = next;
    this.previewId = null;
    savePersistedThemeId(next);
    if (immediate) {
      this.fromId = next;
      this.toId = next;
      this.blend = 1;
    } else if (next !== prevEffective) {
      this.fromId = this.blend >= 0.99 ? prevEffective : this.toId;
      this.toId = next;
      this.blend = 0;
      this.transitionStartTime = performance.now();
    }
    this.notify();
  }

  public cancelPreview(): void {
    if (this.previewId === null) return;
    const prevEffective = this.previewId;
    this.previewId = null;
    if (prevEffective !== this.appliedId) {
      this.fromId = this.blend >= 0.99 ? prevEffective : this.toId;
      this.toId = this.appliedId;
      this.blend = 0;
      this.transitionStartTime = performance.now();
    }
    this.notify();
  }

  public getFrameState(now = performance.now()): ThemeTransitionState {
    if (this.blend < 1) {
      const elapsedSec = Math.max(0, (now - this.transitionStartTime) / 1000);
      this.blend = Math.min(1, elapsedSec / TRANSITION_SEC);
      if (this.blend >= 1) {
        this.fromId = this.toId;
      }
    }
    const eased = smoothstep(this.blend);
    return {
      appliedId: this.appliedId,
      previewId: this.previewId,
      effectiveId: this.getEffectiveId(),
      fromTheme: getBackgroundTheme(this.fromId),
      toTheme: getBackgroundTheme(this.toId),
      blend: eased,
      isTransitioning: this.blend < 1 && this.fromId !== this.toId,
      quality: this.quality,
      backdropMode: this.backdropMode,
      focusBlend: this.computeFocusBlend(now),
    };
  }

  public getBackdropCanvas2D(id: BackgroundThemeId): HTMLCanvasElement {
    const existing = this.cache2D.get(id);
    if (existing) return existing;
    const c = document.createElement("canvas");
    c.width = 960;
    c.height = 600;
    paintWorldBackdrop2D(c, id, { isThumbnail: false });
    this.cache2D.set(id, c);
    return c;
  }

  public getThumbnailDataUrl(id: BackgroundThemeId): string {
    const existing = this.cacheThumbs.get(id);
    if (existing) return existing;
    const c = document.createElement("canvas");
    c.width = 360;
    c.height = 202;
    paintWorldBackdrop2D(c, id, { isThumbnail: true });
    const url = c.toDataURL("image/png");
    this.cacheThumbs.set(id, url);
    return url;
  }
}

export const backgroundThemeManager = new BackgroundThemeManager();
