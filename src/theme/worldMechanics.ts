import type { MelodicInstrumentId } from "../audio/instruments/types.ts";
import { midiToFreq, SCALES } from "../audio/scales.ts";
import type { MaterialType, ScaleId } from "../engine/types.ts";
import type { BackgroundThemeId } from "./backgroundThemes.ts";

export type WorldVoiceId =
  | MelodicInstrumentId
  | "kotoPluck"
  | "windChime"
  | "clockworkBell"
  | "kaleidoFM"
  | "orbitalPad"
  | "toyMallet";

export interface WorldReactiveState {
  /** Normalized 0..1 collision/music pulse decaying smoothly each frame */
  energy: number;
  /** Most recent collision point in stage coordinates (0..1000, 0..640) */
  lastHitX: number;
  lastHitY: number;
  /** Normalized 0..1 pitch height of most recent hit */
  lastPitch01: number;
  /** Monotonic counter incremented on every collision (drives triggers like water ripples / gear ticks) */
  hitSerial: number;
  /** Time (seconds) since last hit */
  sinceLastHitSec: number;
  /** Cumulative hue/phase shift driven by hits */
  harmonicPhase: number;
  /** Active marble count for ambient scaling */
  marbleCount: number;
  /** Average marble center X/Y in stage coords for gentle environment tracking */
  leadMarbleX: number;
  leadMarbleY: number;
}

export function createWorldReactiveState(): WorldReactiveState {
  return {
    energy: 0,
    lastHitX: 500,
    lastHitY: 320,
    lastPitch01: 0.5,
    hitSerial: 0,
    sinceLastHitSec: 10,
    harmonicPhase: 0,
    marbleCount: 0,
    leadMarbleX: 500,
    leadMarbleY: 320,
  };
}

export function recordWorldReactiveHit(
  state: WorldReactiveState,
  x: number,
  y: number,
  pitch01: number,
  strength: number
): void {
  const clampedStrength = Math.max(0.1, Math.min(1, strength));
  const clampedPitch = Math.max(0, Math.min(1, pitch01));
  state.energy = Math.min(1, Math.max(state.energy * 0.65, clampedStrength));
  state.lastHitX = x;
  state.lastHitY = y;
  state.lastPitch01 = clampedPitch;
  state.hitSerial += 1;
  state.sinceLastHitSec = 0;
  state.harmonicPhase = (state.harmonicPhase + 0.14 + clampedPitch * 0.22) % (Math.PI * 2);
}

export function decayWorldReactiveState(
  state: WorldReactiveState,
  dt: number
): void {
  const safeDt = Math.max(0, Math.min(0.1, dt));
  state.energy = Math.max(0, state.energy * Math.exp(-safeDt * 2.8));
  state.sinceLastHitSec = Math.min(60, state.sinceLastHitSec + safeDt);
}

export interface WorldMechanicProfile {
  id: BackgroundThemeId;
  isSignature: boolean;
  badgeEn: string;
  badgeVi: string;
  envInteractionEn: string;
  envInteractionVi: string;
  musicalIdentityEn: string;
  musicalIdentityVi: string;
  physicsSummaryEn: string;
  physicsSummaryVi: string;
  /** Multiplier on world gravity when world physics FX is active (1.0 = standard) */
  gravityScale: number;
  /** Multiplier on bar/bumper restitution when world physics FX is active (1.0 = standard) */
  restitutionScale: number;
  /** Optional subtle tangential damping adjustment (1.0 = standard) */
  dragScale: number;
  /** Recommended scale that pairs best with this world */
  signatureScale: ScaleId;
  /** Accent color for reactive world UI & overlay pulses */
  pulseColorHex: string;
}

export interface WorldFieldForce {
  ax: number;
  ay: number;
  /** Extra impulse applied on bounce along normal */
  bounceBoost: number;
}

export interface WorldAudioAccent {
  voice: WorldVoiceId;
  freq: number;
  velocity: number;
  delaySec: number;
  duration: number;
  panOffset: number;
}

