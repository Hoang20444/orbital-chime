import {
  BACKGROUND_THEMES,
  DEFAULT_BACKGROUND_THEME_ID,
  getBackgroundTheme,
  isValidBackgroundThemeId,
  type BackgroundThemeConfig,
  type BackgroundThemeId,
} from "./backgroundThemes.ts";

const STORAGE_KEY = "orbital_chime_bg_theme_v1";
const TRANSITION_SEC = 0.48;

export interface ThemeTransitionState {
  appliedId: BackgroundThemeId;
  previewId: BackgroundThemeId | null;
  effectiveId: BackgroundThemeId;
  fromTheme: BackgroundThemeConfig;
  toTheme: BackgroundThemeConfig;
  blend: number; // 0..1 smoothstepped
  isTransitioning: boolean;
}

function smoothstep(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
}

function loadPersistedThemeId(): BackgroundThemeId {
  if (typeof localStorage === "undefined") return DEFAULT_BACKGROUND_THEME_ID;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return isValidBackgroundThemeId(raw) ? raw : DEFAULT_BACKGROUND_THEME_ID;
  } catch {
    return DEFAULT_BACKGROUND_THEME_ID;
  }
}

function savePersistedThemeId(id: BackgroundThemeId): void {
  if (typeof localStorage === "undefined") return;
  try {
    localStorage.setItem(STORAGE_KEY, id);
  } catch {
    // Ignore storage quota / private mode errors
  }
}

/**
 * Shared procedural painter that renders Layers 1, 2, 3, signature theme motif,
 * optional Layer 5 vignette, and smooth high-bit LCG dithering onto any target canvas.
 */
