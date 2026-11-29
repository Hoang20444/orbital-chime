import type { MaterialType } from "./types.ts";

export type BarGeometryVariant =
  | "fluted"
  | "stepped"
  | "prism"
  | "ringed"
  | "pendant"
  | "slotted";

export type MusicBarVariantId =
  | "amber_gold"
  | "ocean_blue"
  | "jade_green"
  | "rose_copper"
  | "violet_crystal"
  | "pearl_silver";

export interface MusicBarVariantSpec {
  id: MusicBarVariantId;
  name: string;
  geometryStyle: BarGeometryVariant;
  /** Solid resting primary color (3D hex) */
  baseHex: number;
  /** Brightened core/strike color (3D hex) */
  litHex: number;
  /** Localized impact emissive color (3D hex) */
  emissiveHex: number;
  /** Internal acoustic core & subtle highlight color (3D hex) */
  coreHex: number;
  /** Decorative machined brass/metallic collar color (3D hex) */
  collarHex: number;
  /** Subtle hanging crystal charm tint (when applicable) */
  charmHex: number;
  /** Primary CSS color for ripples, popups & 2D mode */
  css: string;
  /** 2D gradient top / mid / bottom solid-family tones */
  topCss: string;
  midCss: string;
  botCss: string;
  edgeCss: string;
  /** RGB triplet for subtle localized wall-spill lighting */
  rgb: string;
  /** PBR roughness (0..1) */
  roughness: number;
  /** PBR metalness (0..1) */
  metalness: number;
  /** PBR clearcoat (0..1) */
  clearcoat: number;
  /** Subtle translucency for crystalline variants (0.84..1.0) */
  opacity: number;
  /** Subtle glass IOR */
  ior: number;
}

/**
 * Six distinct, coherent solid-material musical instrument variants
 * inspired by the ORBITAL CHIME 3D asset reference sheet.
 * Ordered alternating warm/cool tones so sequential bars in any level
 * or preset always display balanced multi-color contrast.
 */
export const MUSIC_BAR_VARIANTS: readonly MusicBarVariantSpec[] = [
  {
    id: "violet_crystal",
    name: "Violet Crystal",
    geometryStyle: "pendant",
    baseHex: 0x6f4ad8,
    litHex: 0xd9c2ff,
    emissiveHex: 0x9d70ff,
    coreHex: 0xfff0d4,
    collarHex: 0xdab572,
    charmHex: 0x9b74f2,
    css: "#AE88FA",
    topCss: "#A882F5",
    midCss: "#6F4AD8",
    botCss: "#43258A",
    edgeCss: "#2D1666",
    rgb: "168, 128, 250",
    roughness: 0.09,
    metalness: 0.14,
    clearcoat: 1.0,
    opacity: 0.88,
    ior: 1.62,
  },
  {
    id: "amber_gold",
    name: "Amber Gold",
    geometryStyle: "fluted",
    baseHex: 0xd98f2b,
    litHex: 0xffe49e,
    emissiveHex: 0xffb338,
    coreHex: 0xfff5d1,
    collarHex: 0xdfb873,
    charmHex: 0xf2b949,
    css: "#F2B84B",
    topCss: "#F2BC57",
    midCss: "#D48824",
    botCss: "#874F10",
    edgeCss: "#5C3308",
    rgb: "245, 184, 72",
    roughness: 0.11,
    metalness: 0.18,
    clearcoat: 1.0,
    opacity: 0.9,
    ior: 1.58,
  },
  {
    id: "ocean_blue",
    name: "Ocean Blue",
    geometryStyle: "stepped",
    baseHex: 0x1e66cc,
    litHex: 0x8cc8ff,
    emissiveHex: 0x3b8eff,
    coreHex: 0xdef2ff,
    collarHex: 0xd8b578,
    charmHex: 0x4ca0f5,
    css: "#4DA0FA",
    topCss: "#55A6FA",
    midCss: "#1E66CC",
    botCss: "#103D85",
    edgeCss: "#092659",
    rgb: "78, 160, 252",
    roughness: 0.09,
    metalness: 0.16,
    clearcoat: 1.0,
    opacity: 0.89,
    ior: 1.6,
  },
  {
    id: "rose_copper",
    name: "Rose Copper",
    geometryStyle: "ringed",
    baseHex: 0xd44f82,
    litHex: 0xffb5d2,
    emissiveHex: 0xf5699e,
    coreHex: 0xffe6d6,
    collarHex: 0xe0a582,
    charmHex: 0xf078a6,
    css: "#F279A8",
    topCss: "#F280AC",
    midCss: "#CF4A7D",
    botCss: "#87264D",
    edgeCss: "#591532",
    rgb: "242, 118, 168",
    roughness: 0.1,
    metalness: 0.16,
    clearcoat: 1.0,
    opacity: 0.89,
    ior: 1.58,
  },
  {
    id: "jade_green",
    name: "Jade Green",
    geometryStyle: "prism",
    baseHex: 0x1fa36b,
    litHex: 0x8cf7c6,
    emissiveHex: 0x34d992,
    coreHex: 0xe3fff0,
    collarHex: 0xd8b472,
    charmHex: 0x4cd69c,
    css: "#42D498",
    topCss: "#4BD69C",
    midCss: "#1FA36B",
    botCss: "#106642",
    edgeCss: "#08422A",
    rgb: "66, 212, 152",
    roughness: 0.09,
    metalness: 0.14,
    clearcoat: 1.0,
    opacity: 0.88,
    ior: 1.62,
  },
  {
    id: "pearl_silver",
    name: "Pearl Silver",
    geometryStyle: "slotted",
    baseHex: 0x7cb0d9,
    litHex: 0xebf7ff,
    emissiveHex: 0xa2d4ff,
    coreHex: 0xffffff,
    collarHex: 0xd6b57c,
    charmHex: 0xa8d4f5,
    css: "#A8D6FA",
    topCss: "#C4E4FC",
    midCss: "#7CB0D9",
    botCss: "#46759E",
    edgeCss: "#2A4C6B",
    rgb: "168, 214, 250",
    roughness: 0.08,
    metalness: 0.2,
    clearcoat: 1.0,
    opacity: 0.88,
    ior: 1.6,
  },
];

