import { TOKENS } from "../theme/tokens.ts";
import type {
  BarPiece,
  BumperPiece,
  Emitter,
  Marble,
  MaterialType,
  SplitterPiece,
} from "./types.ts";

export type MarbleVariant = "obsidian" | "amber" | "pearl" | "echo" | "prism";

interface BarMaterialPalette {
  topStop: string;
  midStop: string;
  botStop: string;
  bevelDark: string;
  bevelEdge: string;
  border: string;
  highlight: string;
  grain: string;
  pinOuter: string;
  pinInner: string;
  glow: string;
}

const BAR_PALETTES: Record<MaterialType, BarMaterialPalette> = {
  // Subtle Warm Bronze
  marimba: {
    topStop: "#B8906D",
    midStop: "#8F6B4E",
    botStop: "#634834",
    bevelDark: "#453224",
    bevelEdge: "#2F2117",
    border: "#C8A482",
    highlight: "rgba(235, 214, 194, 0.44)",
    grain: "rgba(48, 32, 22, 0.28)",
    pinOuter: "#5E4432",
    pinInner: "#DFC3A6",
    glow: "rgba(224, 198, 164, 0.72)",
  },
  // Brushed Champagne Metal
  brass: {
    topStop: "#D1B58D",
    midStop: "#A68960",
    botStop: "#765F40",
    bevelDark: "#52412A",
    bevelEdge: "#382C1C",
    border: "#DEC59E",
    highlight: "rgba(244, 234, 214, 0.50)",
    grain: "rgba(242, 224, 192, 0.22)",
    pinOuter: "#6C5639",
    pinInner: "#EAD6B8",
    glow: "rgba(235, 214, 178, 0.76)",
  },
  // Translucent Lavender Glass
  ceramic: {
    topStop: "#A49BC0",
    midStop: "#7B7396",
    botStop: "#564F6E",
    bevelDark: "#3B354E",
    bevelEdge: "#282336",
    border: "#BDB5D6",
    highlight: "rgba(236, 232, 246, 0.48)",
    grain: "rgba(224, 218, 240, 0.20)",
    pinOuter: "#4B4463",
    pinInner: "#D4CED1",
    glow: "rgba(208, 198, 232, 0.74)",
  },
  // Dusty Blue & Muted Silver
  bass: {
    topStop: "#8094AC",
    midStop: "#5E7187",
    botStop: "#3F4E61",
    bevelDark: "#2A3544",
    bevelEdge: "#1C2430",
    border: "#9BAEC2",
    highlight: "rgba(218, 226, 236, 0.42)",
    grain: "rgba(28, 36, 52, 0.28)",
    pinOuter: "#364457",
    pinInner: "#B5B0BD",
    glow: "rgba(182, 200, 222, 0.72)",
  },
};

/**
 * Traces the sculpted organic bone/waist pill silhouette matching the visual reference.
 * Preserves the physical upper strike surface near +/-halfThick through the main body while
 * flaring gracefully at the rounded organic ends.
 */
