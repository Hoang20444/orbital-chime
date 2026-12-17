import * as THREE from "three";

export type StudioFaceplateMotif =
  | "piano_mini"
  | "eq_bars"
  | "ecg_pulse"
  | "led_matrix"
  | "shield_star";

export interface StudioFaceplateTextures {
  map: THREE.CanvasTexture;
  emissiveMap: THREE.CanvasTexture;
}

const MOTIF_ORDER: readonly StudioFaceplateMotif[] = [
  "piano_mini",
  "eq_bars",
  "ecg_pulse",
  "led_matrix",
  "shield_star",
];

/**
 * Picks a deterministic faceplate motif from a bar tone ID or explicit index so
 * obsidian blocks showcase varied high-contrast graphic patterns like studio Cycles tiles.
 */
export function pickStudioMotif(toneId: string, songSeed = 0): StudioFaceplateMotif {
  if (toneId === "obs_cyan") return MOTIF_ORDER[(0 + songSeed) % MOTIF_ORDER.length];
  if (toneId === "obs_solar") return MOTIF_ORDER[(4 + songSeed) % MOTIF_ORDER.length];
  if (toneId === "obs_mint") return MOTIF_ORDER[(3 + songSeed) % MOTIF_ORDER.length];
  if (toneId === "obs_violet") return MOTIF_ORDER[(2 + songSeed) % MOTIF_ORDER.length];
  if (toneId === "obs_magenta") return MOTIF_ORDER[(1 + songSeed) % MOTIF_ORDER.length];
  return MOTIF_ORDER[(1 + songSeed) % MOTIF_ORDER.length];
}