function fnv1a(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

const MATERIAL_OFFSET: Record<MaterialType, number> = {
  ceramic: 0,
  marimba: 1,
  bass: 2,
  brass: 3,
};

/**
 * Deterministically assigns each individual music bar one of the 6 distinct
 * sculptural instrument variants. Sequential IDs (`b1`, `b2`, `p1`, `sb_bar_0`)
 * step cleanly through all 6 variants so adjacent bars never share identical
 * colors, while remaining 100% stable across frames, drags, and edits.
 */
export function getMusicBarVariant(
  barId: string | undefined,
  material: MaterialType = "marimba"
): MusicBarVariantSpec {
  const count = MUSIC_BAR_VARIANTS.length;
  if (!barId) {
    return MUSIC_BAR_VARIANTS[MATERIAL_OFFSET[material] % count];
  }
  const trailingNum = barId.match(/(\d+)$/);
  if (trailingNum) {
    const n = parseInt(trailingNum[1], 10);
    // Small sequential indices (levels, presets, studio bars) cycle directly across all 6 variants
    if (Number.isFinite(n) && n >= 0 && n < 10000) {
      const idx = (n === 0 ? 0 : n - 1) % count;
      return MUSIC_BAR_VARIANTS[idx];
    }
  }
  const idx = (fnv1a(barId) + MATERIAL_OFFSET[material]) % count;
  return MUSIC_BAR_VARIANTS[idx];
}

/**
 * Projects a world-space collision point (hitX, hitY) onto a bar's local
 * longitudinal X coordinate in [-halfLen * 0.88, +halfLen * 0.88].
 */
export function computeLocalHitX(
  ax: number,
  ay: number,
  bx: number,
  by: number,
  hitX: number,
  hitY: number
): number {
  const dx = bx - ax;
  const dy = by - ay;
  const len = Math.hypot(dx, dy);
  if (len < 1e-4) return 0;
  const midX = (ax + bx) * 0.5;
  const midY = (ay + by) * 0.5;
  const ux = dx / len;
  const uy = dy / len;
  const proj = (hitX - midX) * ux + (hitY - midY) * uy;
  const maxSpan = len * 0.44;
  return Math.max(-maxSpan, Math.min(maxSpan, proj));
}

export interface CollisionPulseEnvelope {
  /** Concentrated bright flare right at contact point (0..1) */
  contactPeak: number;
  /** Internal acoustic core glow localized to the struck bar (0..1) */
  coreGlow: number;
  /** Expanding subtle acoustic wave progress (0..1) */
  rippleProgress: number;
  /** Acoustic wave ring opacity (0..1) */
  rippleAlpha: number;
  /** Delicate rising impact sparkle visibility (0..1) */
  sparkleAlpha: number;
  /** Whether the collision effect is still active */
  active: boolean;
}

export const BAR_IMPACT_DURATION = 0.68;

/**
 * Evaluates the restrained 5-stage localized collision visual envelope
 * (Approach/Idle -> Contact -> Impact -> Sound Generation -> Decay/Rebound).
 */
export function evaluateCollisionPulse(
  ageSec: number,
  intensity = 1
): CollisionPulseEnvelope {
  const clampedInt = Math.max(0.25, Math.min(1.25, intensity));
  if (!Number.isFinite(ageSec) || ageSec < 0 || ageSec >= BAR_IMPACT_DURATION) {
    return {
      contactPeak: 0,
      coreGlow: 0,
      rippleProgress: 1,
      rippleAlpha: 0,
      sparkleAlpha: 0,
      active: false,
    };
  }

  const t = ageSec / BAR_IMPACT_DURATION; // 0..1
  // Fast crisp contact flash (peaks immediately at t=0, decays quickly by t=0.35)
  const contactPeak = Math.pow(Math.max(0, 1 - t / 0.38), 2.1) * clampedInt;
  // Smooth internal illumination decay returning to idle
  const coreGlow = Math.pow(1 - t, 1.55) * clampedInt;
  // Expanding acoustic wave (smooth ease-out)
  const rippleProgress = 1 - Math.pow(1 - t, 2.6);
  const rippleAlpha = Math.sin(Math.min(1, t * 1.15) * Math.PI) * (1 - t * 0.45) * clampedInt;
  // Subtle rising sparkles fade smoothly over full impact arc
  const sparkleAlpha =
    (t < 0.12 ? t / 0.12 : Math.pow(Math.max(0, 1 - (t - 0.12) / 0.88), 1.4)) * clampedInt;

  return {
    contactPeak: Math.min(1.2, contactPeak),
    coreGlow: Math.min(1.2, coreGlow),
    rippleProgress,
    rippleAlpha: Math.max(0, Math.min(1, rippleAlpha)),
    sparkleAlpha: Math.max(0, Math.min(1, sparkleAlpha)),
    active: true,
  };
}