export function paintThemeBackdropCanvas(
  canvas: HTMLCanvasElement,
  theme: BackgroundThemeConfig,
  options: { includeVignette: boolean; previewDust?: boolean }
): void {
  const g = canvas.getContext("2d");
  if (!g) return;
  const w = canvas.width;
  const h = canvas.height;
  const maxDim = Math.max(w, h);
  const minDim = Math.min(w, h);

  // Layer 1: Rich multi-stop sky/backdrop gradient
  const grad = g.createLinearGradient(
    theme.gradient.x0 * w,
    theme.gradient.y0 * h,
    theme.gradient.x1 * w,
    theme.gradient.y1 * h
  );
  for (const stop of theme.gradient.stops) {
    grad.addColorStop(stop.offset, stop.color);
  }
  g.fillStyle = grad;
  g.fillRect(0, 0, w, h);

  // Layer 2: Soft feathered ambient light pools (zero hard circular boundaries)
  for (const pool of theme.ambientPools) {
    const cx = pool.nx * w;
    const cy = pool.ny * h;
    const rad = pool.radiusScale * maxDim;
    const rg = g.createRadialGradient(cx, cy, 0, cx, cy, rad);
    rg.addColorStop(0, `rgba(${pool.rgb}, ${pool.alpha.toFixed(3)})`);
    rg.addColorStop(0.28, `rgba(${pool.rgb}, ${(pool.alpha * 0.62).toFixed(3)})`);
    rg.addColorStop(0.6, `rgba(${pool.rgb}, ${(pool.alpha * 0.2).toFixed(3)})`);
    rg.addColorStop(0.84, `rgba(${pool.rgb}, ${(pool.alpha * 0.04).toFixed(3)})`);
    rg.addColorStop(1, `rgba(${pool.rgb}, 0)`);
    g.fillStyle = rg;
    g.fillRect(0, 0, w, h);
  }

  // Layer 3: Atmospheric depth veil gradient
  const veil = g.createLinearGradient(0, h * 0.1, w, h * 0.88);
  veil.addColorStop(0, theme.veil2dStops[0]);
  veil.addColorStop(0.48, theme.veil2dStops[1]);
  veil.addColorStop(1, theme.veil2dStops[2]);
  g.fillStyle = veil;
  g.fillRect(0, 0, w, h);

  // Distinct Theme Signature Motif (always soft, never competes with foreground marbles)
  paintThemeMotif(g, w, h, theme);

  // Optional static dust preview dots for gallery thumbnail cards
  if (options.previewDust) {
    let ps = 8191;
    const prand = () => {
      ps = (ps * 1664525 + 1013904223) >>> 0;
      return ((ps >>> 16) & 0xffff) / 0xffff;
    };
    const count = Math.min(26, Math.max(8, Math.round(theme.particles.count2d * 0.7)));
    g.save();
    for (let i = 0; i < count; i++) {
      const px = prand() * w;
      const py = prand() * h;
      if (theme.particles.mode === "rain") {
        g.strokeStyle = `rgba(${theme.particles.primaryRgb}, 0.22)`;
        g.lineWidth = 1;
        g.beginPath();
        g.moveTo(px, py);
        g.lineTo(px - 3, py + 11);
        g.stroke();
      } else {
        g.fillStyle = `rgba(${theme.particles.primaryRgb}, ${(0.12 + prand() * 0.14).toFixed(3)})`;
        g.beginPath();
        g.arc(px, py, 0.9 + prand() * 1.3, 0, Math.PI * 2);
        g.fill();
      }
    }
    g.restore();
  }

  // Layer 5: Optional Soft Vignette
  if (options.includeVignette) {
    const vig = g.createRadialGradient(
      w * 0.5,
      h * 0.48,
      minDim * theme.vignette.innerRadiusRatio,
      w * 0.5,
      h * 0.5,
      maxDim * 0.78
    );
    vig.addColorStop(0, "rgba(0, 0, 0, 0)");
    vig.addColorStop(0.62, theme.vignette.midRgba);
    vig.addColorStop(1, theme.vignette.edgeRgba);
    g.fillStyle = vig;
    g.fillRect(0, 0, w, h);
  }

  // High-bit dithering to eliminate 8-bit banding and avoid column periodicity
  try {
    const img = g.getImageData(0, 0, w, h);
    const d = img.data;
    let seed = 1337 + theme.number.charCodeAt(1) * 97;
    const amp = theme.motif === "studio_grain" ? 3.8 : 2.6;
    for (let i = 0; i < d.length; i += 4) {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      const n = (((seed >>> 16) & 0xff) / 255 - 0.5) * amp;
      d[i] = Math.max(0, Math.min(255, d[i] + n));
      d[i + 1] = Math.max(0, Math.min(255, d[i + 1] + n));
      d[i + 2] = Math.max(0, Math.min(255, d[i + 2] + n));
    }
    g.putImageData(img, 0, 0);
  } catch {
    // Ignore readback errors if canvas tainted in unusual environment
  }
}

