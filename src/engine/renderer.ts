import { lengthToNote } from "../audio/scales.ts";
import { backgroundThemeManager, type ThemeTransitionState } from "../theme/BackgroundThemeManager.ts";
import type { BackgroundThemeConfig } from "../theme/backgroundThemes.ts";
import { FONTS, MATERIALS, STAGE_H, STAGE_W, TOKENS } from "../theme/tokens.ts";
import {
  drawIridescentPrism,
  drawOrganicBumper,
  drawOrganicInstrumentBar,
  drawPremiumEmitter,
  drawPremiumMarble,
} from "./materialsRenderer.ts";
import { barLength, type GhostBranch } from "./physics.ts";
import { buildRailGeometry, sampleRailPose } from "./railGeometry.ts";
import type {
  BarPiece,
  LevelSolutionHint,
  TransferRailPiece,
  Vec2,
  WorldState,
} from "./types.ts";

export interface CameraState {
  zoom: number;
  focusX: number;
  focusY: number;
}

export interface ViewportTransform {
  cssWidth: number;
  cssHeight: number;
  baseScale: number;
  scale: number;
  offsetX: number;
  offsetY: number;
  worldMinX: number;
  worldMaxX: number;
  worldMinY: number;
  worldMaxY: number;
}

export function computeViewport(
  cssWidth: number,
  cssHeight: number,
  topMargin: number,
  bottomMargin: number,
  camera?: CameraState
): ViewportTransform {
  const padX = cssWidth < 720 ? 8 : 12;
  const availW = Math.max(200, cssWidth - padX * 2);
  const availH = Math.max(200, cssHeight - topMargin - bottomMargin);
  const baseScale = Math.min(availW / STAGE_W, availH / STAGE_H);
  const zoom = camera ? Math.max(0.45, Math.min(3.5, camera.zoom)) : 1;
  const scale = baseScale * zoom;
  const focusX = camera?.focusX ?? STAGE_W * 0.5;
  const focusY = camera?.focusY ?? STAGE_H * 0.5;

  const offsetX = cssWidth * 0.5 - focusX * scale;
  const offsetY = topMargin + availH * 0.5 - focusY * scale;

  const worldMinX = (padX - offsetX) / scale;
  const worldMaxX = (cssWidth - padX - offsetX) / scale;
  const worldMinY = (topMargin - offsetY) / scale;
  const worldMaxY = (cssHeight - bottomMargin - offsetY) / scale;

  return {
    cssWidth,
    cssHeight,
    baseScale,
    scale,
    offsetX,
    offsetY,
    worldMinX,
    worldMaxX,
    worldMinY,
    worldMaxY,
  };
}

export function screenToWorld(
  vp: ViewportTransform,
  localX: number,
  localY: number
): Vec2 {
  return {
    x: (localX - vp.offsetX) / vp.scale,
    y: (localY - vp.offsetY) / vp.scale,
  };
}

export interface RenderOptions {
  mode: "puzzle" | "sandbox";
  selectedId: string | null;
  hoveredId: string | null;
  showGhost: boolean;
  ghostBranches: GhostBranch[];
  hintOverlay: LevelSolutionHint | null;
  draftBar: Pick<BarPiece, "ax" | "ay" | "bx" | "by" | "material"> | null;
  interpAlpha: number;
  followedMarbleId?: number | null;
}

const WALL_SPILL_RGB: Record<BarPiece["material"], string> = {
  marimba: "197, 167, 124",
  brass: "216, 190, 152",
  ceramic: "137, 129, 159",
  bass: "113, 132, 154",
};

interface Particle2D {
  nx: number;
  ny: number;
  vxJitter: number;
  vyJitter: number;
  size: number;
  phase: number;
  secondary: boolean;
}

const MAX_PARTICLES_2D = 44;
const THEME_PARTICLES_2D: Particle2D[] = (() => {
  let s = 7391;
  const rand = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0xffffffff;
  };
  return Array.from({ length: MAX_PARTICLES_2D }, () => ({
    nx: rand(),
    ny: rand(),
    vxJitter: 0.65 + rand() * 0.7,
    vyJitter: 0.65 + rand() * 0.7,
    size: 0.9 + rand() * 1.3,
    phase: rand() * Math.PI * 2,
    secondary: rand() > 0.62,
  }));
})();