const DEFAULT_PROFILE: Omit<WorldMechanicProfile, "id"> = {
  isSignature: false,
  badgeEn: "Acoustic Stage",
  badgeVi: "Sân Khấu Mộc",
  envInteractionEn: "Ambient lighting & soft stage resonance",
  envInteractionVi: "Ánh sáng sân khấu & cộng hưởng dịu nhẹ",
  musicalIdentityEn: "Balanced acoustic chimes & resonant wood/brass",
  musicalIdentityVi: "Hòa âm cân bằng giữa gỗ, đồng và gốm",
  physicsSummaryEn: "Standard 1.0x gravity & classic elasticity",
  physicsSummaryVi: "Trọng lực 1.0x chuẩn & độ nảy cổ điển",
  gravityScale: 1.0,
  restitutionScale: 1.0,
  dragScale: 1.0,
  signatureScale: "c_pentatonic",
  pulseColorHex: "#C5A77C",
};

export const WORLD_MECHANIC_PROFILES: Partial<Record<BackgroundThemeId, WorldMechanicProfile>> = {
  neon_afterglow: {
    id: "neon_afterglow",
    isSignature: true,
    badgeEn: "Synth Slipstream",
    badgeVi: "Luồng Xung Neon",
    envInteractionEn: "Collisions surge skyline light-tracks & flicker holo-ads",
    envInteractionVi: "Va chạm kích xung đường sáng & nhấp nháy biển hologram",
    musicalIdentityEn: "Synthwave arpeggio echoes, saw leads & electronic sub-bass",
    musicalIdentityVi: "Hòa âm Synthwave, arpeggio điện tử & sub-bass sâu",
    physicsSummaryEn: "Electro-glide slipstream bands & 1.05x energized bounce",
    physicsSummaryVi: "Luồng trượt điện từ ngang & độ nảy tăng cường 1.05x",
    gravityScale: 1.0,
    restitutionScale: 1.05,
    dragScale: 1.0,
    signatureScale: "a_minor9",
    pulseColorHex: "#FF3CAC",
  },
  clockwork_garden: {
    id: "clockwork_garden",
    isSignature: true,
    badgeEn: "Escapement Torque",
    badgeVi: "Nhịp Bánh Răng",
    envInteractionEn: "Impacts ratchet giant brass gears & vent copper steam",
    envInteractionVi: "Va chạm đẩy bánh răng đồng quay & xả làn hơi nước",
    musicalIdentityEn: "Precision clock ticks, tubular brass bells & metallic chimes",
    musicalIdentityVi: "Nhịp tích tắc cơ khí, chuông ống đồng & âm kim loại",
    physicsSummaryEn: "BPM-synced pendulum sway & crisp mechanical rebound",
    physicsSummaryVi: "Lực lắc con lắc đồng bộ BPM & độ nảy cơ khí sắc gọn",
    gravityScale: 1.04,
    restitutionScale: 1.02,
    dragScale: 1.0,
    signatureScale: "g_dorian",
    pulseColorHex: "#E3A857",
  },
  floating_kyoto: {
    id: "floating_kyoto",
    isSignature: true,
    badgeEn: "Zen Updraft",
    badgeVi: "Gió Thiền & Sóng Hồ",
    envInteractionEn: "Notes ripple the temple pond & lift swirling sakura gusts",
    envInteractionVi: "Nốt nhạc tạo vòng sóng hồ & nâng cánh hoa anh đào bay lên",
    musicalIdentityEn: "Koto-inspired string plucks, glass wind chimes & gentle wood",
    musicalIdentityVi: "Gảy đàn Koto, chuông gió fūrin & tiếng gõ mộc êm dịu",
    physicsSummaryEn: "Airy 0.88x gravity with serene thermal updraft lift",
    physicsSummaryVi: "Trọng lực thanh nhẹ 0.88x kèm luồng gió nâng dịu êm",
    gravityScale: 0.88,
    restitutionScale: 0.98,
    dragScale: 0.9994,
    signatureScale: "d_hirajoshi",
    pulseColorHex: "#F48FB1",
  },
  kaleidoscope: {
    id: "kaleidoscope",
    isSignature: true,
    badgeEn: "Prismatic Vortex",
    badgeVi: "Xoáy Kính Vạn Hoa",
    envInteractionEn: "Pitch shifts mandala refraction hues & kicks crystal spin",
    envInteractionVi: "Cao độ nốt xoay vòng lăng kính & đổi sắc quang phổ",
    musicalIdentityEn: "Experimental FM prism shimmer & stereo micro-arpeggios",
    musicalIdentityVi: "Âm FM thử nghiệm lấp lánh & hòa âm dịch pha đa chiều",
    physicsSummaryEn: "Subtle harmonic vortex curl around center symmetry axis",
    physicsSummaryVi: "Lực xoáy điều hòa nhẹ quanh tâm đối xứng vạn hoa",
    gravityScale: 0.94,
    restitutionScale: 1.06,
    dragScale: 1.0,
    signatureScale: "f_lydian",
    pulseColorHex: "#48F0E8",
  },
  last_orbit: {
    id: "last_orbit",
    isSignature: true,
    badgeEn: "Orbital Micro-G",
    badgeVi: "Vi Trọng Lực Quỹ Đạo",
    envInteractionEn: "Impacts stir zero-G hull debris & sweep emergency beacons",
    envInteractionVi: "Va chạm lay động mảnh vỡ không trọng lực & quét đèn tín hiệu",
    musicalIdentityEn: "Ambient space pads, sci-fi sonar pulses & deep atmospheric tail",
    musicalIdentityVi: "Synth pad không gian, xung sonar điện tử & âm vang sâu",
    physicsSummaryEn: "0.54x orbital low-gravity for sweeping cinematic arcs",
    physicsSummaryVi: "Trọng lực thấp 0.54x tạo quỹ đạo vòng cung mượt dài",
    gravityScale: 0.54,
    restitutionScale: 0.96,
    dragScale: 1.0,
    signatureScale: "a_minor9",
    pulseColorHex: "#5BC8FF",
  },
  candy_dimension: {
    id: "candy_dimension",
    isSignature: true,
    badgeEn: "Sugar-Spring Bounce",
    badgeVi: "Đàn Hồi Kẹo Ngọt",
    envInteractionEn: "Bounces squash giant gumdrops & pop pastel sugar confetti",
    envInteractionVi: "Nhịp nảy làm kẹo dẻo nhún nhảy & tung hoa giấy pastel",
    musicalIdentityEn: "Sparkling music box octaves, toy mallets & playful grace notes",
    musicalIdentityVi: "Hộp nhạc lấp lánh, dùi gõ đồ chơi & nốt láy tinh nghịch",
    physicsSummaryEn: "1.18x super-bouncy elasticity & joyful trampoline lift",
    physicsSummaryVi: "Độ đàn hồi siêu nảy 1.18x & lực bật kẹo dẻo vui nhộn",
    gravityScale: 0.96,
    restitutionScale: 1.18,
    dragScale: 1.0,
    signatureScale: "c_pentatonic",
    pulseColorHex: "#FF78B4",
  },
};

