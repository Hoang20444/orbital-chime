import { TOKENS } from "../theme/tokens.ts";
import { backgroundThemeManager } from "../theme/BackgroundThemeManager.ts";
import {
  BAR_STYLE_SPECS,
  HARDWARE_STYLE_SPECS,
  getStyledBarTone,
  instrumentStyleManager,
  type BarShapeId,
  type InstrumentStyleSelection,
} from "../theme/instrumentStyles.ts";
import type {
  BarPiece,
  BumperPiece,
  Emitter,
  Marble,
  SplitterPiece,
} from "./types.ts";

export type MarbleVariant = "obsidian" | "amber" | "pearl" | "echo" | "prism";

function hexToCss(hex: number): string {
  return `#${hex.toString(16).padStart(6, "0")}`;
}

function hexToRgba(hex: number, alpha: number): string {
  const r = (hex >> 16) & 255;
  const g = (hex >> 8) & 255;
  const b = hex & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)})`;
}

let cachedDustThemeId = "";
let cachedDustBright = false;
let cachedDustPrimaryRgb = "240, 178, 100";
let cachedDustSecondaryRgb = "255, 216, 156";
let cachedDustCoreRgb = "255, 248, 232";

function parseCssHexRgb(hexStr: string): [number, number, number] {
  const clean = hexStr.startsWith("#") ? hexStr.slice(1) : hexStr;
  const num = parseInt(clean, 16);
  if (Number.isNaN(num)) return [240, 178, 100];
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function getActiveThemeDustRgb(brightMode: boolean): {
  primary: string;
  secondary: string;
  core: string;
} {
  const theme = backgroundThemeManager.getEffectiveTheme();
  if (theme.id !== cachedDustThemeId || brightMode !== cachedDustBright) {
    cachedDustThemeId = theme.id;
    cachedDustBright = brightMode;
    const [pr, pg, pb] = parseCssHexRgb(theme.accentHex);
    const [sr, sg, sb] = parseCssHexRgb(theme.swatches[2] || theme.transitionColorHex);
    const lift = brightMode ? 0.0 : 0.22;
    const lr = Math.min(255, Math.round(pr + (255 - pr) * lift));
    const lg = Math.min(255, Math.round(pg + (255 - pg) * lift));
    const lb = Math.min(255, Math.round(pb + (255 - pb) * lift));
    const sr2 = Math.min(255, Math.round(sr + (255 - sr) * (lift + 0.08)));
    const sg2 = Math.min(255, Math.round(sg + (255 - sg) * (lift + 0.08)));
    const sb2 = Math.min(255, Math.round(sb + (255 - sb) * (lift + 0.08)));
    const coreMix = brightMode ? 0.34 : 0.68;
    const cr = Math.min(255, Math.round(lr + (255 - lr) * coreMix));
    const cg = Math.min(255, Math.round(lg + (255 - lg) * coreMix));
    const cb = Math.min(255, Math.round(lb + (255 - lb) * coreMix));
    cachedDustPrimaryRgb = `${lr}, ${lg}, ${lb}`;
    cachedDustSecondaryRgb = `${sr2}, ${sg2}, ${sb2}`;
    cachedDustCoreRgb = `${cr}, ${cg}, ${cb}`;
  }
  return {
    primary: cachedDustPrimaryRgb,
    secondary: cachedDustSecondaryRgb,
    core: cachedDustCoreRgb,
  };
}

/**
 * Traces a strictly straight, sleek, slender percussion bar silhouette with
 * clean rounded shoulders (zero vertical arch or bend curvature).
 */
export function traceOrganicBarPath(
  ctx: CanvasRenderingContext2D,
  halfLen: number,
  halfThick: number,
  bendY: number,
  pad = 0,
  _archRatio = 0,
  barShape: BarShapeId = "slender_bar"
): void {
  const hl = Math.max(12, halfLen + pad);
  const ht = Math.max(2.3, halfThick * 0.56 + pad);
  const yOff = bendY * 0.35;

  ctx.beginPath();
  if (barShape === "crystal_prism") {
    // Strictly straight flat top + faceted angled prism bottom
    const inset = Math.min(8, hl * 0.12);
    ctx.moveTo(-hl, yOff - ht);
    ctx.lineTo(hl, yOff - ht);
    ctx.lineTo(hl, yOff + ht * 0.15);
    ctx.lineTo(hl - inset, yOff + ht * 1.15);
    ctx.lineTo(-hl + inset, yOff + ht * 1.15);
    ctx.lineTo(-hl, yOff + ht * 0.15);
  } else if (barShape === "wall_shelf" || barShape === "piano_key" || barShape === "neon_plinth") {
    const r = barShape === "neon_plinth" ? 2.4 : 2.0;
    ctx.roundRect(-hl, yOff - ht, hl * 2, ht * 2, r);
  } else if (barShape === "resonator_xylo") {
    ctx.roundRect(-hl, yOff - ht, hl * 2, ht * 1.85, 2.6);
  } else {
    const r = Math.min(ht * 0.96, hl * 0.22);
    ctx.roundRect(-hl, yOff - ht, hl * 2, ht * 2, r);
  }
  ctx.closePath();
}

export function drawOrganicInstrumentBar(
  ctx: CanvasRenderingContext2D,
  bar: Pick<
    BarPiece,
    | "ax"
    | "ay"
    | "bx"
    | "by"
    | "material"
    | "locked"
    | "silent"
    | "flexOffset"
    | "flexVel"
    | "hitNx"
    | "hitNy"
    | "glow"
  > & { id?: string },
  halfThick: number,
  isSelected: boolean,
  isHovered: boolean,
  styleOverride?: InstrumentStyleSelection,
  brightMode = false
): void {
  const style = styleOverride ?? instrumentStyleManager.getActiveSelection();
  const barStyle = style.barStyle;
  const barShape = style.barShape ?? "wall_shelf";
  const spec = BAR_STYLE_SPECS[barStyle];
  const tone = getStyledBarTone(bar.id, bar.material, barStyle);

  const topStop = bar.silent ? "#42465E" : tone.topCss;
  const midStop = bar.silent ? "#32364B" : tone.midCss;
  const botStop = bar.silent ? "#25293B" : tone.botCss;
  const edgeStop = bar.silent ? "#141724" : tone.edgeCss;
  const collarCss = hexToCss(tone.collarHex);

  const rawDx = bar.bx - bar.ax;
  const rawDy = bar.by - bar.ay;
  const len = Math.hypot(rawDx, rawDy);
  if (len < 2) return;

  // Normalize visual orientation so attachments and resonator pipes hang downward
  const flipped = rawDx < 0;
  const dx = flipped ? -rawDx : rawDx;
  const dy = flipped ? -rawDy : rawDy;

  const halfLen = len * 0.5;
  const midX = (bar.ax + bar.bx) * 0.5;
  const midY = (bar.ay + bar.by) * 0.5;
  const angle = Math.atan2(dy, dx);

  const flex = bar.flexOffset ?? 0;
  const hnx = bar.hitNx ?? 0;
  const hny = bar.hitNy ?? -1;
  const localPerpX = -Math.sin(angle);
  const localPerpY = Math.cos(angle);
  const bendY = flex * (hnx * localPerpX + hny * localPerpY);

  // Strictly unlit at idle; illuminates strongly on collision (both bar & wide background wash)
  const rawGlow = bar.silent ? 0 : Math.max(0, bar.glow ?? 0);
  const hitGlow = rawGlow > 0.01 ? Math.pow(rawGlow, 0.66) : 0;

  const cosA = Math.cos(angle);
  const sinA = Math.sin(angle);
  const elev = isSelected ? 2.2 : 0;
  const shX = (5.0 + elev) * cosA + (9.5 + elev) * sinA;
  const shY = -(5.0 + elev) * sinA + (9.5 + elev) * cosA;
  const bevX = 1.6 * sinA;
  const bevY = 1.6 * cosA;
  const slimHt = Math.max(2.3, halfThick * 0.56);
  const yOff = bendY * 0.35;

  ctx.save();
  ctx.translate(midX, midY);
  ctx.rotate(angle);

  // Layer 0: Vibrant colored background light-wash aura (subtle at idle, vivid on impact)
  if (!bar.silent) {
    const washAlpha = 0.11 + hitGlow * 0.36;
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    const washR = Math.max(72, halfLen * 1.62) * (0.92 + hitGlow * 0.18);
    const bgWash = ctx.createRadialGradient(0, yOff + 3, 2, 0, yOff + 3, washR);
    bgWash.addColorStop(0, `rgba(${tone.rgb}, ${washAlpha.toFixed(3)})`);
    bgWash.addColorStop(0.45, `rgba(${tone.rgb}, ${(washAlpha * 0.44).toFixed(3)})`);
    bgWash.addColorStop(1, `rgba(${tone.rgb}, 0)`);
    ctx.fillStyle = bgWash;
    ctx.beginPath();
    ctx.ellipse(0, yOff + 3, washR * 1.14, washR * 0.72, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Layer 1: Crisp directional wall cast shadow
  ctx.save();
  ctx.translate(shX * 0.78, shY * 0.78);
  ctx.fillStyle = "rgba(6, 10, 20, 0.34)";
  traceOrganicBarPath(ctx, halfLen, halfThick * 0.74, bendY * 0.85, 1.6, spec.archRatio, barShape);
  ctx.fill();
  ctx.restore();

  // Petite architectural sub-structures beneath the thin main bar
  if (barShape === "wall_shelf") {
    const bSpan = Math.max(10, halfLen * 0.62);
    [-bSpan, bSpan].forEach((bx) => {
      ctx.save();
      ctx.fillStyle = "rgba(8, 12, 22, 0.28)";
      ctx.beginPath();
      ctx.moveTo(bx + 1.5, yOff + slimHt + 1.2);
      ctx.lineTo(bx + 3.8, yOff + slimHt + 7.2);
      ctx.lineTo(bx - 0.8, yOff + slimHt + 7.2);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = collarCss;
      ctx.strokeStyle = "rgba(20, 16, 12, 0.45)";
      ctx.lineWidth = 0.65;
      ctx.beginPath();
      ctx.moveTo(bx - 1.8, yOff + slimHt - 0.3);
      ctx.lineTo(bx + 1.8, yOff + slimHt - 0.3);
      ctx.lineTo(bx + 1.1, yOff + slimHt + 6.2);
      ctx.lineTo(bx - 1.1, yOff + slimHt + 6.2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    });
    // Slim under-shelf LED diffuser glow strip
    if (!bar.silent) {
      ctx.save();
      ctx.fillStyle = hitGlow > 0.05 ? tone.topCss : `rgba(${tone.rgb}, 0.32)`;
      if (hitGlow > 0.05) {
        ctx.shadowColor = tone.css;
        ctx.shadowBlur = 7 * hitGlow;
      }
      ctx.fillRect(-halfLen + 8, yOff + slimHt - 0.3, (halfLen - 8) * 2, 1.4);
      ctx.restore();
    }
  } else if (barShape === "piano_key") {
    ctx.save();
    ctx.fillStyle = "#191E2D";
    ctx.strokeStyle = "rgba(255,255,255,0.12)";
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.roundRect(-halfLen + 3, yOff + slimHt - 0.6, (halfLen - 3) * 2, 3.2, 1.4);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  } else if (barShape === "resonator_xylo") {
    const count = Math.max(4, Math.min(7, Math.round(len / 26)));
    const pSpan = Math.max(14, len * 0.66);
    for (let i = 0; i < count; i++) {
      const f = count === 1 ? 0.5 : i / (count - 1);
      const px = (f - 0.5) * pSpan;
      const pLen = 5.5 + (1 - f * 0.5) * 6 + Math.sin(f * Math.PI) * 1.8;
      ctx.fillStyle = collarCss;
      ctx.strokeStyle = "rgba(20, 16, 12, 0.45)";
      ctx.lineWidth = 0.6;
      ctx.beginPath();
      ctx.roundRect(px - 1.4, yOff + slimHt, 2.8, pLen, 1.0);
      ctx.fill();
      ctx.stroke();
      if (!bar.silent && hitGlow > 0.04) {
        ctx.fillStyle = tone.topCss;
        ctx.fillRect(px - 1.5, yOff + slimHt + pLen - 1.5, 3.0, 1.4);
      }
    }
  }

  // Layer 2: Smooth sculpted lower thickness depth
  ctx.save();
  ctx.translate(bevX, bevY);
  ctx.fillStyle = edgeStop;
  traceOrganicBarPath(ctx, halfLen, halfThick, bendY, 0, spec.archRatio, barShape);
  ctx.fill();
  ctx.restore();

  // Layer 3: Main smooth material body
  const bodyGrad = ctx.createLinearGradient(0, -halfThick * 1.9, 0, halfThick * 1.9);
  bodyGrad.addColorStop(0, topStop);
  bodyGrad.addColorStop(0.52, midStop);
  bodyGrad.addColorStop(1, botStop);
  ctx.fillStyle = bodyGrad;
  traceOrganicBarPath(ctx, halfLen, halfThick, bendY, 0, spec.archRatio, barShape);
  ctx.fill();

  // Layer 4: Style-authentic organic surface craft (zero harsh polygons) & localized collision glow
  ctx.save();
  ctx.clip();

  if (!bar.silent) {
    const slimHt = Math.max(3.1, halfThick * 0.74);
    const yOff = bendY * 0.35;
    if (barStyle === "artisan_marimba") {
      // Straight longitudinal wood grain along the slender bar
      ctx.strokeStyle = "rgba(42, 22, 10, 0.22)";
      ctx.lineWidth = 0.95;
      for (let g = -1; g <= 1; g++) {
        const oy = yOff + g * (slimHt * 0.44);
        ctx.beginPath();
        ctx.moveTo(-halfLen, oy);
        ctx.bezierCurveTo(
          -halfLen * 0.35,
          oy + (g % 2 === 0 ? 1.1 : -1.0),
          halfLen * 0.35,
          oy + (g % 2 === 0 ? -0.9 : 1.0),
          halfLen,
          oy
        );
        ctx.stroke();
      }
      ctx.strokeStyle = "rgba(255, 238, 206, 0.22)";
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.moveTo(-halfLen * 0.86, yOff - slimHt * 0.52);
      ctx.lineTo(halfLen * 0.86, yOff - slimHt * 0.52);
      ctx.stroke();
    } else if (barStyle === "sculpted_brass") {
      const sheen = ctx.createLinearGradient(-halfLen, 0, halfLen, 0);
      sheen.addColorStop(0, "rgba(255, 255, 255, 0.04)");
      sheen.addColorStop(0.28, "rgba(255, 248, 232, 0.28)");
      sheen.addColorStop(0.5, "rgba(24, 18, 12, 0.14)");
      sheen.addColorStop(0.74, "rgba(255, 248, 232, 0.24)");
      sheen.addColorStop(1, "rgba(255, 255, 255, 0.05)");
      ctx.fillStyle = sheen;
      ctx.fillRect(-halfLen - 2, yOff - slimHt * 2, (halfLen + 2) * 2, slimHt * 4);

      ctx.strokeStyle = "rgba(255, 252, 242, 0.38)";
      ctx.lineWidth = 1.05;
      ctx.beginPath();
      ctx.moveTo(-halfLen * 0.9, yOff - slimHt * 0.52);
      ctx.lineTo(halfLen * 0.9, yOff - slimHt * 0.52);
      ctx.stroke();
    } else if (barStyle === "kintsugi_stone") {
      ctx.strokeStyle = hitGlow > 0.04 ? "rgba(255, 230, 152, 0.92)" : "rgba(232, 192, 108, 0.68)";
      ctx.lineWidth = hitGlow > 0.04 ? 1.45 : 1.05;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(-halfLen * 0.52, yOff - slimHt);
      ctx.bezierCurveTo(-halfLen * 0.32, yOff - slimHt * 0.1, -halfLen * 0.24, yOff + slimHt * 0.5, -halfLen * 0.04, yOff + slimHt);
      ctx.moveTo(halfLen * 0.14, yOff - slimHt);
      ctx.bezierCurveTo(halfLen * 0.26, yOff + slimHt * 0.1, halfLen * 0.36, yOff - slimHt * 0.2, halfLen * 0.56, yOff + slimHt);
      ctx.stroke();
    } else if (barStyle === "celadon_porcelain") {
      ctx.strokeStyle = "rgba(255, 255, 255, 0.46)";
      ctx.lineWidth = 1.45;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(-halfLen * 0.84, yOff - slimHt * 0.52);
      ctx.lineTo(halfLen * 0.84, yOff - slimHt * 0.52);
      ctx.stroke();
    } else {
      const silkBand = ctx.createLinearGradient(0, yOff - slimHt, 0, yOff + slimHt);
      silkBand.addColorStop(0, "rgba(255, 255, 255, 0.40)");
      silkBand.addColorStop(0.32, "rgba(255, 255, 255, 0.06)");
      silkBand.addColorStop(0.78, "rgba(255, 255, 255, 0.0)");
      silkBand.addColorStop(1, "rgba(255, 255, 255, 0.16)");
      ctx.fillStyle = silkBand;
      ctx.fillRect(-halfLen - 2, yOff - slimHt * 2, (halfLen + 2) * 2, slimHt * 4);

      ctx.strokeStyle =
        barStyle === "aurora_ribbon"
          ? "rgba(255, 250, 255, 0.56)"
          : "rgba(255, 255, 255, 0.52)";
      ctx.lineWidth = 1.35;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(-halfLen * 0.86, yOff - slimHt * 0.55);
      ctx.lineTo(halfLen * 0.86, yOff - slimHt * 0.55);
      ctx.stroke();
    }
  }

  // Localized internal illumination strictly on collision
  if (hitGlow > 0.02 && !bar.silent) {
    ctx.save();
    ctx.globalAlpha = Math.min(0.84, hitGlow * 0.84);
    ctx.fillStyle = tone.topCss;
    traceOrganicBarPath(ctx, halfLen, halfThick, bendY, 0, spec.archRatio, barShape);
    ctx.fill();

    const coreGrad = ctx.createRadialGradient(0, bendY * 0.2, 1, 0, bendY * 0.2, halfLen * 0.88);
    if (style.impactStyle === "water_caustic") {
      coreGrad.addColorStop(0, `rgba(242, 252, 255, ${(hitGlow * 0.92).toFixed(3)})`);
      coreGrad.addColorStop(0.45, `rgba(${tone.rgb}, ${(hitGlow * 0.56).toFixed(3)})`);
    } else if (style.impactStyle === "kintsugi_bloom") {
      coreGrad.addColorStop(0, `rgba(255, 240, 186, ${(hitGlow * 0.96).toFixed(3)})`);
      coreGrad.addColorStop(0.45, `rgba(255, 182, 78, ${(hitGlow * 0.56).toFixed(3)})`);
    } else if (style.impactStyle === "zen_whisper") {
      coreGrad.addColorStop(0, `rgba(250, 252, 255, ${(hitGlow * 0.72).toFixed(3)})`);
      coreGrad.addColorStop(0.45, `rgba(${tone.rgb}, ${(hitGlow * 0.38).toFixed(3)})`);
    } else {
      coreGrad.addColorStop(0, `rgba(255, 248, 220, ${(hitGlow * 0.94).toFixed(3)})`);
      coreGrad.addColorStop(0.45, `rgba(255, 218, 148, ${(hitGlow * 0.5).toFixed(3)})`);
    }
    coreGrad.addColorStop(1, `rgba(${tone.rgb}, 0)`);
    ctx.globalAlpha = 1;
    ctx.fillStyle = coreGrad;
    ctx.fillRect(-halfLen - 2, -halfThick * 2.5, (halfLen + 2) * 2, halfThick * 5);
    ctx.restore();
  }

  // Lightbox luminous center diffuser band inside neon_plinth
  if (barShape === "neon_plinth" && !bar.silent) {
    ctx.fillStyle = hitGlow > 0.04 ? "#FFF8EA" : `rgba(${tone.rgb}, 0.85)`;
    ctx.fillRect(-halfLen + 6, yOff - 1.3, (halfLen - 6) * 2, 2.8);
  }
  ctx.restore();

  // Outer refined smooth rim (crisp dark-ink framing on bright pastel worlds)
  ctx.save();
  if (brightMode && !isSelected) {
    ctx.strokeStyle = "rgba(28, 34, 52, 0.78)";
    ctx.lineWidth = 2.0;
    traceOrganicBarPath(ctx, halfLen, halfThick, bendY, 0, spec.archRatio, barShape);
    ctx.stroke();
  }
  ctx.strokeStyle = isSelected
    ? brightMode
      ? "#24304C"
      : "#F0D29C"
    : hitGlow > 0.06
      ? style.impactStyle === "water_caustic"
        ? tone.topCss
        : "#FFE8B8"
      : brightMode
        ? "rgba(255, 255, 255, 0.55)"
        : barStyle === "artisan_marimba"
          ? "rgba(255, 232, 198, 0.28)"
          : "rgba(255, 255, 255, 0.42)";
  ctx.lineWidth = isSelected ? 2.2 : brightMode ? 0.9 : 1.15;
  traceOrganicBarPath(ctx, halfLen, halfThick, bendY, 0, spec.archRatio, barShape);
  ctx.stroke();
  ctx.restore();

  // Shape-appropriate end hardware (no round nails on shelves/piano keys/lightboxes/prisms!)
  const collarX = Math.max(10, halfLen - 4.4);

  if (barShape === "neon_plinth") {
    [-halfLen + 3, halfLen - 3].forEach((cx) => {
      ctx.fillStyle = "#1D2233";
      ctx.strokeStyle = "rgba(255,255,255,0.18)";
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.roundRect(cx - 3.2, yOff - slimHt - 1.1, 6.4, (slimHt + 1.1) * 2, 1.4);
      ctx.fill();
      ctx.stroke();
    });
  } else if (barShape === "crystal_prism") {
    [-halfLen + 4, halfLen - 4].forEach((cx) => {
      ctx.fillStyle = collarCss;
      ctx.strokeStyle = "rgba(28, 22, 14, 0.5)";
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.roundRect(cx - 2.2, yOff - slimHt - 0.8, 4.4, slimHt * 2.2, 1.2);
      ctx.fill();
      ctx.stroke();
    });
  } else if (barShape === "wall_shelf" || barShape === "piano_key" || barShape === "resonator_xylo") {
    if (barShape === "resonator_xylo") {
      const nodeX = halfLen * 0.56;
      [-nodeX, nodeX].forEach((nx) => {
        ctx.fillStyle = collarCss;
        ctx.beginPath();
        ctx.arc(nx, yOff - slimHt * 0.2, 2.0, 0, Math.PI * 2);
        ctx.fill();
      });
    }
  } else if (barStyle === "artisan_marimba") {
    const nodeX = halfLen * 0.56;
    [-nodeX, nodeX].forEach((nx) => {
      ctx.fillStyle = collarCss;
      ctx.strokeStyle = "rgba(42, 24, 10, 0.55)";
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.arc(nx, yOff, 2.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    });
  } else if (!spec.hasEndFerrule) {
    [-collarX, collarX].forEach((px) => {
      ctx.fillStyle = "#F4F6FC";
      ctx.strokeStyle = "rgba(180, 196, 224, 0.65)";
      ctx.lineWidth = 0.75;
      ctx.beginPath();
      ctx.arc(px, yOff, 2.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      if (spec.hasDewdropCharm && !bar.silent) {
        drawSmoothDewdrop2D(ctx, px, yOff + slimHt + 2.4, collarCss, tone.topCss);
      }
    });
  } else {
    [-collarX, collarX].forEach((px, idx) => {
      const dir = idx === 0 ? -1 : 1;
      ctx.save();
      ctx.translate(px, yOff);
      const ferH = slimHt + 0.65;
      ctx.fillStyle = collarCss;
      ctx.strokeStyle = "rgba(38, 26, 12, 0.5)";
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.roundRect(-2.6, -ferH, 5.2, ferH * 2, 2.4);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = bar.locked ? TOKENS.paper : tone.topCss;
      ctx.strokeStyle = "rgba(255,255,255,0.6)";
      ctx.lineWidth = 0.7;
      ctx.beginPath();
      ctx.arc(dir * 2.6, 0, 2.0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      if (spec.hasDewdropCharm && !bar.silent) {
        drawSmoothDewdrop2D(ctx, px, yOff + slimHt + 2.4, collarCss, tone.topCss);
      }
    });
  }

  // Impact acoustic ripples tailored to active impactStyle
  if (!bar.silent && hitGlow > 0.06) {
    const ripR = 11 + (1 - hitGlow) * 32;
    ctx.save();
    if (style.impactStyle === "zen_whisper") {
      ctx.strokeStyle = `rgba(235, 244, 255, ${(hitGlow * 0.62).toFixed(3)})`;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.ellipse(0, bendY * 0.5 - halfThick * 0.3, ripR * 0.92, ripR * 0.28, 0, 0, Math.PI * 2);
      ctx.stroke();
    } else if (style.impactStyle === "water_caustic") {
      ctx.strokeStyle = `rgba(${tone.rgb}, ${(hitGlow * 0.78).toFixed(3)})`;
      ctx.lineWidth = 1.45;
      ctx.beginPath();
      ctx.ellipse(0, bendY * 0.5 - halfThick * 0.3, ripR, ripR * 0.32, 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = `rgba(236, 250, 255, ${(hitGlow * 0.58).toFixed(3)})`;
      ctx.lineWidth = 1.05;
      ctx.beginPath();
      ctx.ellipse(0, bendY * 0.5 - halfThick * 0.3, ripR * 0.62, ripR * 0.2, 0, 0, Math.PI * 2);
      ctx.stroke();
    } else if (style.impactStyle === "kintsugi_bloom") {
      ctx.strokeStyle = `rgba(255, 198, 92, ${(hitGlow * 0.85).toFixed(3)})`;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.ellipse(0, bendY * 0.5 - halfThick * 0.3, ripR * 1.04, ripR * 0.32, 0, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      ctx.strokeStyle = `rgba(255, 232, 168, ${(hitGlow * 0.78).toFixed(3)})`;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.ellipse(0, bendY * 0.5 - halfThick * 0.3, ripR, ripR * 0.3, 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = `rgba(${tone.rgb}, ${(hitGlow * 0.52).toFixed(3)})`;
      ctx.beginPath();
      ctx.ellipse(0, bendY * 0.5 - halfThick * 0.3, ripR * 0.66, ripR * 0.2, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Subtle hover / selection halo
  if ((isHovered || isSelected) && !bar.locked) {
    ctx.strokeStyle = isSelected ? "rgba(240, 210, 156, 0.65)" : "rgba(255, 255, 255, 0.3)";
    ctx.lineWidth = isSelected ? 1.5 : 1.1;
    traceOrganicBarPath(ctx, halfLen, halfThick, bendY, 3.2, spec.archRatio);
    ctx.stroke();
  }

  ctx.restore();
}

function drawSmoothDewdrop2D(
  ctx: CanvasRenderingContext2D,
  x: number,
  topY: number,
  ringCss: string,
  glassCss: string
): void {
  ctx.strokeStyle = ringCss;
  ctx.lineWidth = 1.0;
  ctx.beginPath();
  ctx.arc(x, topY, 1.5, 0, Math.PI * 2);
  ctx.stroke();

  const dropTop = topY + 1.4;
  const dropBot = dropTop + 9.2;
  ctx.fillStyle = glassCss;
  ctx.strokeStyle = "rgba(255, 255, 255, 0.52)";
  ctx.lineWidth = 0.65;
  ctx.beginPath();
  ctx.moveTo(x, dropTop);
  ctx.bezierCurveTo(x + 2.9, dropTop + 3.5, x + 3.1, dropBot - 0.6, x, dropBot);
  ctx.bezierCurveTo(x - 3.1, dropBot - 0.6, x - 2.9, dropTop + 3.5, x, dropTop);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "rgba(255, 255, 255, 0.45)";
  ctx.beginPath();
  ctx.ellipse(x - 0.8, dropTop + 5.2, 0.75, 1.6, -0.22, 0, Math.PI * 2);
  ctx.fill();
}

export function drawOrganicBumper(
  ctx: CanvasRenderingContext2D,
  bmp: BumperPiece,
  isSelected: boolean,
  isHovered: boolean,
  styleOverride?: InstrumentStyleSelection
): void {
  const style = styleOverride ?? instrumentStyleManager.getActiveSelection();
  const hw = HARDWARE_STYLE_SPECS[style.hardwareStyle];
  const pulse = bmp.pulse ?? 0;
  const bulb = pulse > 0 ? Math.pow(pulse, 0.65) : 0;
  const r = bmp.radius * (1 + pulse * 0.1);

  // Contact shadow
  ctx.fillStyle = "rgba(10, 12, 22, 0.34)";
  ctx.beginPath();
  ctx.arc(bmp.x + 2.2, bmp.y + 4.2, r + 1.2, 0, Math.PI * 2);
  ctx.fill();

  // Outer turned collar ring
  const collarGrad = ctx.createLinearGradient(bmp.x - r, bmp.y - r, bmp.x + r, bmp.y + r);
  collarGrad.addColorStop(0, hexToCss(hw.collarHex));
  collarGrad.addColorStop(1, hexToRgba(hw.emitterFaceHex, 0.96));
  ctx.fillStyle = collarGrad;
  ctx.strokeStyle = isSelected || isHovered ? "#F0D29C" : bulb > 0.08 ? hexToCss(hw.domeLitHex) : hexToRgba(hw.collarHex, 0.72);
  ctx.lineWidth = isSelected ? 2.0 : 1.25;
  ctx.beginPath();
  ctx.arc(bmp.x, bmp.y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Smooth rounded inner cushion dome
  const innerR = Math.max(6, r - 3.6);
  ctx.save();
  if (bulb > 0.04) {
    ctx.shadowColor = hw.accentCss;
    ctx.shadowBlur = 12 * bulb;
  }
  const domeGrad = ctx.createRadialGradient(
    bmp.x - innerR * 0.32,
    bmp.y - innerR * 0.34,
    innerR * 0.1,
    bmp.x,
    bmp.y,
    innerR
  );
  if (bulb > 0.05) {
    domeGrad.addColorStop(0, "#FAF5EE");
    domeGrad.addColorStop(0.55, hexToCss(hw.domeLitHex));
    domeGrad.addColorStop(1, hexToCss(hw.domeHex));
  } else {
    domeGrad.addColorStop(0, hexToRgba(hw.domeLitHex, 0.65));
    domeGrad.addColorStop(0.55, hexToCss(hw.domeHex));
    domeGrad.addColorStop(1, hexToCss(hw.emitterFaceHex));
  }

  ctx.fillStyle = domeGrad;
  ctx.beginPath();
  ctx.arc(bmp.x, bmp.y, innerR, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Smooth specular crescent
  ctx.strokeStyle = bulb > 0.05 ? "rgba(255, 250, 242, 0.8)" : "rgba(255, 255, 255, 0.34)";
  ctx.lineWidth = 1.6;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.arc(bmp.x, bmp.y, innerR - 2.4, Math.PI * 1.06, Math.PI * 1.66);
  ctx.stroke();

  ctx.fillStyle = bulb > 0.05 ? "rgba(255, 250, 244, 0.88)" : hexToRgba(hw.collarHex, 0.42);
  ctx.beginPath();
  ctx.arc(bmp.x, bmp.y, Math.max(3.4, innerR * 0.28), 0, Math.PI * 2);
  ctx.fill();
}

export function drawIridescentPrism(
  ctx: CanvasRenderingContext2D,
  spl: SplitterPiece,
  isSelected: boolean,
  isHovered: boolean,
  styleOverride?: InstrumentStyleSelection
): void {
  const style = styleOverride ?? instrumentStyleManager.getActiveSelection();
  const hwSpec = HARDWARE_STYLE_SPECS[style.hardwareStyle];
  const pulse = spl.pulse ?? 0;
  const r = spl.radius * (1 + pulse * 0.12);
  const rx = r * 1.18;
  const ry = r * 0.72;

  // Smooth biconvex optical lens (no harsh sharp corners)
  const traceLens = (ox = 0, oy = 0, expand = 0) => {
    const w = rx + expand;
    const h = ry + expand * 0.72;
    ctx.beginPath();
    ctx.moveTo(spl.x + ox - w, spl.y + oy);
    ctx.bezierCurveTo(
      spl.x + ox - w * 0.55,
      spl.y + oy - h * 1.15,
      spl.x + ox + w * 0.55,
      spl.y + oy - h * 1.15,
      spl.x + ox + w,
      spl.y + oy
    );
    ctx.bezierCurveTo(
      spl.x + ox + w * 0.55,
      spl.y + oy + h * 1.15,
      spl.x + ox - w * 0.55,
      spl.y + oy + h * 1.15,
      spl.x + ox - w,
      spl.y + oy
    );
    ctx.closePath();
  };

  // Soft contact shadow
  ctx.fillStyle = "rgba(10, 12, 22, 0.24)";
  traceLens(2, 4.0, 0.5);
  ctx.fill();

  if (pulse > 0.04) {
    ctx.strokeStyle = hexToRgba(hwSpec.prismLitHex, pulse * 0.48);
    ctx.lineWidth = 1.6;
    traceLens(0, 0, (1 - pulse) * 8);
    ctx.stroke();
  }

  // Smooth translucent optical lens body
  const lensGrad = ctx.createLinearGradient(spl.x - rx, spl.y - ry, spl.x + rx, spl.y + ry);
  lensGrad.addColorStop(0, hexToRgba(hwSpec.prismLitHex, 0.84));
  lensGrad.addColorStop(0.5, hexToRgba(hwSpec.prismHex, 0.88));
  lensGrad.addColorStop(1, hexToRgba(hwSpec.emitterFaceHex, 0.86));
  ctx.fillStyle = lensGrad;
  traceLens();
  ctx.fill();

  // Smooth internal caustic band
  ctx.save();
  traceLens();
  ctx.clip();
  ctx.strokeStyle = "rgba(255, 255, 255, 0.48)";
  ctx.lineWidth = 2.0;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(spl.x - rx * 0.7, spl.y - ry * 0.35);
  ctx.quadraticCurveTo(spl.x, spl.y - ry * 0.65, spl.x + rx * 0.62, spl.y - ry * 0.2);
  ctx.stroke();

  if (pulse > 0.04) {
    ctx.fillStyle = hexToRgba(hwSpec.prismLitHex, pulse * 0.42);
    traceLens();
    ctx.fill();
  }
  ctx.restore();

  // Turned metal rim
  ctx.strokeStyle =
    isSelected || isHovered ? "#F0D29C" : hexToRgba(hwSpec.collarHex, 0.85);
  ctx.lineWidth = isSelected ? 2.0 : 1.3;
  traceLens();
  ctx.stroke();
}

export function drawPremiumEmitter(
  ctx: CanvasRenderingContext2D,
  em: Emitter,
  beatClock: number,
  isSelected: boolean,
  isHovered: boolean,
  styleOverride?: InstrumentStyleSelection
): void {
  const style = styleOverride ?? instrumentStyleManager.getActiveSelection();
  const hw = HARDWARE_STYLE_SPECS[style.hardwareStyle];
  const pulse = em.pulse ?? 0;
  const r = 16.5 + pulse * 2.0;

  if (Math.hypot(em.vx, em.vy) > 10) {
    const ang = Math.atan2(em.vy, em.vx);
    ctx.strokeStyle = TOKENS.slate;
    ctx.lineWidth = 2.0;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(em.x + Math.cos(ang) * 20, em.y + Math.sin(ang) * 20);
    ctx.lineTo(em.x + Math.cos(ang) * 33, em.y + Math.sin(ang) * 33);
    ctx.stroke();
  }

  const wingHW = 25;
  const wingHH = 7.5;

  ctx.fillStyle = "rgba(10, 12, 22, 0.34)";
  ctx.beginPath();
  ctx.roundRect(em.x - wingHW + 1.5, em.y - wingHH + 3.8, wingHW * 2, wingHH * 2, wingHH);
  ctx.fill();

  const wingGrad = ctx.createLinearGradient(em.x, em.y - wingHH, em.x, em.y + wingHH);
  wingGrad.addColorStop(0, hexToCss(hw.railPrimaryHex));
  wingGrad.addColorStop(1, hexToCss(hw.emitterFaceHex));
  ctx.fillStyle = wingGrad;
  ctx.strokeStyle = isSelected || isHovered ? "#F0D29C" : hexToRgba(hw.collarHex, 0.55);
  ctx.lineWidth = 1.15;
  ctx.beginPath();
  ctx.roundRect(em.x - wingHW, em.y - wingHH, wingHW * 2, wingHH * 2, wingHH);
  ctx.fill();
  ctx.stroke();

  // Rounded end caps matching hardware style
  [-1, 1].forEach((dir) => {
    const capX = dir < 0 ? em.x - wingHW : em.x + wingHW - 6.5;
    const capGrad = ctx.createLinearGradient(capX, em.y - wingHH, capX, em.y + wingHH);
    capGrad.addColorStop(0, hexToCss(hw.collarHex));
    capGrad.addColorStop(1, hexToCss(hw.railTrimHex));
    ctx.fillStyle = capGrad;
    ctx.beginPath();
    ctx.roundRect(capX, em.y - wingHH, 6.5, wingHH * 2, 3.5);
    ctx.fill();
  });

  // Center bezel
  const bezelGrad = ctx.createLinearGradient(em.x - r, em.y - r, em.x + r, em.y + r);
  bezelGrad.addColorStop(0, hexToCss(hw.collarHex));
  bezelGrad.addColorStop(1, hexToCss(hw.railPrimaryHex));
  ctx.fillStyle = bezelGrad;
  ctx.strokeStyle = isSelected || isHovered ? "#EAE6EC" : hexToRgba(hw.collarHex, 0.72);
  ctx.lineWidth = isSelected ? 2.0 : 1.2;
  ctx.beginPath();
  ctx.arc(em.x, em.y, r * 0.82, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Inner dial face
  ctx.fillStyle = hexToCss(hw.emitterFaceHex);
  ctx.beginPath();
  ctx.arc(em.x, em.y, r * 0.62, 0, Math.PI * 2);
  ctx.fill();

  const interval = Math.max(0.25, em.beatInterval);
  const timeUntil = Math.max(0, em.nextEmitBeat - beatClock);
  const progress = 1 - Math.min(1, timeUntil / interval);
  ctx.strokeStyle = hw.accentCss;
  ctx.lineWidth = 2.2;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.arc(
    em.x,
    em.y,
    r * 0.52,
    -Math.PI / 2,
    -Math.PI / 2 + Math.PI * 2 * progress
  );
  ctx.stroke();

  if (pulse > 0.04) {
    ctx.strokeStyle = hexToRgba(hw.domeLitHex, pulse * 0.45);
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(em.x, em.y, r + (1 - pulse) * 8, 0, Math.PI * 2);
    ctx.stroke();
  }

  const coreGrad = ctx.createRadialGradient(em.x - 1.5, em.y - 1.5, 0.5, em.x, em.y, 4.8);
  coreGrad.addColorStop(0, "#F8F4F2");
  coreGrad.addColorStop(0.65, hexToCss(hw.domeLitHex));
  coreGrad.addColorStop(1, hexToCss(hw.domeHex));
  ctx.fillStyle = coreGrad;
  ctx.beginPath();
  ctx.arc(em.x, em.y, 4.6, 0, Math.PI * 2);
  ctx.fill();
}

export function drawPremiumMarble(
  ctx: CanvasRenderingContext2D,
  m: Marble,
  ix: number,
  iy: number,
  isFollowed: boolean,
  scale: number,
  _variant: MarbleVariant = "pearl",
  brightMode = false,
  styleOverride?: InstrumentStyleSelection
): void {
  const style = styleOverride ?? instrumentStyleManager.getActiveSelection();
  const ballStyle = style.ballStyle;
  const trailStyle = style.trailStyle;
  const r = m.radius;
  const nowSec = (typeof performance !== "undefined" ? performance.now() : 0) * 0.001;
  const isVocalMarble = (m.trackChannel ?? "").toLowerCase().includes("vocal");

  // Ball-matched comet palette (Vocal/Lyric hero overrides to vivid coral-red)
  const silkColors = isVocalMarble
    ? { outer: "255, 86, 56", inner: "255, 224, 186" }
    : ballStyle === "jade_marble"
      ? { outer: "16, 212, 138", inner: "212, 255, 240" }
      : ballStyle === "celestial_opal"
        ? { outer: "164, 92, 255", inner: "248, 232, 255" }
        : ballStyle === "kintsugi_pearl"
          ? { outer: "64, 128, 255", inner: "255, 224, 126" }
          : ballStyle === "obsidian_chrome"
            ? { outer: "120, 178, 255", inner: "242, 248, 255" }
            : { outer: "255, 162, 34", inner: "255, 246, 198" };

  // 1. Style-tailored Sculptural Motion Trail (all 7 TrailStyleIds)
  if (m.trail.length >= 2) {
    const pts = [...m.trail, { x: ix, y: iy }];
    const count = pts.length;
    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    const drawSparkle = (sx: number, sy: number, sr: number, css: string) => {
      ctx.fillStyle = css;
      ctx.beginPath();
      ctx.moveTo(sx, sy - sr * 1.45);
      ctx.quadraticCurveTo(sx, sy, sx + sr * 1.45, sy);
      ctx.quadraticCurveTo(sx, sy, sx, sy + sr * 1.45);
      ctx.quadraticCurveTo(sx, sy, sx - sr * 1.45, sy);
      ctx.quadraticCurveTo(sx, sy, sx, sy - sr * 1.45);
      ctx.fill();
    };

    if (trailStyle === "aurora_comet") {
      for (let i = 1; i < count; i++) {
        const p0 = pts[i - 1];
        const p1 = pts[i];
        const f = i / (count - 1);
        const hue = (195 + f * 175 - nowSec * 65) % 360;
        ctx.strokeStyle = `hsla(${hue.toFixed(0)}, 96%, ${brightMode ? 54 : 62}%, ${(Math.pow(f, 1.35) * 0.68).toFixed(3)})`;
        ctx.lineWidth = Math.max(1.2, r * 1.15 * Math.pow(f, 1.2));
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(p1.x, p1.y);
        ctx.stroke();

        ctx.strokeStyle = `hsla(${hue.toFixed(0)}, 100%, 88%, ${(Math.pow(f, 1.6) * 0.72).toFixed(3)})`;
        ctx.lineWidth = Math.max(0.7, r * 0.42 * Math.pow(f, 1.4));
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(p1.x, p1.y);
        ctx.stroke();

        if (i % 2 === 0 && f > 0.14) {
          const jitter = Math.sin(i * 3.1 + nowSec * 4.5) * r * 0.9 * (1.1 - f * 0.6);
          drawSparkle(
            p1.x + jitter,
            p1.y - jitter * 0.6,
            Math.max(1.3, r * 0.24 * f),
            `hsla(${hue.toFixed(0)}, 100%, 86%, ${(f * 0.85).toFixed(3)})`
          );
        }
      }
    } else if (trailStyle === "helix_ribbon") {
      // Central crystal spine
      for (let i = 1; i < count; i++) {
        const p0 = pts[i - 1];
        const p1 = pts[i];
        const f = i / (count - 1);
        ctx.strokeStyle = `rgba(255, 244, 206, ${(Math.pow(f, 1.4) * 0.56).toFixed(3)})`;
        ctx.lineWidth = Math.max(0.8, r * 0.28 * f);
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(p1.x, p1.y);
        ctx.stroke();
      }
      // Twin intertwining sinusoidal ribbons
      for (const side of [-1, 1]) {
        for (let i = 1; i < count; i++) {
          const p0 = pts[i - 1];
          const p1 = pts[i];
          const f0 = (i - 1) / (count - 1);
          const f1 = i / (count - 1);
          const dx = p1.x - p0.x;
          const dy = p1.y - p0.y;
          const l = Math.hypot(dx, dy) || 1;
          const nx = -dy / l;
          const ny = dx / l;
          const amp0 = (r * 0.45 + (1 - f0) * r * 0.52) * Math.sin(f0 * 14 - nowSec * 8);
          const amp1 = (r * 0.45 + (1 - f1) * r * 0.52) * Math.sin(f1 * 14 - nowSec * 8);
          ctx.strokeStyle =
            side < 0
              ? `rgba(42, 236, 192, ${(Math.pow(f1, 1.2) * 0.78).toFixed(3)})`
              : `rgba(252, 92, 184, ${(Math.pow(f1, 1.2) * 0.78).toFixed(3)})`;
          ctx.lineWidth = Math.max(1.0, r * 0.36 * f1);
          ctx.beginPath();
          ctx.moveTo(p0.x + nx * amp0 * side, p0.y + ny * amp0 * side);
          ctx.lineTo(p1.x + nx * amp1 * side, p1.y + ny * amp1 * side);
          ctx.stroke();
        }
      }
    } else if (trailStyle === "stardust_mist") {
      // Gossamer link + dense twinkling star constellation
      for (let i = 1; i < count; i++) {
        const p0 = pts[i - 1];
        const p1 = pts[i];
        const f = i / (count - 1);
        ctx.strokeStyle = `rgba(${silkColors.outer}, ${(Math.pow(f, 1.7) * 0.24).toFixed(3)})`;
        ctx.lineWidth = Math.max(0.8, r * 0.38 * f);
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(p1.x, p1.y);
        ctx.stroke();
      }
      for (let i = 0; i < count - 1; i++) {
        const pt = pts[i];
        const f = (i + 1) / count;
        const spread = r * 1.15 * (1.15 - f * 0.6);
        for (let k = 0; k < 2; k++) {
          const ang = i * 2.4 + k * 3.1 + nowSec * 1.6;
          const sx = pt.x + Math.cos(ang) * spread * (0.45 + 0.55 * k);
          const sy = pt.y + Math.sin(ang) * spread * (0.45 + 0.55 * k);
          const band = (i + k) % 3;
          const col =
            band === 0
              ? `rgba(255, 224, 108, ${(f * 0.88).toFixed(3)})`
              : band === 1
                ? `rgba(116, 224, 255, ${(f * 0.86).toFixed(3)})`
                : `rgba(222, 148, 255, ${(f * 0.86).toFixed(3)})`;
          drawSparkle(sx, sy, Math.max(1.4, r * 0.28 * f), col);
        }
      }
    } else if (trailStyle === "prism_wake") {
      // Triple oscillating chromatic harmonic filaments
      const lanes: Array<{ off: number; rgb: string }> = [
        { off: -0.52, rgb: "50, 216, 255" },
        { off: 0, rgb: "255, 240, 178" },
        { off: 0.52, rgb: "184, 104, 255" },
      ];
      for (const lane of lanes) {
        for (let i = 1; i < count; i++) {
          const p0 = pts[i - 1];
          const p1 = pts[i];
          const dx = p1.x - p0.x;
          const dy = p1.y - p0.y;
          const l = Math.hypot(dx, dy) || 1;
          const f = i / (count - 1);
          const vib = Math.sin(f * 16 - nowSec * 10) * r * 0.14;
          const offset = lane.off * r * f + (lane.off === 0 ? vib * 0.5 : Math.sign(lane.off) * vib);
          const nx = (-dy / l) * offset;
          const ny = (dx / l) * offset;
          ctx.strokeStyle = `rgba(${lane.rgb}, ${(Math.pow(f, 1.3) * 0.72).toFixed(3)})`;
          ctx.lineWidth = Math.max(0.95, r * 0.28 * f);
          ctx.beginPath();
          ctx.moveTo(p0.x + nx, p0.y + ny);
          ctx.lineTo(p1.x + nx, p1.y + ny);
          ctx.stroke();
        }
      }
    } else if (trailStyle === "gold_calligraphy") {
      for (let i = 1; i < count; i++) {
        const p0 = pts[i - 1];
        const p1 = pts[i];
        const f = i / (count - 1);
        const swell = 0.22 + Math.sin(f * Math.PI * 0.92) * 0.98;
        ctx.strokeStyle = `rgba(232, 148, 28, ${(Math.pow(f, 1.25) * 0.74).toFixed(3)})`;
        ctx.lineWidth = Math.max(1.1, r * swell);
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(p1.x, p1.y);
        ctx.stroke();

        ctx.strokeStyle = `rgba(255, 240, 178, ${(Math.pow(f, 1.5) * 0.78).toFixed(3)})`;
        ctx.lineWidth = Math.max(0.7, r * swell * 0.38);
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(p1.x, p1.y);
        ctx.stroke();

        if (i % 3 === 0 && f > 0.18) {
          const jitter = Math.cos(i * 2.9 + nowSec * 4) * r * 0.75;
          drawSparkle(p1.x + jitter, p1.y - jitter * 0.5, Math.max(1.2, r * 0.2 * f), `rgba(255, 218, 96, ${(f * 0.84).toFixed(3)})`);
        }
      }
    } else if (trailStyle === "none") {
      ctx.restore();
      return;
    } else if (trailStyle === "minimal_pure") {
      for (let i = 1; i < count; i++) {
        const p0 = pts[i - 1];
        const p1 = pts[i];
        const f = i / (count - 1);
        ctx.strokeStyle = brightMode
          ? `rgba(68, 86, 128, ${(Math.pow(f, 1.55) * 0.36).toFixed(3)})`
          : `rgba(220, 232, 250, ${(Math.pow(f, 1.55) * 0.38).toFixed(3)})`;
        ctx.lineWidth = Math.max(0.85, r * 0.28 * f);
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(p1.x, p1.y);
        ctx.stroke();
      }
    } else {
      // silk_ribbon: Dual-layer Luminous Comet Silk matched to orb + micro-sparkles
      for (let i = 1; i < count; i++) {
        const p0 = pts[i - 1];
        const p1 = pts[i];
        const f = i / (count - 1);
        ctx.strokeStyle = `rgba(${silkColors.outer}, ${(Math.pow(f, 1.35) * 0.64).toFixed(3)})`;
        ctx.lineWidth = Math.max(1.2, r * 1.05 * Math.pow(f, 1.2));
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(p1.x, p1.y);
        ctx.stroke();

        ctx.strokeStyle = `rgba(${silkColors.inner}, ${(Math.pow(f, 1.65) * 0.78).toFixed(3)})`;
        ctx.lineWidth = Math.max(0.75, r * 0.42 * Math.pow(f, 1.45));
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(p1.x, p1.y);
        ctx.stroke();

        if (i % 3 === 0 && f > 0.16) {
          const jitter = Math.sin(i * 3.4 + nowSec * 5) * r * 0.78 * (1.1 - f * 0.55);
          drawSparkle(
            p1.x + jitter,
            p1.y + jitter * 0.5,
            Math.max(1.2, r * 0.22 * f),
            `rgba(${silkColors.inner}, ${(f * 0.85).toFixed(3)})`
          );
        }
      }
    }

    // Theme-matched glowing particle dust drifting softly along the marble wake
    {
      const themeDust = getActiveThemeDustRgb(brightMode);
      const isMinimal = trailStyle === "minimal_pure";
      const isRich = trailStyle === "stardust_mist" || trailStyle === "aurora_comet" || trailStyle === "silk_ribbon";
      const step = isMinimal ? 3 : isRich ? 1 : 2;
      const motesPerPt = isMinimal ? 1 : isRich ? 2 : 1;
      ctx.globalCompositeOperation = brightMode ? "source-over" : "lighter";

      for (let i = 1; i < count; i += step) {
        const p0 = pts[i - 1];
        const p1 = pts[i];
        const f = i / (count - 1);
        if (f < 0.08) continue;
        const dx = p1.x - p0.x;
        const dy = p1.y - p0.y;
        const dl = Math.hypot(dx, dy) || 1;
        const nx = -dy / dl;
        const ny = dx / dl;
        const spread = r * (isMinimal ? 0.85 : 1.55) * (1.22 - f * 0.55);

        for (let k = 0; k < motesPerPt; k++) {
          const seed = i * 3.71 + k * 7.13 + m.id * 1.91;
          const drift = Math.sin(seed + nowSec * 2.8) * spread;
          const floatY = -Math.abs(Math.cos(seed * 0.7 + nowSec * 2.1)) * r * 0.55 * (1 - f * 0.5);
          const mx = p1.x + nx * drift;
          const my = p1.y + ny * drift + floatY;
          const twinkle = 0.52 + 0.48 * Math.sin(nowSec * 7.6 + seed * 2.3);
          const alpha = Math.pow(f, 1.15) * twinkle * (isMinimal ? 0.58 : brightMode ? 0.74 : 0.88);
          const moteR = Math.max(1.1, r * (0.14 + 0.18 * ((i + k) % 3) * 0.5) * (0.55 + f * 0.65));
          const dustRgb = (i + k) % 3 === 0 ? themeDust.secondary : themeDust.primary;

          // Soft luminous outer halo
          ctx.fillStyle = `rgba(${dustRgb}, ${(alpha * 0.28).toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(mx, my, moteR * 2.75, 0, Math.PI * 2);
          ctx.fill();

          // Warm mid glow
          ctx.fillStyle = `rgba(${dustRgb}, ${(alpha * 0.62).toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(mx, my, moteR * 1.35, 0, Math.PI * 2);
          ctx.fill();

          // Crisp incandescent core or star glint
          if ((i + k) % 4 === 0 && moteR > 1.45) {
            drawSparkle(mx, my, moteR * 1.2, `rgba(${themeDust.core}, ${(alpha * 0.94).toFixed(3)})`);
          } else {
            ctx.fillStyle = `rgba(${themeDust.core}, ${(alpha * 0.92).toFixed(3)})`;
            ctx.beginPath();
            ctx.arc(mx, my, Math.max(0.7, moteR * 0.52), 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
    }
    ctx.restore();
  }

  // 2. Crisp diffused contact shadow
  ctx.fillStyle = "rgba(10, 12, 22, 0.32)";
  ctx.beginPath();
  ctx.ellipse(ix + 2.2, iy + 4.4, r * 0.92, r * 0.74, 0, 0, Math.PI * 2);
  ctx.fill();

  const pulse = Math.max(0, Math.min(1, m.squash ?? 0));

  // 3. Subtle back-only luminous aura behind the glossy sphere (never blurs the sphere face!)
  {
    const auraColor = isVocalMarble
      ? "255, 86, 56"
      : ballStyle === "jade_marble"
        ? "28, 232, 156"
        : ballStyle === "celestial_opal"
          ? "182, 130, 255"
          : ballStyle === "kintsugi_pearl"
            ? "86, 136, 255"
            : ballStyle === "obsidian_chrome"
              ? "166, 204, 255"
              : "255, 186, 54";
    const auraR = r * (1.68 + pulse * 0.36);
    const auraAlpha = (brightMode ? 0.24 : 0.34) + pulse * 0.16;
    const aura = ctx.createRadialGradient(ix, iy, r * 0.72, ix, iy, auraR);
    aura.addColorStop(0, `rgba(${auraColor}, ${Math.min(0.6, auraAlpha).toFixed(3)})`);
    aura.addColorStop(0.55, `rgba(${auraColor}, ${(auraAlpha * 0.35).toFixed(3)})`);
    aura.addColorStop(1, `rgba(${auraColor}, 0)`);
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(ix, iy, auraR, 0, Math.PI * 2);
    ctx.fill();
  }

  if (isFollowed) {
    ctx.strokeStyle = "rgba(255, 216, 128, 0.64)";
    ctx.lineWidth = 1.6 / Math.max(0.75, Math.min(1.6, scale));
    ctx.beginPath();
    ctx.arc(ix, iy, r + 5.2, 0, Math.PI * 2);
    ctx.stroke();
  }

  // 4. Mirror-Gloss 3D Sphere Appearance (matching photographic lacquer bar finish)
  ctx.save();
  ctx.translate(ix, iy);

  if (isVocalMarble) {
    // Vivid coral-red / fiery-orange glossy glass marble for Vocal / Lyric hero lane
    const vocalGrad = ctx.createRadialGradient(-r * 0.34, -r * 0.36, r * 0.06, 0, 0, r * 1.04);
    vocalGrad.addColorStop(0, "#FFE2D4");
    vocalGrad.addColorStop(0.32, "#FF5638");
    vocalGrad.addColorStop(0.76, "#D82E1A");
    vocalGrad.addColorStop(1, "#82140C");
    ctx.fillStyle = vocalGrad;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();

    const caustic = ctx.createRadialGradient(r * 0.28, r * 0.34, r * 0.04, r * 0.24, r * 0.3, r * 0.56);
    caustic.addColorStop(0, "rgba(255, 200, 148, 0.85)");
    caustic.addColorStop(0.55, "rgba(255, 110, 68, 0.36)");
    caustic.addColorStop(1, "rgba(255, 72, 36, 0)");
    ctx.fillStyle = caustic;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.96, 0, Math.PI * 2);
    ctx.fill();
  } else if (ballStyle === "murano_orb") {
    // Rich solar-amber mirror-gloss glass marble with deep 3D spherical shading
    const sphereGrad = ctx.createRadialGradient(-r * 0.34, -r * 0.36, r * 0.08, 0, 0, r * 1.04);
    sphereGrad.addColorStop(0, "#FFF6CC");
    sphereGrad.addColorStop(0.28, "#FFBE28");
    sphereGrad.addColorStop(0.68, "#E06804");
    sphereGrad.addColorStop(1, "#5E1800");
    ctx.fillStyle = sphereGrad;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();

    // Lower-right internal caustic glass belly refraction glow
    const caustic = ctx.createRadialGradient(r * 0.28, r * 0.34, r * 0.04, r * 0.24, r * 0.3, r * 0.56);
    caustic.addColorStop(0, "rgba(255, 236, 122, 0.88)");
    caustic.addColorStop(0.55, "rgba(255, 180, 38, 0.38)");
    caustic.addColorStop(1, "rgba(255, 140, 12, 0)");
    ctx.fillStyle = caustic;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.96, 0, Math.PI * 2);
    ctx.fill();
  } else if (ballStyle === "kintsugi_pearl") {
    const stoneGrad = ctx.createRadialGradient(-r * 0.34, -r * 0.36, r * 0.08, 0, 0, r * 1.04);
    stoneGrad.addColorStop(0, "#8AB2FF");
    stoneGrad.addColorStop(0.38, "#28469E");
    stoneGrad.addColorStop(0.78, "#14245C");
    stoneGrad.addColorStop(1, "#09102C");
    ctx.fillStyle = stoneGrad;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.clip();
    ctx.strokeStyle = "#FFE278";
    ctx.lineWidth = 1.65;
    ctx.beginPath();
    ctx.moveTo(-r * 0.78, -r * 0.32);
    ctx.quadraticCurveTo(-r * 0.1, r * 0.08, r * 0.72, r * 0.42);
    ctx.moveTo(-r * 0.12, r * 0.08);
    ctx.quadraticCurveTo(r * 0.22, -r * 0.35, r * 0.48, -r * 0.78);
    ctx.stroke();
    ctx.restore();
  } else if (ballStyle === "brushed_gold") {
    const goldGrad = ctx.createRadialGradient(-r * 0.34, -r * 0.36, r * 0.06, 0, 0, r * 1.04);
    goldGrad.addColorStop(0, "#FFFCE2");
    goldGrad.addColorStop(0.32, "#FFD84C");
    goldGrad.addColorStop(0.72, "#C8760A");
    goldGrad.addColorStop(1, "#542800");
    ctx.fillStyle = goldGrad;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
  } else if (ballStyle === "jade_marble") {
    const jadeGrad = ctx.createRadialGradient(-r * 0.34, -r * 0.36, r * 0.08, 0, 0, r * 1.04);
    jadeGrad.addColorStop(0, "#DCFFF2");
    jadeGrad.addColorStop(0.3, "#1CF09E");
    jadeGrad.addColorStop(0.7, "#048A54");
    jadeGrad.addColorStop(1, "#023822");
    ctx.fillStyle = jadeGrad;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();

    const caustic = ctx.createRadialGradient(r * 0.28, r * 0.34, r * 0.04, r * 0.24, r * 0.3, r * 0.56);
    caustic.addColorStop(0, "rgba(132, 255, 212, 0.84)");
    caustic.addColorStop(0.55, "rgba(32, 224, 152, 0.34)");
    caustic.addColorStop(1, "rgba(4, 138, 84, 0)");
    ctx.fillStyle = caustic;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.96, 0, Math.PI * 2);
    ctx.fill();
  } else if (ballStyle === "celestial_opal") {
    const opalGrad = ctx.createRadialGradient(-r * 0.34, -r * 0.36, r * 0.08, 0, 0, r * 1.04);
    opalGrad.addColorStop(0, "#FFFFFF");
    opalGrad.addColorStop(0.3, "#C49EFF");
    opalGrad.addColorStop(0.7, "#6E3CE0");
    opalGrad.addColorStop(1, "#260E5E");
    ctx.fillStyle = opalGrad;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();

    const caustic = ctx.createRadialGradient(r * 0.26, r * 0.34, r * 0.04, r * 0.22, r * 0.28, r * 0.54);
    caustic.addColorStop(0, "rgba(246, 220, 255, 0.84)");
    caustic.addColorStop(0.6, "rgba(182, 132, 255, 0.32)");
    caustic.addColorStop(1, "rgba(110, 60, 224, 0)");
    ctx.fillStyle = caustic;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.96, 0, Math.PI * 2);
    ctx.fill();

    // Tilted luminous golden floating halo
    ctx.strokeStyle = "rgba(255, 222, 134, 0.92)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.42, r * 0.46, -0.35, 0, Math.PI * 2);
    ctx.stroke();
  } else {
    // obsidian_chrome -> Mirror-polished liquid cobalt-silver orb with golden core
    const sphereGrad = ctx.createRadialGradient(-r * 0.34, -r * 0.36, r * 0.06, 0, 0, r * 1.04);
    sphereGrad.addColorStop(0, "#FFFFFF");
    sphereGrad.addColorStop(0.34, "#B8D2FA");
    sphereGrad.addColorStop(0.74, "#4A669C");
    sphereGrad.addColorStop(1, "#16223C");
    ctx.fillStyle = sphereGrad;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.clip();

    ctx.strokeStyle = "rgba(255, 214, 114, 0.78)";
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.moveTo(-r, 0);
    ctx.lineTo(r, 0);
    ctx.stroke();

    const coreR = r * 0.48;
    const coreGrad = ctx.createRadialGradient(-coreR * 0.18, -coreR * 0.18, 0.4, 0, 0, coreR);
    coreGrad.addColorStop(0, "#FFFBE4");
    coreGrad.addColorStop(0.55, "#FFC84A");
    coreGrad.addColorStop(1, "#C6720C");
    ctx.fillStyle = coreGrad;
    ctx.beginPath();
    ctx.arc(0, 0, coreR, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Razor-crisp curved studio softbox window reflection (primary + pinpoint)
  ctx.fillStyle = "rgba(255, 255, 255, 0.96)";
  ctx.beginPath();
  ctx.ellipse(-r * 0.34, -r * 0.36, r * 0.3, r * 0.16, -0.68, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "rgba(255, 255, 255, 0.72)";
  ctx.beginPath();
  ctx.ellipse(-r * 0.14, -r * 0.56, r * 0.11, r * 0.06, -0.4, 0, Math.PI * 2);
  ctx.fill();

  // Secondary lower-right studio bounce catchlight
  ctx.fillStyle = "rgba(255, 252, 240, 0.55)";
  ctx.beginPath();
  ctx.ellipse(r * 0.38, r * 0.38, r * 0.14, r * 0.07, -0.7, 0, Math.PI * 2);
  ctx.fill();

  // Crisp Fresnel glass rim edge
  ctx.strokeStyle = "rgba(255, 252, 238, 0.72)";
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.arc(0, 0, r - 0.4, 0, Math.PI * 2);
  ctx.stroke();

  ctx.restore();
}