export function traceOrganicBarPath(
  ctx: CanvasRenderingContext2D,
  halfLen: number,
  halfThick: number,
  bendY: number,
  pad = 0
): void {
  const hl = Math.max(8, halfLen + pad);
  const ht = Math.max(3, halfThick + pad);
  const endR = Math.min(hl * 0.42, ht * 1.24);
  const pinX = Math.max(2, hl - endR);
  const waistY = ht * 0.88;
  const ctrlX = pinX * 0.46;

  ctx.beginPath();
  // Start at top-left shoulder
  ctx.moveTo(-pinX, -endR);
  // Top organic concave curve
  ctx.bezierCurveTo(
    -ctrlX,
    -waistY + bendY * 0.6,
    ctrlX,
    -waistY + bendY * 0.6,
    pinX,
    -endR
  );
  // Right rounded organic bulb
  ctx.arc(pinX, 0, endR, -Math.PI / 2, Math.PI / 2);
  // Bottom organic concave curve
  ctx.bezierCurveTo(
    ctrlX,
    waistY + bendY * 0.6,
    -ctrlX,
    waistY + bendY * 0.6,
    -pinX,
    endR
  );
  // Left rounded organic bulb
  ctx.arc(-pinX, 0, endR, Math.PI / 2, (Math.PI * 3) / 2);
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
  >,
  halfThick: number,
  isSelected: boolean,
  isHovered: boolean
): void {
  const pal: BarMaterialPalette = bar.silent
    ? {
        topStop: "#42465E",
        midStop: "#32364B",
        botStop: "#25293B",
        bevelDark: "#1B1E2E",
        bevelEdge: "#141724",
        border: "#5A5E7A",
        highlight: "rgba(212, 206, 209, 0.24)",
        grain: "rgba(17, 21, 34, 0.28)",
        pinOuter: "#2D3145",
        pinInner: "#9690A8",
        glow: "rgba(181, 176, 189, 0.35)",
      }
    : BAR_PALETTES[bar.material];
  const dx = bar.bx - bar.ax;
  const dy = bar.by - bar.ay;
  const len = Math.hypot(dx, dy);
  if (len < 2) return;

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
  const rawGlow = bar.silent
    ? 0
    : Math.max(
        bar.glow ?? 0,
        Math.min(1, Math.abs(flex) * 0.22 + Math.abs(bar.flexVel ?? 0) * 0.0055)
      );
  const hitGlow = rawGlow > 0 ? Math.pow(rawGlow, 0.68) : 0;

  // Consistent top-left directional shadow & depth projection in bar-local coords
  const cosA = Math.cos(angle);
  const sinA = Math.sin(angle);
  const elev = isSelected ? 1.2 : 0;
  const shX = (3.2 + elev) * cosA + (6.2 + elev) * sinA;
  const shY = -(3.2 + elev) * sinA + (6.2 + elev) * cosA;
  const bevX = 2.6 * sinA;
  const bevY = 2.6 * cosA;

  ctx.save();
  ctx.translate(midX, midY);
  ctx.rotate(angle);

  // Layer 1: Soft layered 2.5D directional cast shadow
  ctx.save();
  ctx.translate(shX, shY);
  ctx.fillStyle = "rgba(28, 35, 33, 0.075)";
  traceOrganicBarPath(ctx, halfLen, halfThick, bendY * 0.85, 1.8);
  ctx.fill();
  ctx.fillStyle = "rgba(28, 35, 33, 0.11)";
  traceOrganicBarPath(ctx, halfLen, halfThick, bendY * 0.85, 0.2);
  ctx.fill();
  ctx.restore();

  // Layer 2: Dark lower extruded 3D thickness contour
  ctx.save();
  ctx.translate(bevX, bevY);
  const bevelGrad = ctx.createLinearGradient(0, -halfThick, 0, halfThick);
  bevelGrad.addColorStop(0, pal.midStop);
  bevelGrad.addColorStop(1, pal.bevelDark);
  ctx.fillStyle = bevelGrad;
  traceOrganicBarPath(ctx, halfLen, halfThick, bendY, 0);
  ctx.fill();
  ctx.strokeStyle = pal.bevelEdge;
  ctx.lineWidth = 1.05;
  ctx.stroke();
  ctx.restore();

  // Layer 3 & 4: Main organic silhouette & rich material gradient
  const bodyGrad = ctx.createLinearGradient(-halfLen * 0.35, -halfThick * 1.2, halfLen * 0.35, halfThick * 1.3);
  bodyGrad.addColorStop(0, pal.topStop);
  bodyGrad.addColorStop(0.52, pal.midStop);
  bodyGrad.addColorStop(1, pal.botStop);

  ctx.fillStyle = bodyGrad;
  traceOrganicBarPath(ctx, halfLen, halfThick, bendY, 0);
  ctx.fill();

  // Layer 5: Clipped material surface details & glossy reflections
  ctx.save();
  ctx.clip();

  if (bar.material === "marimba") {
    // Organic wood grain curves + warm golden reflection sheen
    ctx.strokeStyle = pal.grain;
    ctx.lineWidth = 1.05;
    ctx.beginPath();
    ctx.moveTo(-halfLen * 0.85, -halfThick * 0.35);
    ctx.bezierCurveTo(
      -halfLen * 0.25,
      -halfThick * 0.65 + bendY * 0.3,
      halfLen * 0.25,
      halfThick * 0.25 + bendY * 0.3,
      halfLen * 0.85,
      -halfThick * 0.15
    );
    ctx.moveTo(-halfLen * 0.72, halfThick * 0.32);
    ctx.bezierCurveTo(
      -halfLen * 0.15,
      halfThick * 0.08 + bendY * 0.3,
      halfLen * 0.32,
      halfThick * 0.55 + bendY * 0.3,
      halfLen * 0.78,
      halfThick * 0.22
    );
    ctx.stroke();

    // Diagonal light ribbon
    const sheen = ctx.createLinearGradient(-halfLen * 0.5, -halfThick, halfLen * 0.2, halfThick);
    sheen.addColorStop(0, "rgba(255, 245, 224, 0)");
    sheen.addColorStop(0.45, "rgba(255, 245, 224, 0.28)");
    sheen.addColorStop(1, "rgba(255, 245, 224, 0)");
    ctx.fillStyle = sheen;
    ctx.fillRect(-halfLen - 4, -halfThick * 1.4, (halfLen + 4) * 2, halfThick * 2.8);

    // Subtle Warm Champagne resonance inlay slit
    ctx.strokeStyle =
      hitGlow > 0.05
        ? `rgba(224, 198, 164, ${(0.34 + hitGlow * 0.44).toFixed(3)})`
        : "rgba(197, 167, 124, 0.24)";
    ctx.lineWidth = 1.4;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-halfLen * 0.54, bendY * 0.25);
    ctx.lineTo(halfLen * 0.54, bendY * 0.25);
    ctx.stroke();
  } else if (bar.material === "brass") {
    // Brushed champagne diagonal metallic light streak
    const streak = ctx.createLinearGradient(-halfLen * 0.7, -halfThick, halfLen * 0.6, halfThick);
    streak.addColorStop(0, "rgba(244, 234, 214, 0)");
    streak.addColorStop(0.38, "rgba(244, 234, 214, 0.10)");
    streak.addColorStop(0.5, "rgba(248, 240, 224, 0.40)");
    streak.addColorStop(0.62, "rgba(244, 234, 214, 0.10)");
    streak.addColorStop(1, "rgba(244, 234, 214, 0)");
    ctx.fillStyle = streak;
    ctx.fillRect(-halfLen - 4, -halfThick * 1.5, (halfLen + 4) * 2, halfThick * 3);

    // Subtle harmonic segment dividers
    const segCount = halfLen > 34 ? 3 : 2;
    for (let s = 1; s < segCount; s++) {
      const sx = -halfLen * 0.62 + ((halfLen * 1.24) / segCount) * s;
      ctx.strokeStyle = "rgba(68, 52, 32, 0.34)";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(sx, -halfThick * 0.72);
      ctx.lineTo(sx, halfThick * 0.72);
      ctx.stroke();
      if (hitGlow > 0.05) {
        ctx.strokeStyle = `rgba(235, 216, 184, ${(hitGlow * 0.68).toFixed(3)})`;
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.moveTo(sx + 1.4, -halfThick * 0.62);
        ctx.lineTo(sx + 1.4, halfThick * 0.62);
        ctx.stroke();
      }
    }
  } else if (bar.material === "ceramic") {
    // Glazed translucent lavender glass inner glow & diagonal pearl sheen
    const innerGlow = ctx.createRadialGradient(
      0,
      -halfThick * 0.2,
      2,
      0,
      0,
      halfLen * 0.9
    );
    innerGlow.addColorStop(0, "rgba(218, 210, 236, 0.32)");
    innerGlow.addColorStop(1, "rgba(123, 115, 150, 0)");
    ctx.fillStyle = innerGlow;
    ctx.fillRect(-halfLen - 4, -halfThick * 1.5, (halfLen + 4) * 2, halfThick * 3);

    ctx.fillStyle = "rgba(242, 238, 248, 0.24)";
    ctx.beginPath();
    ctx.moveTo(-halfLen * 0.62, -halfThick * 1.3);
    ctx.lineTo(-halfLen * 0.08, -halfThick * 1.3);
    ctx.lineTo(halfLen * 0.36, halfThick * 1.3);
    ctx.lineTo(-halfLen * 0.18, halfThick * 1.3);
    ctx.closePath();
    ctx.fill();

    // Soft pearl resonance filament along body
    ctx.strokeStyle =
      hitGlow > 0.05
        ? `rgba(226, 218, 242, ${(0.38 + hitGlow * 0.45).toFixed(3)})`
        : "rgba(212, 206, 209, 0.32)";
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(-halfLen * 0.58, bendY * 0.3);
    ctx.quadraticCurveTo(0, halfThick * 0.35 + bendY * 0.4, halfLen * 0.58, bendY * 0.3);
    ctx.stroke();
  } else if (bar.material === "bass") {
    // Sculpted S-wave surface ridge + muted silver reflection
    ctx.strokeStyle = pal.grain;
    ctx.lineWidth = 2.1;
    ctx.beginPath();
    ctx.moveTo(-halfLen * 0.88, -halfThick * 0.22);
    ctx.bezierCurveTo(
      -halfLen * 0.2,
      -halfThick * 0.55,
      halfLen * 0.15,
      halfThick * 0.55,
      halfLen * 0.88,
      halfThick * 0.18
    );
    ctx.stroke();

    // Soft silver-blue acoustic ridge highlight
    ctx.strokeStyle =
      hitGlow > 0.05
        ? `rgba(206, 216, 232, ${(0.38 + hitGlow * 0.46).toFixed(3)})`
        : "rgba(181, 176, 189, 0.28)";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-halfLen * 0.88, -halfThick * 0.34);
    ctx.bezierCurveTo(
      -halfLen * 0.2,
      -halfThick * 0.67,
      halfLen * 0.15,
      halfThick * 0.43,
      halfLen * 0.88,
      halfThick * 0.06
    );
    ctx.stroke();
  }

  // Smooth upper contour specular highlight line
  ctx.strokeStyle = pal.highlight;
  ctx.lineWidth = bar.material === "ceramic" ? 1.6 : 1.3;
  const endR = Math.min(halfLen * 0.42, halfThick * 1.24);
  const pinX = Math.max(2, halfLen - endR);
  ctx.beginPath();
  ctx.moveTo(-pinX * 0.94, -endR + 1.6);
  ctx.bezierCurveTo(
    -pinX * 0.44,
    -halfThick * 0.86 + 1.6 + bendY * 0.55,
    pinX * 0.44,
    -halfThick * 0.86 + 1.6 + bendY * 0.55,
    pinX * 0.94,
    -endR + 1.6
  );
  ctx.stroke();

  // Gentle brightness wash + soft highlight traveling smoothly along the instrument on activation
  if (hitGlow > 0.02 && !bar.silent) {
    ctx.save();
    ctx.globalAlpha = Math.min(0.46, hitGlow * 0.48);
    ctx.fillStyle = pal.glow;
    traceOrganicBarPath(ctx, halfLen, halfThick, bendY, 0);
    ctx.fill();

    const waveT = 1 - Math.min(1, bar.glow ?? hitGlow);
    const sweepDist = waveT * halfLen * 0.88;
    const sweepR = Math.max(12, halfThick * 2.2);
    for (const dir of [-1, 1]) {
      const wx = dir * sweepDist;
      const wg = ctx.createRadialGradient(wx, bendY * 0.3, 0, wx, bendY * 0.3, sweepR);
      wg.addColorStop(0, `rgba(244, 236, 228, ${(hitGlow * 0.56).toFixed(3)})`);
      wg.addColorStop(0.55, `rgba(212, 206, 209, ${(hitGlow * 0.22).toFixed(3)})`);
      wg.addColorStop(1, "rgba(212, 206, 209, 0)");
      ctx.globalAlpha = 1;
      ctx.fillStyle = wg;
      ctx.beginPath();
      ctx.arc(wx, bendY * 0.3, sweepR, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  ctx.restore();

  // Outer refined hairline contour (soft ambient glow on activation)
  ctx.save();
  if (hitGlow > 0.04 && !bar.silent) {
    ctx.shadowColor = pal.glow;
    ctx.shadowBlur = 10 * hitGlow;
  }
  ctx.strokeStyle = isSelected ? "#C5A77C" : hitGlow > 0.08 ? pal.glow : pal.border;
  ctx.lineWidth = isSelected ? 2.0 : 1.15;
  traceOrganicBarPath(ctx, halfLen, halfThick, bendY, 0);
  ctx.stroke();
  ctx.restore();

  // Layer 6: Sculpted recessed mounting sockets near organic ends
  const socketX = Math.max(8, halfLen - Math.max(8, endR * 1.15));
  [-socketX, socketX].forEach((px) => {
    const py = bendY * 0.22;
    const sockR = Math.min(3.5, Math.max(2.3, halfThick * 0.46));

    // Recessed socket ring
    ctx.fillStyle = pal.pinOuter;
    ctx.beginPath();
    ctx.arc(px, py, sockR, 0, Math.PI * 2);
    ctx.fill();

    // Inner metallic/ceramic pin
    ctx.fillStyle = bar.locked ? TOKENS.paper : pal.pinInner;
    ctx.beginPath();
    ctx.arc(px - 0.3, py - 0.3, sockR * 0.58, 0, Math.PI * 2);
    ctx.fill();

    // Pin top-left specular dot
    ctx.fillStyle = "rgba(255, 255, 255, 0.72)";
    ctx.beginPath();
    ctx.arc(px - sockR * 0.28, py - sockR * 0.28, sockR * 0.22, 0, Math.PI * 2);
    ctx.fill();
  });

  // Layer 7: Subtle hover / selection halo (conforms cleanly to organic silhouette)
  if ((isHovered || isSelected) && !bar.locked) {
    ctx.strokeStyle = isSelected ? "rgba(28, 35, 33, 0.48)" : "rgba(28, 35, 33, 0.26)";
    ctx.lineWidth = isSelected ? 1.5 : 1.1;
    traceOrganicBarPath(ctx, halfLen, halfThick, bendY, 3.2);
    ctx.stroke();
  }

  ctx.restore();
}

export function drawOrganicBumper(
  ctx: CanvasRenderingContext2D,
  bmp: BumperPiece,
  isSelected: boolean,
  isHovered: boolean
): void {
  const pulse = bmp.pulse ?? 0;
  const bulb = pulse > 0 ? Math.pow(pulse, 0.65) : 0;
  const r = bmp.radius * (1 + pulse * 0.1);

  // Contact shadow
  ctx.fillStyle = "rgba(10, 12, 22, 0.36)";
  ctx.beginPath();
  ctx.arc(bmp.x + 2.2, bmp.y + 4.4, r + 1.2, 0, Math.PI * 2);
  ctx.fill();

  // Lower metallic rim
  ctx.fillStyle = "#191E30";
  ctx.beginPath();
  ctx.arc(bmp.x + 0.5, bmp.y + 1.8, r, 0, Math.PI * 2);
  ctx.fill();

  // Soft graphite & muted silver outer collar
  const collarGrad = ctx.createLinearGradient(bmp.x - r, bmp.y - r, bmp.x + r, bmp.y + r);
  collarGrad.addColorStop(0, "#3D425A");
  collarGrad.addColorStop(1, "#25293D");
  ctx.fillStyle = collarGrad;
  ctx.strokeStyle = isSelected || isHovered ? "#C5A77C" : bulb > 0.08 ? "#D8BE98" : "#71849A";
  ctx.lineWidth = isSelected ? 2.0 : 1.2;
  ctx.beginPath();
  ctx.arc(bmp.x, bmp.y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Inner dome: smoky violet cushion warming into soft champagne-pearl on strike
  const innerR = Math.max(6, r - 3.8);
  ctx.save();
  if (bulb > 0.04) {
    ctx.shadowColor = "rgba(197, 167, 124, 0.7)";
    ctx.shadowBlur = 12 * bulb;
  }
  const domeGrad = ctx.createRadialGradient(
    bmp.x - innerR * 0.32,
    bmp.y - innerR * 0.34,
    innerR * 0.12,
    bmp.x,
    bmp.y,
    innerR
  );
  if (bulb > 0.05) {
    domeGrad.addColorStop(0, "#EFE4D4");
    domeGrad.addColorStop(0.55, "#C5A77C");
    domeGrad.addColorStop(1, "#7D6978");
  } else {
    domeGrad.addColorStop(0, "#7D6E8E");
    domeGrad.addColorStop(0.55, "#584E6E");
    domeGrad.addColorStop(1, "#39334B");
  }

  ctx.fillStyle = domeGrad;
  ctx.beginPath();
  ctx.arc(bmp.x, bmp.y, innerR, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.strokeStyle =
    bulb > 0.05 ? "rgba(244, 236, 228, 0.78)" : "rgba(212, 206, 209, 0.28)";
  ctx.lineWidth = 1.6;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.arc(bmp.x, bmp.y, innerR - 2.4, Math.PI * 1.06, Math.PI * 1.66);
  ctx.stroke();

  ctx.fillStyle =
    bulb > 0.05 ? "rgba(244, 238, 232, 0.88)" : "rgba(212, 206, 209, 0.38)";
  ctx.beginPath();
  ctx.arc(bmp.x, bmp.y, Math.max(3.6, innerR * 0.32), 0, Math.PI * 2);
  ctx.fill();
}

export function drawIridescentPrism(
  ctx: CanvasRenderingContext2D,
  spl: SplitterPiece,
  isSelected: boolean,
  isHovered: boolean
): void {
  const pulse = spl.pulse ?? 0;
  const r = spl.radius * (1 + pulse * 0.12);
  const hw = r * 1.28;
  const hh = r * 0.68;
  const bev = hw * 0.28;

  const traceCrystal = (ox = 0, oy = 0, expand = 0) => {
    const w = hw + expand;
    const h = hh + expand * 0.75;
    const b = bev;
    ctx.beginPath();
    ctx.moveTo(spl.x + ox - w + b, spl.y + oy - h);
    ctx.lineTo(spl.x + ox + w - b, spl.y + oy - h);
    ctx.lineTo(spl.x + ox + w, spl.y + oy);
    ctx.lineTo(spl.x + ox + w - b, spl.y + oy + h);
    ctx.lineTo(spl.x + ox - w + b, spl.y + oy + h);
    ctx.lineTo(spl.x + ox - w, spl.y + oy);
    ctx.closePath();
  };

  // Layer 1: Soft translucent contact shadow
  ctx.fillStyle = "rgba(10, 12, 22, 0.24)";
  traceCrystal(2, 4.2, 0.5);
  ctx.fill();

  // Gentle expanding crystal pulse ring
  if (pulse > 0.04) {
    ctx.strokeStyle = `rgba(212, 206, 209, ${(pulse * 0.42).toFixed(3)})`;
    ctx.lineWidth = 1.6;
    traceCrystal(0, 0, (1 - pulse) * 8);
    ctx.stroke();
  }

  // Layer 2 & 3: Translucent lavender glass & dusty blue gradient
  const prismGrad = ctx.createLinearGradient(
    spl.x - hw,
    spl.y - hh,
    spl.x + hw,
    spl.y + hh
  );
  prismGrad.addColorStop(0, "rgba(137, 129, 159, 0.84)");
  prismGrad.addColorStop(0.42, "rgba(212, 206, 209, 0.82)");
  prismGrad.addColorStop(0.75, "rgba(181, 176, 189, 0.80)");
  prismGrad.addColorStop(1, "rgba(113, 132, 154, 0.84)");

  ctx.fillStyle = prismGrad;
  traceCrystal();
  ctx.fill();

  // Layer 4 & 5: Internal crystal facet planes & refracted highlights
  ctx.save();
  traceCrystal();
  ctx.clip();

  ctx.fillStyle = "rgba(240, 236, 245, 0.32)";
  ctx.beginPath();
  ctx.moveTo(spl.x - hw + bev, spl.y - hh);
  ctx.lineTo(spl.x + hw * 0.18, spl.y - hh);
  ctx.lineTo(spl.x - hw * 0.12, spl.y + hh);
  ctx.lineTo(spl.x - hw + bev, spl.y + hh);
  ctx.closePath();
  ctx.fill();

  // Internal crisp facet ridges
  ctx.strokeStyle = "rgba(240, 236, 245, 0.46)";
  ctx.lineWidth = 1.05;
  ctx.beginPath();
  ctx.moveTo(spl.x - hw, spl.y);
  ctx.lineTo(spl.x - hw + bev + 3, spl.y - hh * 0.35);
  ctx.lineTo(spl.x + hw - bev - 3, spl.y + hh * 0.35);
  ctx.lineTo(spl.x + hw, spl.y);
  ctx.moveTo(spl.x - hw + bev, spl.y - hh);
  ctx.lineTo(spl.x, spl.y + hh);
  ctx.moveTo(spl.x + hw - bev, spl.y - hh);
  ctx.lineTo(spl.x, spl.y + hh);
  ctx.stroke();

  if (pulse > 0.04) {
    ctx.fillStyle = `rgba(244, 238, 232, ${(pulse * 0.32).toFixed(3)})`;
    traceCrystal();
    ctx.fill();
  }
  ctx.restore();

  // Outer crystal rim stroke
  ctx.strokeStyle =
    isSelected || isHovered ? "#C5A77C" : "rgba(181, 176, 189, 0.72)";
  ctx.lineWidth = isSelected ? 2.0 : 1.2;
  traceCrystal();
  ctx.stroke();
}

export function drawPremiumEmitter(
  ctx: CanvasRenderingContext2D,
  em: Emitter,
  beatClock: number,
  isSelected: boolean,
  isHovered: boolean
): void {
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

  // Soft graphite & champagne wing housing
  const wingHW = 25;
  const wingHH = 7.5;

  ctx.fillStyle = "rgba(10, 12, 22, 0.34)";
  ctx.beginPath();
  ctx.roundRect(em.x - wingHW + 1.5, em.y - wingHH + 3.8, wingHW * 2, wingHH * 2, wingHH);
  ctx.fill();

  ctx.fillStyle = "#141828";
  ctx.beginPath();
  ctx.roundRect(em.x - wingHW, em.y - wingHH + 1.8, wingHW * 2, wingHH * 2, wingHH);
  ctx.fill();

  const wingGrad = ctx.createLinearGradient(em.x, em.y - wingHH, em.x, em.y + wingHH);
  wingGrad.addColorStop(0, "#353B56");
  wingGrad.addColorStop(1, "#22273B");
  ctx.fillStyle = wingGrad;
  ctx.strokeStyle = isSelected || isHovered ? "#C5A77C" : "rgba(137, 129, 159, 0.45)";
  ctx.lineWidth = 1.15;
  ctx.beginPath();
  ctx.roundRect(em.x - wingHW, em.y - wingHH, wingHW * 2, wingHH * 2, wingHH);
  ctx.fill();
  ctx.stroke();

  // Brushed champagne end caps
  [-1, 1].forEach((dir) => {
    const capX = dir < 0 ? em.x - wingHW : em.x + wingHW - 6.5;
    const capGrad = ctx.createLinearGradient(capX, em.y - wingHH, capX, em.y + wingHH);
    capGrad.addColorStop(0, "#DFC8A6");
    capGrad.addColorStop(1, "#9B7E58");
    ctx.fillStyle = capGrad;
    ctx.beginPath();
    ctx.roundRect(capX, em.y - wingHH, 6.5, wingHH * 2, 3.5);
    ctx.fill();
  });

  ctx.fillStyle = "rgba(10, 12, 22, 0.34)";
  ctx.beginPath();
  ctx.arc(em.x + 1, em.y + 3, r * 0.84, 0, Math.PI * 2);
  ctx.fill();

  // Brushed champagne center bezel
  const bezelGrad = ctx.createLinearGradient(em.x - r, em.y - r, em.x + r, em.y + r);
  bezelGrad.addColorStop(0, "#E4CFAF");
  bezelGrad.addColorStop(0.5, "#C5A77C");
  bezelGrad.addColorStop(1, "#8A6F4D");
  ctx.fillStyle = bezelGrad;
  ctx.strokeStyle = isSelected || isHovered ? "#EAE6EC" : "#6F593D";
  ctx.lineWidth = isSelected ? 2.0 : 1.2;
  ctx.beginPath();
  ctx.arc(em.x, em.y, r * 0.82, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Deep midnight inner dial face
  ctx.fillStyle = "#161B2C";
  ctx.beginPath();
  ctx.arc(em.x, em.y, r * 0.62, 0, Math.PI * 2);
  ctx.fill();

  // Calm champagne activation progress arc
  const interval = Math.max(0.25, em.beatInterval);
  const timeUntil = Math.max(0, em.nextEmitBeat - beatClock);
  const progress = 1 - Math.min(1, timeUntil / interval);
  ctx.strokeStyle = "#C5A77C";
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
    ctx.strokeStyle = `rgba(212, 206, 209, ${(pulse * 0.42).toFixed(3)})`;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(em.x, em.y, r + (1 - pulse) * 8, 0, Math.PI * 2);
    ctx.stroke();
  }

  const coreGrad = ctx.createRadialGradient(em.x - 1.5, em.y - 1.5, 0.5, em.x, em.y, 4.8);
  coreGrad.addColorStop(0, "#F4EFF2");
  coreGrad.addColorStop(0.65, "#C8C1D0");
  coreGrad.addColorStop(1, "#6C6582");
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
  brightMode = false
): void {
  // 1. Restrained Motion Trail (gentle soft pearl/lavender taper, darker ink taper on bright worlds)
  if (m.trail.length >= 2) {
    ctx.save();
    ctx.lineCap = "round";
    for (let i = 1; i < m.trail.length; i++) {
      const p0 = m.trail[i - 1];
      const p1 = m.trail[i];
      const frac = i / m.trail.length;
      ctx.strokeStyle = brightMode
        ? `rgba(42, 50, 74, ${(frac * 0.24).toFixed(3)})`
        : `rgba(181, 176, 189, ${(frac * 0.22).toFixed(3)})`;
      ctx.lineWidth = Math.max(1.1, m.radius * 0.62 * frac);
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.lineTo(p1.x, p1.y);
      ctx.stroke();
    }
    const last = m.trail[m.trail.length - 1];
    ctx.strokeStyle = brightMode ? "rgba(42, 50, 74, 0.28)" : "rgba(212, 206, 209, 0.24)";
    ctx.lineWidth = m.radius * 0.65;
    ctx.beginPath();
    ctx.moveTo(last.x, last.y);
    ctx.lineTo(ix, iy);
    ctx.stroke();
    ctx.restore();
  }

  // 2. Soft diffused contact shadow
  ctx.fillStyle = "rgba(10, 12, 22, 0.36)";
  ctx.beginPath();
  ctx.ellipse(ix + 2.0, iy + 4.2, m.radius * 0.94, m.radius * 0.78, 0, 0, Math.PI * 2);
  ctx.fill();

  const pulse = Math.max(0, Math.min(1, m.squash ?? 0));
  const r = m.radius;

  // 3. Small soft luminous pulse on collision (calm, never excessive)
  if (pulse > 0.02) {
    const auraR = r * (1.5 + pulse * 0.45);
    const aura = ctx.createRadialGradient(ix, iy, r * 0.4, ix, iy, auraR);
    aura.addColorStop(0, `rgba(212, 206, 209, ${(pulse * 0.28).toFixed(3)})`);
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

  // 4. Dream Marble: Deep Blue / Smoky Violet Translucent Glass with Soft Lavender Reflections & Warm Pearl Highlight
  ctx.save();
  ctx.translate(ix, iy);

  const sphereGrad = ctx.createRadialGradient(-r * 0.32, -r * 0.34, r * 0.08, 0, 0, r);
  if (brightMode) {
    sphereGrad.addColorStop(0, "#7684A6");
    sphereGrad.addColorStop(0.35, "#3E4764");
    sphereGrad.addColorStop(0.76, "#232A3E");
    sphereGrad.addColorStop(0.94, "#161B2B");
    sphereGrad.addColorStop(1, "#4C5778");
  } else {
    sphereGrad.addColorStop(0, "#A9A1C7");
    sphereGrad.addColorStop(0.32, "#6E6792");
    sphereGrad.addColorStop(0.74, "#3E3B59");
    sphereGrad.addColorStop(0.92, "#292F47");
    sphereGrad.addColorStop(1, "#89819F");
  }

  ctx.fillStyle = sphereGrad;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.clip();

  // Gentle internal illumination + lower-right warm champagne caustic refraction
  const innerIllum = ctx.createRadialGradient(
    r * 0.22,
    r * 0.24,
    0,
    r * 0.15,
    r * 0.18,
    r * 0.88
  );
  innerIllum.addColorStop(0, `rgba(212, 206, 209, ${(0.36 + pulse * 0.26).toFixed(3)})`);
  innerIllum.addColorStop(0.5, `rgba(197, 167, 124, ${(0.18 + pulse * 0.16).toFixed(3)})`);
  innerIllum.addColorStop(1, "rgba(69, 65, 93, 0)");
  ctx.fillStyle = innerIllum;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();

  // Soft lavender Fresnel crescent along lower edge
  ctx.strokeStyle = "rgba(181, 176, 189, 0.45)";
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(0, 0, r - 0.9, Math.PI * 0.15, Math.PI * 0.78);
  ctx.stroke();

  // Small Warm Pearl highlight droplet
  ctx.save();
  ctx.translate(-r * 0.33, -r * 0.34);
  ctx.rotate(-0.62);
  const specGrad = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 0.34);
  specGrad.addColorStop(0, "rgba(250, 245, 242, 0.94)");
  specGrad.addColorStop(0.55, "rgba(212, 206, 209, 0.50)");
  specGrad.addColorStop(1, "rgba(212, 206, 209, 0)");
  ctx.fillStyle = specGrad;
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 0.3, r * 0.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.restore();

  // Delicate luminous rim contour ensuring clear readability against current world luminance
  ctx.strokeStyle = brightMode ? "rgba(26, 32, 48, 0.72)" : "rgba(212, 206, 209, 0.56)";
  ctx.lineWidth = brightMode ? 1.1 : 0.95;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.stroke();

  ctx.restore();
}
