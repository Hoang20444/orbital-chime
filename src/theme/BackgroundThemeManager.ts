import {
  BACKGROUND_THEMES,
  DEFAULT_BACKGROUND_THEME_ID,
  getBackgroundTheme,
  isValidBackgroundThemeId,
  type BackgroundThemeConfig,
  type BackgroundThemeId,
  type GraphicsQuality,
} from "./backgroundThemes.ts";
import { paintWorldBackdrop2D } from "./worlds/worldPainters2d.ts";

const THEME_STORAGE_KEY = "orbital_chime_bg_theme_v2";
const QUALITY_STORAGE_KEY = "orbital_chime_gfx_quality_v1";
const TRANSITION_SEC = 0.52;

export interface ThemeTransitionState {
  appliedId: BackgroundThemeId;
  previewId: BackgroundThemeId | null;
  effectiveId: BackgroundThemeId;
  fromTheme: BackgroundThemeConfig;
  toTheme: BackgroundThemeConfig;
  blend: number;
  isTransitioning: boolean;
  quality: GraphicsQuality;
}

function smoothstep(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
}

function loadPersistedThemeId(): BackgroundThemeId {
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

function loadPersistedQuality(): GraphicsQuality {
  try {
    if (typeof window === "undefined" || !window.localStorage) {
      return "high";
    }
    const raw = window.localStorage.getItem(QUALITY_STORAGE_KEY);
    if (raw === "low" || raw === "high") return raw;
  } catch {
    // ignore storage errors
  }
  return "high";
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

class BackgroundThemeManager {
  private appliedId: BackgroundThemeId;
  private previewId: BackgroundThemeId | null = null;
  private fromId: BackgroundThemeId;
  private toId: BackgroundThemeId;
  private blend = 1;
  private transitionStartTime = performance.now();
  private quality: GraphicsQuality;
  private listeners = new Set<() => void>();

  private cache2D = new Map<BackgroundThemeId, HTMLCanvasElement>();
  private cacheThumbs = new Map<BackgroundThemeId, string>();

  constructor() {
    const saved = loadPersistedThemeId();
    this.appliedId = saved;
    this.fromId = saved;
    this.toId = saved;
    this.quality = loadPersistedQuality();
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
