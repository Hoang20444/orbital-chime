import { TOKENS } from "../theme/tokens.ts";
import {
  BAR_STYLE_SPECS,
  HARDWARE_STYLE_SPECS,
  getStyledBarTone,
  instrumentStyleManager,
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

/**
 * Traces the gently arched, smoothly sculpted percussion instrument silhouette.
 */
export function traceOrganicBarPath(
  ctx: CanvasRenderingContext2D,
  halfLen: number,
  halfThick: number,
  bendY: number,
  pad = 0,
  archRatio = 0.115
): void {
  const hl = Math.max(12, halfLen + pad);
  const ht = Math.max(4.4, halfThick * 1.12 + pad);
  const arch = Math.min(13.0, Math.max(2.6, hl * archRatio * 1.12));
  const endR = Math.min(hl * 0.24, ht * 1.15);
  const shoulderX = Math.max(6, hl - endR);
  const ctrlX = shoulderX * 0.5;

  // Smile-bow curve (ends lifted upward in 2D y-down coords, center cradles gently downward)
  const endCenterY = -arch * 0.72;
  const midCenterY = arch * 0.28 + bendY * 0.55;
  const endTopY = endCenterY - ht * 0.92;
  const midTopY = midCenterY - ht * 1.04;
  const endBotY = endCenterY + ht * 0.92;
  const midBotY = midCenterY + ht * 1.1;

  ctx.beginPath();
  ctx.moveTo(-shoulderX, endTopY);
  ctx.bezierCurveTo(-ctrlX, midTopY, ctrlX, midTopY, shoulderX, endTopY);
  ctx.quadraticCurveTo(hl + 1.4, endCenterY, shoulderX, endBotY);
  ctx.bezierCurveTo(ctrlX, midBotY, -ctrlX, midBotY, -shoulderX, endBotY);
  ctx.quadraticCurveTo(-(hl + 1.4), endCenterY, -shoulderX, endTopY);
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
  styleOverride?: InstrumentStyleSelection
): void {
  const style = styleOverride ?? instrumentStyleManager.getActiveSelection();
  const barStyle = style.barStyle;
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

  // Normalize visual orientation so smile curve always faces upward and charms hang downward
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

  // Strictly unlit at idle; illuminates smoothly ONLY on this bar's collision
  const rawGlow = bar.silent ? 0 : Math.max(0, bar.glow ?? 0);
  const hitGlow = rawGlow > 0.01 ? Math.pow(rawGlow, 0.72) : 0;

  const cosA = Math.cos(angle);
  const sinA = Math.sin(angle);
  const elev = isSelected ? 1.2 : 0;
  const shX = (3.0 + elev) * cosA + (6.0 + elev) * sinA;
  const shY = -(3.0 + elev) * sinA + (6.0 + elev) * cosA;
  const bevX = 2.2 * sinA;
  const bevY = 2.2 * cosA;

  ctx.save();
  ctx.translate(midX, midY);
  ctx.rotate(angle);

  // Layer 1: Soft directional cast shadow
  ctx.save();
  ctx.translate(shX, shY);
  ctx.fillStyle = "rgba(14, 18, 28, 0.22)";
  traceOrganicBarPath(ctx, halfLen, halfThick, bendY * 0.85, 1.4, spec.archRatio);
  ctx.fill();
  ctx.restore();

  // Layer 2: Smooth sculpted lower thickness depth
  ctx.save();
  ctx.translate(bevX, bevY);
  ctx.fillStyle = edgeStop;
  traceOrganicBarPath(ctx, halfLen, halfThick, bendY, 0, spec.archRatio);
  ctx.fill();
  ctx.restore();

  // Layer 3: Main smooth material body
  const bodyGrad = ctx.createLinearGradient(0, -halfThick * 1.9, 0, halfThick * 1.9);
  bodyGrad.addColorStop(0, topStop);
  bodyGrad.addColorStop(0.52, midStop);
  bodyGrad.addColorStop(1, botStop);
  ctx.fillStyle = bodyGrad;
  traceOrganicBarPath(ctx, halfLen, halfThick, bendY, 0, spec.archRatio);
  ctx.fill();

  // Layer 4: Style-authentic organic surface craft (zero harsh polygons) & localized collision glow
  ctx.save();
  ctx.clip();

  if (!bar.silent) {
    if (barStyle === "artisan_marimba") {
      // Smooth longitudinal cathedral wood-grain curves
      ctx.strokeStyle = "rgba(42, 22, 10, 0.22)";
      ctx.lineWidth = 1.05;
      for (let g = -2; g <= 2; g++) {
        const oy = g * (halfThick * 0.42);
        ctx.beginPath();
        ctx.moveTo(-halfLen, oy - 2);
        ctx.bezierCurveTo(
          -halfLen * 0.35,
          oy + (g % 2 === 0 ? 2.4 : -2.2) + bendY * 0.4,
          halfLen * 0.35,
          oy + (g % 2 === 0 ? -1.8 : 2.1) + bendY * 0.4,
          halfLen,
          oy - 1.5
        );
        ctx.stroke();
      }
      // Warm hand-rubbed satin oil highlight
      ctx.strokeStyle = "rgba(255, 238, 206, 0.22)";
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(-halfLen * 0.82, -halfThick * 0.6);
      ctx.quadraticCurveTo(0, halfThick * 0.1 + bendY * 0.45, halfLen * 0.82, -halfThick * 0.6);
      ctx.stroke();
    } else if (barStyle === "sculpted_brass") {
      // Fine anisotropic brushed hairline sheen
      const sheen = ctx.createLinearGradient(-halfLen, 0, halfLen, 0);
      sheen.addColorStop(0, "rgba(255, 255, 255, 0.04)");
      sheen.addColorStop(0.28, "rgba(255, 248, 232, 0.28)");
      sheen.addColorStop(0.5, "rgba(24, 18, 12, 0.12)");
      sheen.addColorStop(0.74, "rgba(255, 248, 232, 0.24)");
      sheen.addColorStop(1, "rgba(255, 255, 255, 0.05)");
      ctx.fillStyle = sheen;
      ctx.fillRect(-halfLen - 2, -halfThick * 2.5, (halfLen + 2) * 2, halfThick * 5);

      ctx.strokeStyle = "rgba(255, 252, 242, 0.34)";
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.moveTo(-halfLen * 0.88, -halfThick * 0.62);
      ctx.quadraticCurveTo(0, halfThick * 0.12 + bendY * 0.45, halfLen * 0.88, -halfThick * 0.62);
      ctx.stroke();
    } else if (barStyle === "kintsugi_stone") {
      // Delicate golden kintsugi repair veins winding across matte river stone
      ctx.strokeStyle = hitGlow > 0.04 ? "rgba(255, 230, 152, 0.92)" : "rgba(232, 192, 108, 0.68)";
      ctx.lineWidth = hitGlow > 0.04 ? 1.65 : 1.15;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(-halfLen * 0.52, -halfThick * 1.4);
      ctx.bezierCurveTo(
        -halfLen * 0.32,
        -halfThick * 0.1,
        -halfLen * 0.24,
        halfThick * 0.7,
        -halfLen * 0.04,
        halfThick * 1.4
      );
      ctx.moveTo(halfLen * 0.14, -halfThick * 1.4);
      ctx.bezierCurveTo(
        halfLen * 0.26,
        halfThick * 0.1,
        halfLen * 0.36,
        -halfThick * 0.2,
        halfLen * 0.56,
        halfThick * 1.4
      );
      ctx.stroke();
    } else if (barStyle === "celadon_porcelain") {
      // Soft kiln glaze softbox reflection & hairline mineral craquelure
      ctx.strokeStyle = "rgba(255, 255, 255, 0.46)";
      ctx.lineWidth = 2.0;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(-halfLen * 0.78, -halfThick * 0.65);
      ctx.quadraticCurveTo(0, halfThick * 0.18 + bendY * 0.45, halfLen * 0.78, -halfThick * 0.65);
      ctx.stroke();

      ctx.strokeStyle = "rgba(255, 250, 238, 0.16)";
      ctx.lineWidth = 0.75;
      ctx.beginPath();
      ctx.moveTo(-halfLen * 0.2, -halfThick);
      ctx.lineTo(-halfLen * 0.08, halfThick * 0.1);
      ctx.lineTo(halfLen * 0.18, halfThick * 0.8);
      ctx.stroke();
    } else {
      // Murano blown glass & Frosted Opal Silk: silky continuous specular band (no sharp triangles)
      const silkBand = ctx.createLinearGradient(0, -halfThick * 1.4, 0, halfThick * 1.2);
      silkBand.addColorStop(0, "rgba(255, 255, 255, 0.38)");
      silkBand.addColorStop(0.32, "rgba(255, 255, 255, 0.06)");
      silkBand.addColorStop(0.78, "rgba(255, 255, 255, 0.0)");
      silkBand.addColorStop(1, "rgba(255, 255, 255, 0.16)");
      ctx.fillStyle = silkBand;
      ctx.fillRect(-halfLen - 2, -halfThick * 2.5, (halfLen + 2) * 2, halfThick * 5);

      ctx.strokeStyle =
        barStyle === "aurora_ribbon"
          ? "rgba(255, 250, 255, 0.56)"
          : "rgba(255, 255, 255, 0.5)";
      ctx.lineWidth = 1.75;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(-halfLen * 0.82, -halfThick * 0.72);
      ctx.quadraticCurveTo(0, halfThick * 0.22 + bendY * 0.5, halfLen * 0.82, -halfThick * 0.72);
      ctx.stroke();
    }
  }

  // Localized internal illumination strictly on collision
  if (hitGlow > 0.02 && !bar.silent) {
    ctx.save();
    ctx.globalAlpha = Math.min(0.68, hitGlow * 0.68);
    ctx.fillStyle = tone.css;
    traceOrganicBarPath(ctx, halfLen, halfThick, bendY, 0, spec.archRatio);
    ctx.fill();

    const coreGrad = ctx.createRadialGradient(0, bendY * 0.2, 1, 0, bendY * 0.2, halfLen * 0.85);
    if (style.impactStyle === "water_caustic") {
      coreGrad.addColorStop(0, `rgba(242, 252, 255, ${(hitGlow * 0.85).toFixed(3)})`);
      coreGrad.addColorStop(0.45, `rgba(${tone.rgb}, ${(hitGlow * 0.5).toFixed(3)})`);
    } else if (style.impactStyle === "kintsugi_bloom") {
      coreGrad.addColorStop(0, `rgba(255, 240, 186, ${(hitGlow * 0.92).toFixed(3)})`);
      coreGrad.addColorStop(0.45, `rgba(255, 182, 78, ${(hitGlow * 0.52).toFixed(3)})`);
    } else if (style.impactStyle === "zen_whisper") {
      coreGrad.addColorStop(0, `rgba(250, 252, 255, ${(hitGlow * 0.68).toFixed(3)})`);
      coreGrad.addColorStop(0.45, `rgba(${tone.rgb}, ${(hitGlow * 0.34).toFixed(3)})`);
    } else {
      coreGrad.addColorStop(0, `rgba(255, 246, 210, ${(hitGlow * 0.88).toFixed(3)})`);
      coreGrad.addColorStop(0.45, `rgba(255, 214, 136, ${(hitGlow * 0.44).toFixed(3)})`);
    }
    coreGrad.addColorStop(1, `rgba(${tone.rgb}, 0)`);
    ctx.globalAlpha = 1;
    ctx.fillStyle = coreGrad;
    ctx.fillRect(-halfLen - 2, -halfThick * 2.5, (halfLen + 2) * 2, halfThick * 5);
    ctx.restore();
  }
  ctx.restore();

  // Outer refined smooth rim
  ctx.save();
  if (hitGlow > 0.04 && !bar.silent) {
    ctx.shadowColor = style.impactStyle === "water_caustic" ? tone.css : "#FFE3A3";
    ctx.shadowBlur = 13 * hitGlow;
  }
  ctx.strokeStyle = isSelected
    ? "#F0D29C"
    : hitGlow > 0.06
      ? style.impactStyle === "water_caustic"
        ? tone.topCss
        : "#FFE6B0"
      : barStyle === "artisan_marimba"
        ? "rgba(255, 232, 198, 0.28)"
        : "rgba(255, 255, 255, 0.42)";
  ctx.lineWidth = isSelected ? 2.0 : 1.15;
  traceOrganicBarPath(ctx, halfLen, halfThick, bendY, 0, spec.archRatio);
  ctx.stroke();
  ctx.restore();

  // End fittings tailored cleanly to each bar craft style (ZERO protruding spikes)
  const arch = Math.min(13.0, Math.max(2.6, halfLen * spec.archRatio * 1.12));
  const collarX = Math.max(10, halfLen - 5.2);
  const archEndY = -arch * 0.72;
  const endTilt = Math.atan2(2 * arch, Math.max(14, halfLen)) * 0.62;

  if (barStyle === "artisan_marimba") {
    // Concert marimba flush brass acoustic node pins at nodal points (22% from ends)
    const nodeX = halfLen * 0.56;
    const nodeY = arch * 0.08 + bendY * 0.25;
    [-nodeX, nodeX].forEach((nx) => {
      ctx.fillStyle = collarCss;
      ctx.strokeStyle = "rgba(42, 24, 10, 0.55)";
      ctx.lineWidth = 0.85;
      ctx.beginPath();
      ctx.arc(nx, nodeY, 3.0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    });
  } else if (!spec.hasEndFerrule) {
    // Frosted Opal Silk: small smooth pearl tip beads + optional blown-glass dewdrop
    [-collarX, collarX].forEach((px) => {
      ctx.fillStyle = "#F4F6FC";
      ctx.strokeStyle = "rgba(180, 196, 224, 0.65)";
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.arc(px, archEndY, 3.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      if (spec.hasDewdropCharm && !bar.silent) {
        drawSmoothDewdrop2D(ctx, px, archEndY + halfThick * 1.15 + 3.2, collarCss, tone.topCss);
      }
    });
  } else {
    // Turned rounded ferrule collar + flush smooth cabochon dome + smooth dewdrop (only if spec allows)
    [-collarX, collarX].forEach((px, idx) => {
      const dir = idx === 0 ? -1 : 1;
      ctx.save();
      ctx.translate(px, archEndY);
      ctx.rotate(dir * -endTilt);
      const ferH = halfThick * 1.12 + 0.8;
      ctx.fillStyle = collarCss;
      ctx.strokeStyle = "rgba(38, 26, 12, 0.5)";
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.roundRect(-3.4, -ferH, 6.8, ferH * 2, 3.2);
      ctx.fill();
      ctx.stroke();

      // Smooth flush cabochon jewel (rounded dome, no diamond spike)
      ctx.fillStyle = bar.locked ? TOKENS.paper : tone.topCss;
      ctx.strokeStyle = "rgba(255,255,255,0.6)";
      ctx.lineWidth = 0.75;
      ctx.beginPath();
      ctx.arc(dir * 3.4, 0, 2.7, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      if (spec.hasDewdropCharm && !bar.silent) {
        drawSmoothDewdrop2D(ctx, px, archEndY + halfThick * 1.15 + 3.2, collarCss, tone.topCss);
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
  // Fine jump-ring
  ctx.strokeStyle = ringCss;
  ctx.lineWidth = 1.15;
  ctx.beginPath();
  ctx.arc(x, topY, 2.0, 0, Math.PI * 2);
  ctx.stroke();

  // Smooth blown-glass teardrop silhouette (no sharp diamond corners)
  const dropTop = topY + 1.8;
  const dropBot = dropTop + 12.6;
  ctx.fillStyle = glassCss;
  ctx.strokeStyle = "rgba(255, 255, 255, 0.52)";
  ctx.lineWidth = 0.75;
  ctx.beginPath();
  ctx.moveTo(x, dropTop);
  ctx.bezierCurveTo(x + 4.0, dropTop + 4.8, x + 4.2, dropBot - 0.8, x, dropBot);
  ctx.bezierCurveTo(x - 4.2, dropBot - 0.8, x - 4.0, dropTop + 4.8, x, dropTop);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Soft curved specular glint
  ctx.fillStyle = "rgba(255, 255, 255, 0.45)";
  ctx.beginPath();
  ctx.ellipse(x - 1.1, dropTop + 7.2, 1.0, 2.2, -0.22, 0, Math.PI * 2);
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

  // 1. Style-tailored Motion Trail
  if (m.trail.length >= 2) {
    ctx.save();
    ctx.lineCap = "round";
    if (trailStyle === "stardust_mist") {
      // Soft glowing dew droplets along the flight arc
      for (let i = 0; i < m.trail.length; i++) {
        const pt = m.trail[i];
        const frac = (i + 1) / m.trail.length;
        const rDot = Math.max(1.0, m.radius * 0.28 * frac);
        ctx.fillStyle = brightMode
          ? `rgba(60, 74, 110, ${(frac * 0.42).toFixed(3)})`
          : `rgba(255, 236, 198, ${(frac * 0.55).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, rDot, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (trailStyle === "prism_wake") {
      // Twin parallel whisper-thin harmonic filaments
      for (const side of [-1, 1]) {
        const offset = side * (m.radius * 0.36);
        for (let i = 1; i < m.trail.length; i++) {
          const p0 = m.trail[i - 1];
          const p1 = m.trail[i];
          const dx = p1.x - p0.x;
          const dy = p1.y - p0.y;
          const l = Math.hypot(dx, dy) || 1;
          const nx = (-dy / l) * offset;
          const ny = (dx / l) * offset;
          const frac = i / m.trail.length;
          ctx.strokeStyle =
            side < 0
              ? `rgba(168, 224, 250, ${(frac * 0.36).toFixed(3)})`
              : `rgba(216, 184, 250, ${(frac * 0.36).toFixed(3)})`;
          ctx.lineWidth = Math.max(0.85, m.radius * 0.22 * frac);
          ctx.beginPath();
          ctx.moveTo(p0.x + nx, p0.y + ny);
          ctx.lineTo(p1.x + nx, p1.y + ny);
          ctx.stroke();
        }
      }
    } else {
      const widthScale =
        trailStyle === "minimal_pure"
          ? 0.22
          : trailStyle === "gold_calligraphy"
            ? 0.72
            : 0.58;
      for (let i = 1; i < m.trail.length; i++) {
        const p0 = m.trail[i - 1];
        const p1 = m.trail[i];
        const frac = i / m.trail.length;
        if (trailStyle === "gold_calligraphy") {
          ctx.strokeStyle = `rgba(242, 201, 125, ${(frac * 0.42).toFixed(3)})`;
        } else if (trailStyle === "minimal_pure") {
          ctx.strokeStyle = brightMode
            ? `rgba(42, 50, 74, ${(frac * 0.16).toFixed(3)})`
            : `rgba(212, 222, 238, ${(frac * 0.18).toFixed(3)})`;
        } else {
          ctx.strokeStyle = brightMode
            ? `rgba(42, 50, 74, ${(frac * 0.24).toFixed(3)})`
            : `rgba(184, 204, 250, ${(frac * 0.28).toFixed(3)})`;
        }
        ctx.lineWidth = Math.max(0.9, m.radius * widthScale * frac);
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(p1.x, p1.y);
        ctx.stroke();
      }
      const last = m.trail[m.trail.length - 1];
      ctx.strokeStyle =
        trailStyle === "gold_calligraphy"
          ? "rgba(255, 224, 152, 0.46)"
          : trailStyle === "minimal_pure"
            ? "rgba(212, 222, 238, 0.2)"
            : brightMode
              ? "rgba(42, 50, 74, 0.28)"
              : "rgba(216, 230, 255, 0.3)";
      ctx.lineWidth = Math.max(1.0, m.radius * widthScale);
      ctx.beginPath();
      ctx.moveTo(last.x, last.y);
      ctx.lineTo(ix, iy);
      ctx.stroke();
    }
    ctx.restore();
  }

  // 2. Soft diffused contact shadow
  ctx.fillStyle = "rgba(10, 12, 22, 0.34)";
  ctx.beginPath();
  ctx.ellipse(ix + 2.0, iy + 4.2, m.radius * 0.94, m.radius * 0.78, 0, 0, Math.PI * 2);
  ctx.fill();

  const pulse = Math.max(0, Math.min(1, m.squash ?? 0));
  const r = m.radius;

  // 3. Calm collision aura
  if (pulse > 0.02) {
    const auraR = r * (1.5 + pulse * 0.45);
    const aura = ctx.createRadialGradient(ix, iy, r * 0.4, ix, iy, auraR);
    aura.addColorStop(0, `rgba(255, 236, 198, ${(pulse * 0.3).toFixed(3)})`);
    aura.addColorStop(0.55, `rgba(197, 167, 124, ${(pulse * 0.14).toFixed(3)})`);
    aura.addColorStop(1, "rgba(137, 129, 159, 0)");
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(ix, iy, auraR, 0, Math.PI * 2);
    ctx.fill();
  }

  if (isFollowed) {
    ctx.strokeStyle = "rgba(197, 167, 124, 0.56)";
    ctx.lineWidth = 1.6 / Math.max(0.75, Math.min(1.6, scale));
    ctx.beginPath();
    ctx.arc(ix, iy, r + 5.2, 0, Math.PI * 2);
    ctx.stroke();
  }

  // 4. Selectable Craft Ball Appearance
  ctx.save();
  ctx.translate(ix, iy);

  if (ballStyle === "murano_orb") {
    // Crystal-clear blown glass orb cradling an inner warm amber pearl
    const glassGrad = ctx.createRadialGradient(-r * 0.32, -r * 0.34, r * 0.08, 0, 0, r);
    glassGrad.addColorStop(0, "rgba(232, 246, 255, 0.92)");
    glassGrad.addColorStop(0.5, "rgba(148, 196, 248, 0.56)");
    glassGrad.addColorStop(1, "rgba(72, 110, 178, 0.72)");
    ctx.fillStyle = glassGrad;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();

    const innerGrad = ctx.createRadialGradient(-r * 0.12, -r * 0.12, 0.5, 0, 0, r * 0.48);
    innerGrad.addColorStop(0, "#FFF6DE");
    innerGrad.addColorStop(0.55, "#F6C86E");
    innerGrad.addColorStop(1, "#BA7424");
    ctx.fillStyle = innerGrad;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.46, 0, Math.PI * 2);
    ctx.fill();
  } else if (ballStyle === "kintsugi_pearl") {
    const stoneGrad = ctx.createRadialGradient(-r * 0.34, -r * 0.34, r * 0.08, 0, 0, r);
    stoneGrad.addColorStop(0, "#555E70");
    stoneGrad.addColorStop(0.45, "#2D3340");
    stoneGrad.addColorStop(1, "#161922");
    ctx.fillStyle = stoneGrad;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.clip();
    ctx.strokeStyle = "#EAC370";
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.moveTo(-r * 0.78, -r * 0.32);
    ctx.quadraticCurveTo(-r * 0.1, r * 0.08, r * 0.72, r * 0.42);
    ctx.moveTo(-r * 0.12, r * 0.08);
    ctx.quadraticCurveTo(r * 0.22, -r * 0.35, r * 0.48, -r * 0.78);
    ctx.stroke();
    ctx.restore();
  } else if (ballStyle === "brushed_gold") {
    const goldGrad = ctx.createRadialGradient(-r * 0.34, -r * 0.36, r * 0.08, 0, 0, r);
    goldGrad.addColorStop(0, "#FFF4CE");
    goldGrad.addColorStop(0.36, "#E6BE6C");
    goldGrad.addColorStop(0.78, "#AD8136");
    goldGrad.addColorStop(1, "#664818");
    ctx.fillStyle = goldGrad;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
  } else if (ballStyle === "jade_marble") {
    const jadeGrad = ctx.createRadialGradient(-r * 0.32, -r * 0.34, r * 0.08, 0, 0, r);
    jadeGrad.addColorStop(0, "#B8F4DA");
    jadeGrad.addColorStop(0.38, "#4BB88E");
    jadeGrad.addColorStop(0.8, "#1F6E52");
    jadeGrad.addColorStop(1, "#103D2E");
    ctx.fillStyle = jadeGrad;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
  } else if (ballStyle === "celestial_opal") {
    const opalGrad = ctx.createRadialGradient(-r * 0.34, -r * 0.36, r * 0.08, 0, 0, r);
    opalGrad.addColorStop(0, "#FFFFFF");
    opalGrad.addColorStop(0.4, "#DCE8FC");
    opalGrad.addColorStop(0.75, "#CDBAEF");
    opalGrad.addColorStop(1, "#7B8AB2");
    ctx.fillStyle = opalGrad;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();

    // Tilted golden floating halo
    ctx.strokeStyle = "rgba(236, 200, 128, 0.86)";
    ctx.lineWidth = 1.35;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.42, r * 0.46, -0.35, 0, Math.PI * 2);
    ctx.stroke();
  } else {
    // Default obsidian_chrome with machined equatorial seam & warm bronze core
    const sphereGrad = ctx.createRadialGradient(-r * 0.34, -r * 0.36, r * 0.08, 0, 0, r);
    if (brightMode) {
      sphereGrad.addColorStop(0, "#B8C2D2");
      sphereGrad.addColorStop(0.42, "#7C879A");
      sphereGrad.addColorStop(0.82, "#4B5466");
      sphereGrad.addColorStop(1, "#2D3444");
    } else {
      sphereGrad.addColorStop(0, "#F0F4FA");
      sphereGrad.addColorStop(0.36, "#C4CCD8");
      sphereGrad.addColorStop(0.78, "#7D8798");
      sphereGrad.addColorStop(1, "#454D5E");
    }
    ctx.fillStyle = sphereGrad;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.clip();

    ctx.strokeStyle = "rgba(42, 48, 62, 0.55)";
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(-r, 0);
    ctx.lineTo(r, 0);
    ctx.stroke();

    const coreR = r * 0.44;
    ctx.fillStyle = "#C89D6C";
    ctx.beginPath();
    ctx.arc(0, 0, coreR + 0.9, 0, Math.PI * 2);
    ctx.fill();

    const coreGrad = ctx.createRadialGradient(-coreR * 0.25, -coreR * 0.25, 0.5, 0, 0, coreR);
    coreGrad.addColorStop(0, pulse > 0.1 ? "#FFE4BD" : "#E5AE7A");
    coreGrad.addColorStop(0.65, "#B87848");
    coreGrad.addColorStop(1, "#6E4326");
    ctx.fillStyle = coreGrad;
    ctx.beginPath();
    ctx.arc(0, 0, coreR, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Crisp studio softbox specular reflection dot
  ctx.fillStyle = "rgba(255, 255, 255, 0.84)";
  ctx.beginPath();
  ctx.ellipse(-r * 0.34, -r * 0.35, r * 0.24, r * 0.14, -0.6, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = brightMode ? "rgba(32, 38, 52, 0.58)" : "rgba(235, 240, 248, 0.52)";
  ctx.lineWidth = 1.0;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.stroke();

  ctx.restore();
}