function paintThemeMotif(
  g: CanvasRenderingContext2D,
  w: number,
  h: number,
  theme: BackgroundThemeConfig
): void {
  g.save();
  switch (theme.motif) {
    case "moonlight_mist": {
      const mGrad = g.createRadialGradient(w * 0.36, h * 0.3, 0, w * 0.36, h * 0.3, w * 0.55);
      mGrad.addColorStop(0, theme.motifPrimaryRgba);
      mGrad.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = mGrad;
      g.fillRect(0, 0, w, h);
      break;
    }

    case "ethereal_silk": {
      // Three flowing translucent lavender silk ribbons
      const ribbons = [
        { y0: h * 0.24, y1: h * 0.56, c1y: h * 0.08, c2y: h * 0.68, lw: h * 0.14, col: theme.motifPrimaryRgba },
        { y0: h * 0.62, y1: h * 0.34, c1y: h * 0.44, c2y: h * 0.78, lw: h * 0.18, col: theme.motifSecondaryRgba },
        { y0: h * 0.78, y1: h * 0.66, c1y: h * 0.9, c2y: h * 0.5, lw: h * 0.11, col: theme.motifPrimaryRgba },
      ];
      g.lineCap = "round";
      for (const rb of ribbons) {
        g.strokeStyle = rb.col;
        g.lineWidth = rb.lw;
        g.beginPath();
        g.moveTo(-w * 0.06, rb.y0);
        g.bezierCurveTo(w * 0.32, rb.c1y, w * 0.68, rb.c2y, w * 1.06, rb.y1);
        g.stroke();
      }
      break;
    }

    case "ocean_caustics": {
      // Silvery moonlight column shimmering horizontally on dark ocean ripples
      for (let i = 0; i < 14; i++) {
        const t = i / 13;
        const ry = h * (0.18 + t * 0.62);
        const rw = w * (0.14 + Math.sin(t * Math.PI) * 0.22);
        const rh = Math.max(2, h * (0.008 + t * 0.012));
        const cx = w * (0.5 + Math.sin(i * 2.1) * 0.04);
        const rg = g.createRadialGradient(cx, ry, 0, cx, ry, rw);
        rg.addColorStop(0, i % 2 === 0 ? theme.motifPrimaryRgba : theme.motifSecondaryRgba);
        rg.addColorStop(1, "rgba(0,0,0,0)");
        g.fillStyle = rg;
        g.beginPath();
        g.ellipse(cx, ry, rw, rh, 0, 0, Math.PI * 2);
        g.fill();
      }
      // Subtle slow ocean swells near lower horizon
      g.fillStyle = "rgba(10, 22, 36, 0.26)";
      g.beginPath();
      g.moveTo(0, h);
      g.lineTo(0, h * 0.84);
      g.bezierCurveTo(w * 0.28, h * 0.78, w * 0.68, h * 0.88, w, h * 0.82);
      g.lineTo(w, h);
      g.closePath();
      g.fill();
      break;
    }

    case "sunset_horizon": {
      // Soft twilight afterglow band + layered distant mountain silhouettes near bottom
      const glow = g.createRadialGradient(w * 0.5, h * 0.8, 0, w * 0.5, h * 0.8, w * 0.58);
      glow.addColorStop(0, theme.motifPrimaryRgba);
      glow.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = glow;
      g.fillRect(0, h * 0.35, w, h * 0.65);

      const ridges = [
        { y: h * 0.8, amp: h * 0.06, col: "rgba(56, 39, 36, 0.42)" },
        { y: h * 0.87, amp: h * 0.05, col: "rgba(38, 26, 26, 0.55)" },
        { y: h * 0.93, amp: h * 0.03, col: "rgba(24, 17, 19, 0.68)" },
      ];
      ridges.forEach((rg, idx) => {
        g.fillStyle = rg.col;
        g.beginPath();
        g.moveTo(0, h);
        g.lineTo(0, rg.y);
        g.bezierCurveTo(
          w * (0.28 + idx * 0.06),
          rg.y - rg.amp,
          w * (0.64 - idx * 0.05),
          rg.y + rg.amp * 0.6,
          w,
          rg.y - rg.amp * 0.4
        );
        g.lineTo(w, h);
        g.closePath();
        g.fill();
      });
      break;
    }

    case "layered_clouds": {
      const puffs = [
        { x: 0.16, y: 0.22, rx: 0.26, ry: 0.1, col: theme.motifPrimaryRgba },
        { x: 0.42, y: 0.18, rx: 0.3, ry: 0.11, col: theme.motifSecondaryRgba },
        { x: 0.78, y: 0.28, rx: 0.28, ry: 0.11, col: theme.motifPrimaryRgba },
        { x: 0.25, y: 0.74, rx: 0.32, ry: 0.13, col: theme.motifSecondaryRgba },
        { x: 0.66, y: 0.78, rx: 0.34, ry: 0.14, col: theme.motifPrimaryRgba },
      ];
      for (const p of puffs) {
        const cx = p.x * w;
        const cy = p.y * h;
        const r = p.rx * w;
        const rg = g.createRadialGradient(cx, cy, 0, cx, cy, r);
        rg.addColorStop(0, p.col);
        rg.addColorStop(1, "rgba(0,0,0,0)");
        g.fillStyle = rg;
        g.beginPath();
        g.ellipse(cx, cy, r, p.ry * h, 0, 0, Math.PI * 2);
        g.fill();
      }
      break;
    }

    case "rain_streaks": {
      // Soft out-of-focus distant rain-night bokeh lights + subtle slanting streaks
      const bokeh = [
        { x: 0.14, y: 0.24, r: 0.09, col: theme.motifSecondaryRgba },
        { x: 0.22, y: 0.31, r: 0.06, col: theme.motifPrimaryRgba },
        { x: 0.82, y: 0.28, r: 0.1, col: theme.motifPrimaryRgba },
        { x: 0.87, y: 0.38, r: 0.07, col: theme.motifSecondaryRgba },
        { x: 0.18, y: 0.76, r: 0.08, col: theme.motifPrimaryRgba },
        { x: 0.76, y: 0.72, r: 0.09, col: theme.motifSecondaryRgba },
      ];
      for (const b of bokeh) {
        const cx = b.x * w;
        const cy = b.y * h;
        const rr = b.r * Math.max(w, h);
        const rg = g.createRadialGradient(cx, cy, 0, cx, cy, rr);
        rg.addColorStop(0, b.col);
        rg.addColorStop(0.5, b.col);
        rg.addColorStop(1, "rgba(0,0,0,0)");
        g.fillStyle = rg;
        g.beginPath();
        g.arc(cx, cy, rr, 0, Math.PI * 2);
        g.fill();
      }
      g.strokeStyle = "rgba(182, 200, 218, 0.045)";
      g.lineWidth = 1;
      let rs = 4409;
      const rrand = () => {
        rs = (rs * 1664525 + 1013904223) >>> 0;
        return ((rs >>> 16) & 0xffff) / 0xffff;
      };
      g.beginPath();
      for (let i = 0; i < 42; i++) {
        const sx = rrand() * w;
        const sy = rrand() * h;
        const len = 18 + rrand() * 34;
        g.moveTo(sx, sy);
        g.lineTo(sx - len * 0.3, sy + len);
      }
      g.stroke();
      break;
    }

    case "botanical_silhouettes": {
      // Soft out-of-focus nocturnal garden branches & dew points framing left/right outer edges
      const drawBranch = (x0: number, y0: number, cx: number, cy: number, x1: number, y1: number, flip: number) => {
        g.strokeStyle = theme.motifPrimaryRgba;
        g.lineWidth = Math.max(2, w * 0.005);
        g.lineCap = "round";
        g.beginPath();
        g.moveTo(x0, y0);
        g.quadraticCurveTo(cx, cy, x1, y1);
        g.stroke();

        g.fillStyle = theme.motifPrimaryRgba;
        for (let i = 1; i <= 7; i++) {
          const t = i / 8;
          const omt = 1 - t;
          const bx = omt * omt * x0 + 2 * omt * t * cx + t * t * x1;
          const by = omt * omt * y0 + 2 * omt * t * cy + t * t * y1;
          const ang = (i % 2 === 0 ? 0.55 : -0.45) * flip;
          g.save();
          g.translate(bx, by);
          g.rotate(ang);
          g.beginPath();
          g.ellipse(w * 0.018 * flip, 0, w * 0.024, h * 0.011, 0, 0, Math.PI * 2);
          g.fill();
          g.restore();
        }
      };

      drawBranch(-w * 0.02, h * 0.92, w * 0.06, h * 0.62, w * 0.14, h * 0.36, 1);
      drawBranch(-w * 0.02, h * 0.14, w * 0.05, h * 0.3, w * 0.11, h * 0.46, 1);
      drawBranch(w * 1.02, h * 0.92, w * 0.93, h * 0.64, w * 0.86, h * 0.4, -1);
      drawBranch(w * 1.02, h * 0.16, w * 0.94, h * 0.34, w * 0.88, h * 0.52, -1);

      // Subtle glowing botanical dew nodes near outer edges
      const dews = [
        [0.09, 0.55],
        [0.13, 0.39],
        [0.07, 0.32],
        [0.9, 0.58],
        [0.87, 0.44],
        [0.92, 0.33],
      ];
      for (const [dx, dy] of dews) {
        const gx = dx * w;
        const gy = dy * h;
        const rr = Math.max(12, w * 0.032);
        const rg = g.createRadialGradient(gx, gy, 0, gx, gy, rr);
        rg.addColorStop(0, theme.motifSecondaryRgba);
        rg.addColorStop(1, "rgba(0,0,0,0)");
        g.fillStyle = rg;
        g.beginPath();
        g.arc(gx, gy, rr, 0, Math.PI * 2);
        g.fill();
      }
      break;
    }

    case "studio_grain": {
      // Soft top-down neutral studio cyclorama cone
      const cone = g.createRadialGradient(w * 0.5, h * 0.22, 0, w * 0.5, h * 0.36, w * 0.56);
      cone.addColorStop(0, theme.motifPrimaryRgba);
      cone.addColorStop(0.55, theme.motifSecondaryRgba);
      cone.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = cone;
      g.fillRect(0, 0, w, h);
      break;
    }
  }
  g.restore();
}