export function getWorldMechanic(id: BackgroundThemeId): WorldMechanicProfile {
  const found = WORLD_MECHANIC_PROFILES[id];
  if (found) return found;
  return { id, ...DEFAULT_PROFILE };
}

/**
 * Pure deterministic per-tick environmental force for a marble in a given world.
 * Only active when `enabled` is true (always safe & bounded; zero NaN risk).
 */
export function computeWorldFieldForce(
  worldId: BackgroundThemeId,
  x: number,
  y: number,
  vx: number,
  vy: number,
  beatClock: number,
  pulseEnergy: number,
  enabled: boolean
): WorldFieldForce {
  if (!enabled) {
    return { ax: 0, ay: 0, bounceBoost: 0 };
  }

  switch (worldId) {
    case "neon_afterglow": {
      // Two horizontal synthwave light-rail slipstream bands at y ~ 230 and y ~ 430
      const band1 = Math.exp(-Math.pow((y - 230) / 56, 2));
      const band2 = Math.exp(-Math.pow((y - 430) / 56, 2));
      const dir = vx >= 0 ? 1 : -1;
      const surge = 1 + pulseEnergy * 0.55;
      const ax = (band1 * 92 + band2 * 110) * dir * surge;
      return { ax, ay: -band2 * 24, bounceBoost: 14 };
    }

    case "clockwork_garden": {
      // Rhythmic horizontal pendulum sway locked to musical beatClock
      const phase = beatClock * Math.PI * 0.5;
      const sway = Math.sin(phase) * 72;
      // Subtle escapement micro-pulse on quarter-beat ticks
      const tickFrac = beatClock - Math.floor(beatClock);
      const tickKick = tickFrac < 0.08 ? -18 : 0;
      return { ax: sway, ay: tickKick, bounceBoost: 8 };
    }

    case "floating_kyoto": {
      // Serene rising thermal updraft ribbons in the lower half of the garden
      const lowerWeight = Math.max(0, Math.min(1, (y - 240) / 340));
      const breezeX = Math.sin(beatClock * 0.55 + y * 0.012) * 34;
      const liftY = -lowerWeight * (58 + pulseEnergy * 32);
      return { ax: breezeX, ay: liftY, bounceBoost: 0 };
    }

    case "kaleidoscope": {
      // Gentle swirling harmonic vortex around stage center (500, 320)
      const dx = x - 500;
      const dy = y - 320;
      const dist = Math.hypot(dx, dy);
      if (dist < 16) return { ax: 0, ay: 0, bounceBoost: 12 };
      const ringFactor = Math.exp(-Math.pow((dist - 190) / 140, 2));
      const dir = Math.sin(beatClock * 0.25) >= 0 ? 1 : -1;
      // Tangential swirl vector (-dy, dx) / dist
      const swirl = (78 + pulseEnergy * 40) * ringFactor * dir;
      const ax = (-dy / dist) * swirl;
      const ay = (dx / dist) * swirl * 0.65;
      return { ax, ay, bounceBoost: 16 };
    }

    case "last_orbit": {
      // Subtle sinusoidal micro-gravity orbital drift + gentle edge containment
      const driftX = Math.cos(beatClock * 0.35 + y * 0.008) * 18;
      const centerPullX = (500 - x) * 0.045;
      const airDampY = vy > 280 ? -(vy - 280) * 0.18 : 0;
      return { ax: driftX + centerPullX, ay: airDampY, bounceBoost: 0 };
    }

    case "candy_dimension": {
      // Playful bouncy upward cushion near lower sweet zone
      const cushion = y > 440 ? -((y - 440) / 180) * 85 : 0;
      return { ax: 0, ay: cushion, bounceBoost: 38 };
    }

    default:
      return { ax: 0, ay: 0, bounceBoost: 0 };
  }
}