function drawMotif(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  motif: StudioFaceplateMotif,
  accentCss: string,
  isEmissive: boolean
): void {
  // Base dark satin charcoal chassis (or pure black for emissive mask)
  ctx.fillStyle = isEmissive ? "#000000" : "#161a24";
  ctx.fillRect(0, 0, w, h);

  const padX = 16;
  const padY = 16;
  const innerW = w - padX * 2;
  const innerH = h - padY * 2;

  if (!isEmissive) {
    // Subtle machined bezel inset line
    ctx.strokeStyle = "rgba(255,255,255,0.06)";
    ctx.lineWidth = 3;
    ctx.strokeRect(4, 4, w - 8, h - 8);
  }

  if (motif === "piano_mini") {
    // Crisp white keys + recessed black accidentals (like #5 Invincible in ref)
    const keys = 6;
    const gap = 5;
    const kw = (innerW - gap * (keys - 1)) / keys;
    ctx.fillStyle = isEmissive ? "#ffffff" : "#25303f";
    for (let i = 0; i < keys; i++) {
      const x = padX + i * (kw + gap);
      ctx.beginPath();
      ctx.roundRect(x, padY, kw, innerH, 5);
      ctx.fill();
    }
    // Recessed black keys on top half
    const blackSlots = [0, 1, 3, 4];
    ctx.fillStyle = isEmissive ? "#000000" : "#0b0e14";
    for (const s of blackSlots) {
      const bx = padX + (s + 0.68) * (kw + gap);
      ctx.beginPath();
      ctx.roundRect(bx, padY - 2, kw * 0.62, innerH * 0.58, 3);
      ctx.fill();
    }
    return;
  }

  if (motif === "eq_bars") {
    // Pink-to-cyan vertical spectrum analyzer columns (like #1 Blank in ref)
    const cols = 9;
    const rows = 5;
    const colGap = 6;
    const rowGap = 5;
    const cw = (innerW - colGap * (cols - 1)) / cols;
    const rh = (innerH - rowGap * (rows - 1)) / rows;
    const heights = [3, 5, 4, 2, 5, 4, 3, 5, 2];
    const grad = ctx.createLinearGradient(padX, padY, padX + innerW, padY);
    grad.addColorStop(0, "#ff4bc8");
    grad.addColorStop(0.5, "#9c62ff");
    grad.addColorStop(1, "#48f0ff");

    for (let c = 0; c < cols; c++) {
      const activeRows = heights[c % heights.length];
      for (let r = 0; r < rows; r++) {
        const y = padY + (rows - 1 - r) * (rh + rowGap);
        const x = padX + c * (cw + colGap);
        const lit = r < activeRows;
        if (lit) {
          ctx.fillStyle = isEmissive ? grad : "rgba(130, 160, 210, 0.24)";
        } else {
          ctx.fillStyle = isEmissive ? "#000000" : "rgba(255, 255, 255, 0.05)";
        }
        ctx.beginPath();
        ctx.roundRect(x, y, cw, rh, 2.5);
        ctx.fill();
      }
    }
    return;
  }

  if (motif === "ecg_pulse") {
    // Razor-sharp glowing heartbeat ECG line (like #2 My Heart in ref)
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = isEmissive ? "#e6a8ff" : "rgba(154, 92, 232, 0.35)";
    ctx.lineWidth = isEmissive ? 8 : 6;
    const cy = h * 0.54;
    const pts: [number, number][] = [
      [padX, cy],
      [padX + innerW * 0.22, cy],
      [padX + innerW * 0.29, cy - innerH * 0.16],
      [padX + innerW * 0.36, cy + innerH * 0.28],
      [padX + innerW * 0.45, cy - innerH * 0.46],
      [padX + innerW * 0.54, cy + innerH * 0.34],
      [padX + innerW * 0.62, cy - innerH * 0.14],
      [padX + innerW * 0.70, cy],
      [padX + innerW, cy],
    ];
    ctx.beginPath();
    pts.forEach(([x, y], idx) => (idx === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
    ctx.stroke();

    if (isEmissive) {
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 3;
      ctx.stroke();
    }
    return;
  }

  if (motif === "led_matrix") {
    // Multicolor rainbow studio LED grid (like #3 Unity in ref)
    const cols = 8;
    const rows = 4;
    const gap = 6;
    const cw = (innerW - gap * (cols - 1)) / cols;
    const rh = (innerH - gap * (rows - 1)) / rows;
    const rainbow = [
      "#ff4c68",
      "#ff9838",
      "#ffe43c",
      "#48f084",
      "#38e8ff",
      "#4a8cff",
      "#b054ff",
      "#ff4ec4",
    ];
    for (let c = 0; c < cols; c++) {
      for (let r = 0; r < rows; r++) {
        const x = padX + c * (cw + gap);
        const y = padY + r * (rh + gap);
        ctx.fillStyle = isEmissive ? rainbow[c % rainbow.length] : `${rainbow[c % rainbow.length]}38`;
        ctx.beginPath();
        ctx.roundRect(x, y, cw, rh, 3);
        ctx.fill();
      }
    }
    return;
  }

  // shield_star: glowing geometric faceplate with crisp center 5-point star (like #4 Heroes Tonight in ref)
  ctx.fillStyle = isEmissive ? accentCss : "#262a34";
  ctx.beginPath();
  ctx.roundRect(padX, padY, innerW, innerH, 12);
  ctx.fill();

  const cx = w * 0.5;
  const cy = h * 0.5;
  const outerR = Math.min(innerW, innerH) * 0.34;
  const innerR = outerR * 0.44;
  ctx.fillStyle = isEmissive ? "#121008" : "#0e1018";
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI * 0.5 + (i * Math.PI) / 5;
    const r = i % 2 === 0 ? outerR : innerR;
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
}

export class StudioFaceplateBank {
  private cache = new Map<string, StudioFaceplateTextures>();

  public get(
    motif: StudioFaceplateMotif,
    accentCss: string,
    anisotropy = 4
  ): StudioFaceplateTextures {
    const key = `${motif}:${accentCss}`;
    const existing = this.cache.get(key);
    if (existing) return existing;

    const w = 256;
    const h = 128;

    const cMap = document.createElement("canvas");
    cMap.width = w;
    cMap.height = h;
    const gMap = cMap.getContext("2d");
    if (gMap) drawMotif(gMap, w, h, motif, accentCss, false);
    const map = new THREE.CanvasTexture(cMap);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = anisotropy;
    map.needsUpdate = true;

    const cEm = document.createElement("canvas");
    cEm.width = w;
    cEm.height = h;
    const gEm = cEm.getContext("2d");
    if (gEm) drawMotif(gEm, w, h, motif, accentCss, true);
    const emissiveMap = new THREE.CanvasTexture(cEm);
    emissiveMap.colorSpace = THREE.SRGBColorSpace;
    emissiveMap.anisotropy = anisotropy;
    emissiveMap.needsUpdate = true;

    const entry = { map, emissiveMap };
    this.cache.set(key, entry);
    return entry;
  }

  public dispose(): void {
    for (const tex of this.cache.values()) {
      tex.map.dispose();
      tex.emissiveMap.dispose();
    }
    this.cache.clear();
  }
}