class BackgroundThemeManager {
  private appliedId: BackgroundThemeId;
  private previewId: BackgroundThemeId | null = null;
  private fromId: BackgroundThemeId;
  private toId: BackgroundThemeId;
  private blend = 1;
  private transitionStartTime = performance.now();
  private listeners = new Set<() => void>();

  private cache2D = new Map<BackgroundThemeId, HTMLCanvasElement>();
  private cache3D = new Map<BackgroundThemeId, HTMLCanvasElement>();
  private cacheThumbs = new Map<BackgroundThemeId, string>();

  constructor() {
    const saved = loadPersistedThemeId();
    this.appliedId = saved;
    this.fromId = saved;
    this.toId = saved;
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

  /**
   * Idempotent frame-time crossfade state reader (safe to call from both 3D & 2D loops).
   */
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
    };
  }

  /**
   * Cached 2D gameplay backdrop (Layers 1–3 + Motif, without vignette so Layer 5 scales to viewport cleanly).
   */
  public getBackdropCanvas2D(id: BackgroundThemeId): HTMLCanvasElement {
    const existing = this.cache2D.get(id);
    if (existing) return existing;
    const c = document.createElement("canvas");
    c.width = 960;
    c.height = 600;
    paintThemeBackdropCanvas(c, getBackgroundTheme(id), {
      includeVignette: false,
      previewDust: false,
    });
    this.cache2D.set(id, c);
    return c;
  }

  /**
   * Cached 3D backdrop sky texture canvas (512x512).
   */
  public getBackdropCanvas3D(id: BackgroundThemeId): HTMLCanvasElement {
    const existing = this.cache3D.get(id);
    if (existing) return existing;
    const c = document.createElement("canvas");
    c.width = 512;
    c.height = 512;
    paintThemeBackdropCanvas(c, getBackgroundTheme(id), {
      includeVignette: false,
      previewDust: false,
    });
    this.cache3D.set(id, c);
    return c;
  }

  /**
   * Cached 320x180 gallery thumbnail card data URL (with soft vignette + atmospheric particles).
   */
  public getThumbnailDataUrl(id: BackgroundThemeId): string {
    const existing = this.cacheThumbs.get(id);
    if (existing) return existing;
    const c = document.createElement("canvas");
    c.width = 320;
    c.height = 180;
    paintThemeBackdropCanvas(c, getBackgroundTheme(id), {
      includeVignette: true,
      previewDust: true,
    });
    const url = c.toDataURL("image/png");
    this.cacheThumbs.set(id, url);
    return url;
  }
}

export const backgroundThemeManager = new BackgroundThemeManager();