let lastParticleTime2D = performance.now();

function lerpColorStrRgba(a: string, b: string, t: number): string {
  const parse = (str: string): [number, number, number, number] => {
    const m = str.match(/rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)(?:\s*,\s*([\d.]+))?\s*\)/i);
    if (!m) return [12, 15, 26, 0.38];
    return [Number(m[1]), Number(m[2]), Number(m[3]), m[4] !== undefined ? Number(m[4]) : 1];
  };
  const pa = parse(a);
  const pb = parse(b);
  const r = Math.round(pa[0] + (pb[0] - pa[0]) * t);
  const g = Math.round(pa[1] + (pb[1] - pa[1]) * t);
  const bl = Math.round(pa[2] + (pb[2] - pa[2]) * t);
  const al = pa[3] + (pb[3] - pa[3]) * t;
  return `rgba(${r}, ${g}, ${bl}, ${al.toFixed(3)})`;
}

function drawThemeParticles2D(
  ctx: CanvasRenderingContext2D,
  cssWidth: number,
  cssHeight: number,
  themeState: ThemeTransitionState
): void {
  const now = performance.now();
  const dt = Math.min(0.05, Math.max(0, (now - lastParticleTime2D) / 1000));
  lastParticleTime2D = now;

  const activeTheme: BackgroundThemeConfig =
    themeState.blend >= 0.5 ? themeState.toTheme : themeState.fromTheme;
  const spec = activeTheme.particles;
  const count = Math.min(MAX_PARTICLES_2D, spec.count2d);
  const transitionScale = themeState.isTransitioning
    ? themeState.blend < 0.5
      ? 1 - themeState.blend * 1.4
      : (themeState.blend - 0.5) * 2
    : 1;
  const baseAlpha = spec.opacity2d * Math.max(0.15, transitionScale);
  const invW = 1 / Math.max(400, cssWidth);
  const invH = 1 / Math.max(400, cssHeight);

  ctx.save();
  for (let i = 0; i < count; i++) {
    const p = THEME_PARTICLES_2D[i];
    const vxBase = spec.velX[0] + (spec.velX[1] - spec.velX[0]) * 0.5;
    const vyBase = spec.velY[0] + (spec.velY[1] - spec.velY[0]) * 0.5;
    let vx = vxBase * p.vxJitter;
    let vy = -vyBase * p.vyJitter;

    if (spec.mode === "bubbles") {
      vx += Math.sin(now * 0.001 + p.phase) * 3.5;
    } else if (spec.mode === "fireflies") {
      vx += Math.sin(now * 0.0008 + p.phase) * 4.2;
      vy += Math.cos(now * 0.0006 + p.phase * 1.3) * 2.2;
    } else if (spec.mode === "dust" || spec.mode === "minimal") {
      vx += Math.sin(now * 0.00045 + p.phase) * 1.8;
    }

    p.nx = (p.nx + vx * invW * dt + 1) % 1;
    p.ny = (p.ny + vy * invH * dt + 1) % 1;
    const x = p.nx * cssWidth;
    const y = p.ny * cssHeight;

    if (spec.mode === "rain") {
      const len = 14 + p.size * 6;
      ctx.strokeStyle = `rgba(${spec.primaryRgb}, ${baseAlpha.toFixed(3)})`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - len * 0.28, y + len);
      ctx.stroke();
    } else {
      const pulse =
        spec.mode === "fireflies" ? 0.65 + 0.35 * Math.sin(now * 0.002 + p.phase) : 1;
      const col = p.secondary ? spec.secondaryRgb : spec.primaryRgb;
      ctx.fillStyle = `rgba(${col}, ${(baseAlpha * pulse).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(x, y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawThemeVignette2D(
  ctx: CanvasRenderingContext2D,
  cssWidth: number,
  cssHeight: number,
  themeState: ThemeTransitionState
): void {
  const { fromTheme, toTheme, blend, isTransitioning } = themeState;
  const maxDim = Math.max(cssWidth, cssHeight);
  const minDim = Math.min(cssWidth, cssHeight);
  const innerR =
    fromTheme.vignette.innerRadiusRatio +
    (toTheme.vignette.innerRadiusRatio - fromTheme.vignette.innerRadiusRatio) * blend;
  const midRgba = isTransitioning
    ? lerpColorStrRgba(fromTheme.vignette.midRgba, toTheme.vignette.midRgba, blend)
    : toTheme.vignette.midRgba;
  const edgeRgba = isTransitioning
    ? lerpColorStrRgba(fromTheme.vignette.edgeRgba, toTheme.vignette.edgeRgba, blend)
    : toTheme.vignette.edgeRgba;

  const vg = ctx.createRadialGradient(
    cssWidth * 0.5,
    cssHeight * 0.48,
    minDim * innerR,
    cssWidth * 0.5,
    cssHeight * 0.5,
    maxDim * 0.78
  );
  vg.addColorStop(0, "rgba(0, 0, 0, 0)");
  vg.addColorStop(0.62, midRgba);
  vg.addColorStop(1, edgeRgba);
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, cssWidth, cssHeight);
}

function drawDreamyInstrumentGlow2D(
  ctx: CanvasRenderingContext2D,
  world: WorldState,
  spillScale = 1
): void {
  ctx.save();
  ctx.globalCompositeOperation = "screen";

  const paintSpill = (x: number, y: number, radius: number, rgb: string, alpha: number) => {
    const scaled = alpha * spillScale;
    const g = ctx.createRadialGradient(x, y, 0, x, y, radius);
    g.addColorStop(0, `rgba(${rgb}, ${(scaled * 0.24).toFixed(3)})`);
    g.addColorStop(0.45, `rgba(${rgb}, ${(scaled * 0.1).toFixed(3)})`);
    g.addColorStop(1, `rgba(${rgb}, 0)`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
  };

  for (const bar of world.bars) {
    if (bar.silent) continue;
    const raw = Math.max(bar.glow ?? 0, Math.min(1, Math.abs(bar.flexOffset ?? 0) * 0.18));
    if (raw <= 0.03) continue;
    const bulb = Math.pow(raw, 0.72);
    const mx = (bar.ax + bar.bx) * 0.5;
    const my = (bar.ay + bar.by) * 0.5;
    const len = Math.hypot(bar.bx - bar.ax, bar.by - bar.ay);
    paintSpill(mx, my, Math.max(95, len * 1.45), WALL_SPILL_RGB[bar.material], bulb);
  }

  for (const bmp of world.bumpers) {
    const pulse = bmp.pulse ?? 0;
    if (pulse <= 0.03) continue;
    paintSpill(bmp.x, bmp.y, bmp.radius * 5.2, "197, 167, 124", Math.pow(pulse, 0.7));
  }

  for (const spl of world.splitters) {
    const pulse = spl.pulse ?? 0;
    if (pulse <= 0.03) continue;
    paintSpill(spl.x, spl.y, spl.radius * 5.2, "181, 176, 189", Math.pow(pulse, 0.7));
  }

  for (const ring of world.rings) {
    if (ring.charge <= 0.04) continue;
    paintSpill(ring.x, ring.y, ring.radius * 3.4, "212, 206, 209", ring.charge * 0.65);
  }

  for (const rail of world.rails ?? []) {
    const glow = rail.activeGlow ?? 0;
    if (glow <= 0.04) continue;
    const geom = buildRailGeometry(rail);
    const pose = sampleRailPose(geom, rail.pulseT ?? 0.5);
    paintSpill(pose.point.x, pose.point.y, 90, "197, 167, 124", Math.pow(glow, 0.72) * 0.7);
  }

  ctx.restore();
}

function drawDreamyRipples2D(
  ctx: CanvasRenderingContext2D,
  world: WorldState
): void {
  if (world.ripples.length === 0) return;
  ctx.save();
  for (const r of world.ripples) {
    const t = Math.max(0, Math.min(1, r.age / Math.max(0.05, r.duration)));
    const easeOut = 1 - Math.pow(1 - t, 3);
    const fade = Math.pow(1 - t, 1.6);

    // Subtle soft collision pulse at contact point
    const pulseR = 12 + easeOut * 10;
    const pg = ctx.createRadialGradient(r.x, r.y, 0, r.x, r.y, pulseR);
    pg.addColorStop(0, `rgba(212, 206, 209, ${(fade * 0.28).toFixed(3)})`);
    pg.addColorStop(1, "rgba(212, 206, 209, 0)");
    ctx.fillStyle = pg;
    ctx.beginPath();
    ctx.arc(r.x, r.y, pulseR, 0, Math.PI * 2);
    ctx.fill();

    // Small calm expanding ring
    const ringR = 5 + easeOut * (r.maxRadius * 0.85);
    ctx.strokeStyle = r.color;
    ctx.globalAlpha = fade * 0.44;
    ctx.lineWidth = 1.6 * (1 - t * 0.65);
    ctx.beginPath();
    ctx.arc(r.x, r.y, ringR, 0, Math.PI * 2);
    ctx.stroke();

    if (r.doubleRing && t < 0.85) {
      ctx.globalAlpha = fade * 0.24;
      ctx.lineWidth = 1.05;
      ctx.beginPath();
      ctx.arc(r.x, r.y, ringR * 0.64, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawTransferRail2D(
  ctx: CanvasRenderingContext2D,
  rail: TransferRailPiece,
  isSelected: boolean,
  isHovered: boolean
): void {
  const geom = buildRailGeometry(rail);
  const pts = geom.centerPoints;
  const glow = rail.activeGlow ?? 0;

  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  // 1. Soft drop shadow
  ctx.save();
  ctx.translate(2, 4);
  ctx.strokeStyle = "rgba(10, 12, 22, 0.24)";
  ctx.lineWidth = geom.rodRadius * 2 + 1.2;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.stroke();
  ctx.restore();

  // 2. Refined champagne-bronze bridge ticks beneath rolling path
  ctx.strokeStyle = "#9C8567";
  ctx.lineWidth = 3.0;
  for (const br of geom.bridges) {
    ctx.beginPath();
    ctx.moveTo(br.point.x - br.upNormal.x * 1.5, br.point.y - br.upNormal.y * 1.5);
    ctx.lineTo(br.point.x - br.upNormal.x * 5.2, br.point.y - br.upNormal.y * 5.2);
    ctx.stroke();
  }

  // 3. Sculptural soft graphite-pewter metallic rail body
  ctx.strokeStyle = isSelected || isHovered ? "#494D68" : "#383C52";
  ctx.lineWidth = geom.rodRadius * 2;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.stroke();

  // 4. Muted silver brushed metallic sheen along the upper half
  ctx.strokeStyle = "rgba(212, 206, 209, 0.38)";
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.stroke();

  // 5. Delicate warm champagne filament on upper crest
  ctx.strokeStyle =
    glow > 0.04
      ? `rgba(232, 220, 204, ${(0.55 + glow * 0.35).toFixed(3)})`
      : isSelected
        ? "rgba(197, 167, 124, 0.85)"
        : "rgba(197, 167, 124, 0.42)";
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(
    pts[0].x + geom.upNormals[0].x * 2.1,
    pts[0].y + geom.upNormals[0].y * 2.1
  );
  for (let i = 1; i < pts.length; i++) {
    ctx.lineTo(
      pts[i].x + geom.upNormals[i].x * 2.1,
      pts[i].y + geom.upNormals[i].y * 2.1
    );
  }
  ctx.stroke();

  // 6. Subtle pearl-champagne collision highlight on upper surface impact
  const flash = rail.hitFlash ?? 0;
  if (flash > 0.04 && rail.hitX !== undefined && rail.hitY !== undefined) {
    const hg = ctx.createRadialGradient(rail.hitX, rail.hitY, 1, rail.hitX, rail.hitY, 12);
    hg.addColorStop(0, `rgba(232, 220, 204, ${(flash * 0.56).toFixed(3)})`);
    hg.addColorStop(1, "rgba(197, 167, 124, 0)");
    ctx.fillStyle = hg;
    ctx.beginPath();
    ctx.arc(rail.hitX, rail.hitY, 12, 0, Math.PI * 2);
    ctx.fill();
  }

  // 7. Soft traveling glint along upper contact surface while marble rolls on top
  if (glow > 0.04) {
    const pose = sampleRailPose(geom, rail.pulseT ?? 0.5);
    const gx = pose.point.x + pose.upNormal.x * geom.rodRadius;
    const gy = pose.point.y + pose.upNormal.y * geom.rodRadius;
    const rg = ctx.createRadialGradient(gx, gy, 1, gx, gy, 12);
    rg.addColorStop(0, `rgba(236, 226, 212, ${(glow * 0.44).toFixed(3)})`);
    rg.addColorStop(1, "rgba(197, 167, 124, 0)");
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.arc(gx, gy, 12, 0, Math.PI * 2);
    ctx.fill();
  }

  if (isSelected) {
    [
      { pt: geom.entryPoint, col: "#C5A77C", tag: "IN" },
      { pt: geom.exitPoint, col: "#89819F", tag: "OUT" },
    ].forEach(({ pt, col, tag }) => {
      ctx.fillStyle = "#191E30";
      ctx.strokeStyle = col;
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.font = `700 9px ${FONTS.mono}`;
      ctx.fillStyle = col;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(tag, pt.x, pt.y - 13);
    });
  }
  ctx.restore();
}

function drawPhysicalBar(
  ctx: CanvasRenderingContext2D,
  bar: Pick<BarPiece, "ax" | "ay" | "bx" | "by" | "material" | "locked" | "silent"> & {
    flexOffset?: number;
    flexVel?: number;
    hitNx?: number;
    hitNy?: number;
    glow?: number;
  },
  isSelected: boolean,
  isHovered: boolean
): void {
  const spec = MATERIALS[bar.material];
  drawOrganicInstrumentBar(ctx, bar, spec.thickness * 0.5, isSelected, isHovered);
}

export function renderWorld(
  ctx: CanvasRenderingContext2D,
  vp: ViewportTransform,
  world: WorldState,
  opts: RenderOptions
): void {
  const { cssWidth, cssHeight, scale, offsetX, offsetY } = vp;

  // 1. Multi-theme 5-layer atmospheric backdrop with smooth crossfade
  const themeState = backgroundThemeManager.getFrameState();
  const fromCanvas = backgroundThemeManager.getBackdropCanvas2D(themeState.fromTheme.id);
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(fromCanvas, 0, 0, ctx.canvas.width, ctx.canvas.height);
  if (themeState.isTransitioning) {
    const toCanvas = backgroundThemeManager.getBackdropCanvas2D(themeState.toTheme.id);
    ctx.globalAlpha = themeState.blend;
    ctx.drawImage(toCanvas, 0, 0, ctx.canvas.width, ctx.canvas.height);
    ctx.globalAlpha = 1;
  }
  ctx.restore();

  drawThemeVignette2D(ctx, cssWidth, cssHeight, themeState);
  drawThemeParticles2D(ctx, cssWidth, cssHeight, themeState);

  ctx.save();
  ctx.translate(offsetX, offsetY);
  ctx.scale(scale, scale);

  // 2. Subtle ambient instrument & rail illumination
  const spillScale =
    themeState.fromTheme.lighting.wallSpillOpacityScale +
    (themeState.toTheme.lighting.wallSpillOpacityScale -
      themeState.fromTheme.lighting.wallSpillOpacityScale) *
      themeState.blend;
  drawDreamyInstrumentGlow2D(ctx, world, spillScale);

  // 3. Optional dashed Hint overlay in Puzzle mode
  if (opts.hintOverlay) {
    ctx.save();
    ctx.setLineDash([6, 6]);
    ctx.strokeStyle = "rgba(181, 176, 189, 0.34)";
    for (const hb of opts.hintOverlay.bars ?? []) {
      const spec = MATERIALS[hb.material];
      ctx.lineWidth = spec.thickness;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(hb.ax, hb.ay);
      ctx.lineTo(hb.bx, hb.by);
      ctx.stroke();

      ctx.fillStyle = TOKENS.paper;
      ctx.lineWidth = 2;
      [
        { x: hb.ax, y: hb.ay },
        { x: hb.bx, y: hb.by },
      ].forEach((pt) => {
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      });
    }
    for (const hbmp of opts.hintOverlay.bumpers ?? []) {
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(hbmp.x, hbmp.y, hbmp.radius, 0, Math.PI * 2);
      ctx.stroke();
    }
    for (const hspl of opts.hintOverlay.splitters ?? []) {
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(hspl.x, hspl.y - hspl.radius);
      ctx.lineTo(hspl.x + hspl.radius, hspl.y);
      ctx.lineTo(hspl.x, hspl.y + hspl.radius);
      ctx.lineTo(hspl.x - hspl.radius, hspl.y);
      ctx.closePath();
      ctx.stroke();
    }
    ctx.restore();
  }

  // 4. Live Ghost Trajectory Preview (dotted matte curve)
  if (opts.showGhost) {
    for (const branch of opts.ghostBranches) {
      const pts = branch.points;
      for (let i = 1; i < pts.length; i++) {
        const fade = Math.max(0.05, 1 - i / pts.length);
        ctx.fillStyle = `rgba(181, 176, 189, ${(fade * 0.32).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(pts[i].x, pts[i].y, 2.0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // 5. Resonance Rings (Targets)
  for (const ring of world.rings) {
    const active = ring.charge > 0.05;
    const pulseScale = 1 + (ring.pulse ?? 0) * 0.12;
    const r = ring.radius * pulseScale;

    if (ring.charge > 0.01) {
      ctx.fillStyle = `rgba(77, 138, 120, ${(ring.charge * 0.16).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(ring.x, ring.y, r, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.strokeStyle = active ? TOKENS.ringActive : TOKENS.ringIdle;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(ring.x, ring.y, r, 0, Math.PI * 2);
    ctx.stroke();

    if (ring.charge > 0.01) {
      ctx.strokeStyle = TOKENS.ringActive;
      ctx.lineWidth = 4.5;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.arc(
        ring.x,
        ring.y,
        r - 5,
        -Math.PI / 2,
        -Math.PI / 2 + Math.PI * 2 * ring.charge
      );
      ctx.stroke();
    } else {
      ctx.fillStyle = "rgba(197, 167, 124, 0.35)";
      ctx.beginPath();
      ctx.arc(ring.x, ring.y, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // 6. Emitters (Premium Ivory & Brass Launcher)
  for (const em of world.emitters) {
    drawPremiumEmitter(
      ctx,
      em,
      world.beatClock,
      opts.selectedId === em.id,
      opts.hoveredId === em.id
    );
  }

  // 7. Splitters (Iridescent Crystal Prism Resonator)
  for (const spl of world.splitters) {
    drawIridescentPrism(
      ctx,
      spl,
      opts.selectedId === spl.id,
      opts.hoveredId === spl.id
    );
  }

  // 8. Bumpers (Elastic Coral Resonance Pad)
  for (const bmp of world.bumpers) {
    drawOrganicBumper(
      ctx,
      bmp,
      opts.selectedId === bmp.id,
      opts.hoveredId === bmp.id
    );
  }

  // 8.5. Transfer Rails (Dark Graphite + Cyan Luminous V-Rail)
  for (const rail of world.rails ?? []) {
    drawTransferRail2D(
      ctx,
      rail,
      opts.selectedId === rail.id,
      opts.hoveredId === rail.id
    );
  }

  // 9. Physical Acoustic Bars
  for (const bar of world.bars) {
    const isSel = opts.selectedId === bar.id;
    const isHov = opts.hoveredId === bar.id;

    let focusAlpha = 1;
    if (world.marbles.length > 0 && !isSel && !isHov) {
      const mx = (bar.ax + bar.bx) * 0.5;
      const my = (bar.ay + bar.by) * 0.5;
      let minDist = Infinity;
      for (const m of world.marbles) {
        const d = Math.hypot(m.x - mx, m.y - my);
        if (d < minDist) minDist = d;
      }
      if (minDist > 240) {
        focusAlpha = Math.max(0.76, 1 - ((minDist - 240) / 360) * 0.24);
      }
    }

    ctx.save();
    if (focusAlpha < 1) {
      ctx.globalAlpha = focusAlpha;
    }
    drawPhysicalBar(ctx, bar, isSel, isHov);

    // Interactive end handles + pitch tag when hovered or selected
    if (!bar.locked && (isSel || isHov)) {
      [
        { x: bar.ax, y: bar.ay },
        { x: bar.bx, y: bar.by },
      ].forEach((pt) => {
        ctx.fillStyle = TOKENS.paper;
        ctx.strokeStyle = TOKENS.ink;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 6.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = TOKENS.ink;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 2, 0, Math.PI * 2);
        ctx.fill();
      });

      const labelText =
        bar.noteLabel ?? lengthToNote(barLength(bar), world.scaleId, bar.material).noteName;
      const mx = (bar.ax + bar.bx) * 0.5;
      const my = Math.min(bar.ay, bar.by) - 20;
      ctx.font = `600 12.5px ${FONTS.mono}`;
      const labelW = ctx.measureText(labelText).width + 14;
      ctx.fillStyle = TOKENS.ink;
      ctx.beginPath();
      ctx.roundRect(mx - labelW * 0.5, my - 11, labelW, 21, 6);
      ctx.fill();
      ctx.fillStyle = TOKENS.paper;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(labelText, mx, my);
    } else if (bar.noteLabel) {
      const mx = (bar.ax + bar.bx) * 0.5;
      const my = Math.min(bar.ay, bar.by) - 13;
      const bulb = bar.glow ?? 0;
      ctx.font = `600 10px ${FONTS.mono}`;
      ctx.fillStyle =
        bulb > 0.06 ? MATERIALS[bar.material].highlightColor : "rgba(181, 176, 189, 0.52)";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(bar.noteLabel, mx, my);
    }
    ctx.restore();
  }

  // 10. Draft bar while user is actively drawing on canvas
  if (opts.draftBar) {
    const db = opts.draftBar;
    drawPhysicalBar(ctx, db, true, false);

    const len = barLength(db);
    const note = lengthToNote(len, world.scaleId, db.material);
    const mx = (db.ax + db.bx) * 0.5;
    const my = Math.min(db.ay, db.by) - 22;
    ctx.font = `600 12.5px ${FONTS.mono}`;
    const labelW = ctx.measureText(note.noteName).width + 16;
    ctx.fillStyle = TOKENS.paper;
    ctx.strokeStyle = TOKENS.borderStrong;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(mx - labelW * 0.5, my - 11, labelW, 21, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = TOKENS.ink;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(note.noteName, mx, my);
  }

  // 11. Gentle collision expanding rings & pulses
  drawDreamyRipples2D(ctx, world);

  // 12. Dream Marble & Restrained Motion Trail (main visual focus)
  for (const m of world.marbles) {
    const ix = m.prevX + (m.x - m.prevX) * opts.interpAlpha;
    const iy = m.prevY + (m.y - m.prevY) * opts.interpAlpha;
    drawPremiumMarble(
      ctx,
      m,
      ix,
      iy,
      opts.followedMarbleId === m.id,
      vp.scale,
      "pearl"
    );
  }

  // 13. Floating Note Popups (crisp note pill rising cleanly)
  for (const pop of world.popups) {
    const t = Math.min(1, pop.age / pop.duration);
    const alpha = t < 0.18 ? t / 0.18 : Math.max(0, 1 - (t - 0.18) / 0.82);
    const y = pop.y - t * 28;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = `700 13px ${FONTS.mono}`;
    ctx.fillStyle = pop.color;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(pop.text, pop.x, y);
    ctx.restore();
  }

  ctx.restore();
}