/**
 * Pure musical interaction planner for a bar collision in a given world.
 * Keeps all core instruments intact while layering world-signature timbres & harmonic responses.
 */
export function planWorldMusicalAccents(
  worldId: BackgroundThemeId,
  material: MaterialType,
  baseFreq: number,
  velocity: number,
  scaleId: ScaleId,
  hitSerial: number
): WorldAudioAccent[] {
  const safeFreq = Math.max(55, Math.min(3600, baseFreq));
  const vel = Math.max(0.18, Math.min(1, velocity));
  const scale = SCALES[scaleId] ?? SCALES.c_pentatonic;
  const pickScaleFreq = (offset: number) => {
    const idx = ((hitSerial + offset) % scale.length + scale.length) % scale.length;
    return midiToFreq(scale[idx]);
  };

  switch (worldId) {
    case "neon_afterglow": {
      // Synthwave: electronic sub-bass anchor on bass bars + shimmering 5th/octave synth arpeggio
      const accents: WorldAudioAccent[] = [];
      if (material === "bass") {
        accents.push({
          voice: "subBass",
          freq: Math.max(48, safeFreq * 0.5),
          velocity: vel * 0.72,
          delaySec: 0,
          duration: 0.42,
          panOffset: 0,
        });
      } else {
        accents.push({
          voice: "synthLead",
          freq: Math.min(2400, safeFreq * 1.498), // perfect 5th synth arp
          velocity: vel * 0.34,
          delaySec: 0.065,
          duration: 0.28,
          panOffset: hitSerial % 2 === 0 ? 0.18 : -0.18,
        });
      }
      return accents;
    }

    case "clockwork_garden": {
      // Steampunk: mechanical escapement click + warm tubular brass bell harmonic
      return [
        {
          voice: "clockworkBell",
          freq: Math.min(2200, safeFreq * (material === "bass" ? 2 : 1)),
          velocity: vel * 0.58,
          delaySec: 0,
          duration: 0.48,
          panOffset: 0.08 * (hitSerial % 2 === 0 ? 1 : -1),
        },
      ];
    }

    case "floating_kyoto": {
      // Zen Fantasy: Koto string pluck + delicate high wind-chime flutter on resonant hits
      const accents: WorldAudioAccent[] = [
        {
          voice: "kotoPluck",
          freq: safeFreq,
          velocity: vel * 0.62,
          delaySec: 0.008,
          duration: 0.55,
          panOffset: 0,
        },
      ];
      if (vel > 0.42) {
        accents.push({
          voice: "windChime",
          freq: Math.min(3200, pickScaleFreq(4) * 2),
          velocity: vel * 0.32,
          delaySec: 0.09,
          duration: 0.65,
          panOffset: hitSerial % 2 === 0 ? 0.25 : -0.25,
        });
      }
      return accents;
    }

    case "kaleidoscope": {
      // Psychedelic Geometric: experimental FM prism shimmer + mirrored stereo reply
      const ratio = hitSerial % 3 === 0 ? 1.5 : hitSerial % 3 === 1 ? 1.25 : 2.0;
      return [
        {
          voice: "kaleidoFM",
          freq: Math.min(2800, safeFreq * ratio),
          velocity: vel * 0.44,
          delaySec: 0.035,
          duration: 0.42,
          panOffset: -0.32,
        },
        {
          voice: "kaleidoFM",
          freq: Math.min(3000, pickScaleFreq(3) * 1.5),
          velocity: vel * 0.26,
          delaySec: 0.11,
          duration: 0.35,
          panOffset: 0.32,
        },
      ];
    }

    case "last_orbit": {
      // Sci-Fi Space Station: atmospheric ambient pad swell + sparse telemetry pulse
      return [
        {
          voice: "orbitalPad",
          freq: Math.max(98, safeFreq * 0.5),
          velocity: vel * 0.48,
          delaySec: 0.015,
          duration: 0.95,
          panOffset: 0,
        },
      ];
    }

    case "candy_dimension": {
      // Toy World: playful music box sparkle + cheerful staccato toy-mallet grace note
      return [
        {
          voice: "toyMallet",
          freq: Math.min(2600, safeFreq * 2),
          velocity: vel * 0.52,
          delaySec: 0,
          duration: 0.22,
          panOffset: 0.12,
        },
        {
          voice: "musicBox",
          freq: Math.min(3100, pickScaleFreq(2) * 2),
          velocity: vel * 0.38,
          delaySec: 0.075,
          duration: 0.38,
          panOffset: -0.18,
        },
      ];
    }

    default:
      return [];
  }
}
