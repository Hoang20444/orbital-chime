import type { BackgroundThemeId } from "../backgroundThemes.ts";

export interface WorldAtmosphereSpec {
  /** Normalized world-space direction pointing TOWARD the world's primary light/sun */
  sunDirection: [number, number, number];
  /** Horizon-matched aerial perspective fog color */
  fogHex: number;
  /** FogExp2 density calibrated so foreground bars (z=0) stay razor-sharp while far diorama recedes */
  fogDensity: number;
  /** Subtle AgX exposure compensation multiplier */
  agxExposureScale: number;
  /** Optional crepuscular sky-ray configuration (3d-sky-rays) */
  skyRays?: {
    colorHex: number;
    intensity: number;
    /** Projected sun UV hint in NDC-ish world direction */
    density: number;
    decay: number;
  };
}

const DEFAULT_ATMO: WorldAtmosphereSpec = {
  sunDirection: [-0.28, 0.46, 0.84],
  fogHex: 0x161b2e,
  fogDensity: 0.00024,
  agxExposureScale: 1.06,
};

const WORLD_ATMOSPHERES: Partial<Record<BackgroundThemeId, WorldAtmosphereSpec>> = {
  sakura_sanctuary: {
    sunDirection: [0.38, 0.52, 0.76],
    fogHex: 0xeadde2,
    fogDensity: 0.00032,
    agxExposureScale: 1.04,
    skyRays: {
      colorHex: 0xffe8d2,
      intensity: 0.22,
      density: 0.86,
      decay: 0.94,
    },
  },
  vinyl_memories: {
    sunDirection: [-0.14, 0.58, 0.80],
    fogHex: 0x281e1a,
    fogDensity: 0.00028,
    agxExposureScale: 1.08,
  },
  abyssal_bloom: {
    sunDirection: [0.22, 0.62, 0.75],
    fogHex: 0x051828,
    fogDensity: 0.00048,
    agxExposureScale: 1.12,
  },
  solstice_desert: {
    sunDirection: [0.46, 0.28, 0.84],
    fogHex: 0xdc986c,
    fogDensity: 0.00034,
    agxExposureScale: 1.05,
    skyRays: {
      colorHex: 0xffc478,
      intensity: 0.34,
      density: 0.92,
      decay: 0.95,
    },
  },
  winter_letter: {
    sunDirection: [-0.35, 0.48, 0.80],
    fogHex: 0xcfdce8,
    fogDensity: 0.00034,
    agxExposureScale: 1.02,
  },
  glass_cathedral: {
    sunDirection: [0.06, 0.44, 0.89],
    fogHex: 0x181328,
    fogDensity: 0.00036,
    agxExposureScale: 1.10,
    skyRays: {
      colorHex: 0xf4c8ff,
      intensity: 0.36,
      density: 0.94,
      decay: 0.955,
    },
  },
  cloud_kingdom: {
    sunDirection: [0.36, 0.56, 0.74],
    fogHex: 0xe6e8f6,
    fogDensity: 0.00030,
    agxExposureScale: 1.02,
    skyRays: {
      colorHex: 0xfff0d4,
      intensity: 0.30,
      density: 0.90,
      decay: 0.95,
    },
  },
  pixel_paradise: {
    sunDirection: [-0.25, 0.55, 0.79],
    fogHex: 0x243458,
    fogDensity: 0.00018,
    agxExposureScale: 1.06,
  },
  amber_forest: {
    sunDirection: [-0.42, 0.48, 0.77],
    fogHex: 0x3b2012,
    fogDensity: 0.00042,
    agxExposureScale: 1.08,
    skyRays: {
      colorHex: 0xffc266,
      intensity: 0.42,
      density: 0.96,
      decay: 0.955,
    },
  },
  celestial_observatory: {
    sunDirection: [0.42, 0.22, 0.88],
    fogHex: 0x0e1326,
    fogDensity: 0.00028,
    agxExposureScale: 1.10,
  },
  paper_dreams: {
    sunDirection: [0.46, 0.46, 0.76],
    fogHex: 0xefe5d4,
    fogDensity: 0.00022,
    agxExposureScale: 1.02,
  },
  golden_reverie: {
    sunDirection: [0.12, 0.38, 0.91],
    fogHex: 0x0c241e,
    fogDensity: 0.00034,
    agxExposureScale: 1.08,
    skyRays: {
      colorHex: 0xffe096,
      intensity: 0.32,
      density: 0.92,
      decay: 0.95,
    },
  },
  upside_down_city: {
    sunDirection: [-0.32, -0.34, 0.88],
    fogHex: 0x1d2638,
    fogDensity: 0.00040,
    agxExposureScale: 1.08,
  },
  liquid_world: {
    sunDirection: [-0.22, 0.48, 0.85],
    fogHex: 0x142230,
    fogDensity: 0.00026,
    agxExposureScale: 1.08,
  },
  mushroom_valley: {
    sunDirection: [-0.24, 0.52, 0.82],
    fogHex: 0x16122c,
    fogDensity: 0.00038,
    agxExposureScale: 1.09,
  },
  ink_horizon: {
    sunDirection: [0.32, 0.44, 0.84],
    fogHex: 0xe6dfd0,
    fogDensity: 0.00028,
    agxExposureScale: 1.02,
  },
  neon_afterglow: {
    sunDirection: [0.0, 0.24, 0.97],
    fogHex: 0x160b28,
    fogDensity: 0.00044,
    agxExposureScale: 1.12,
  },
  clockwork_garden: {
    sunDirection: [-0.34, 0.44, 0.83],
    fogHex: 0x1e1812,
    fogDensity: 0.00036,
    agxExposureScale: 1.08,
  },
  floating_kyoto: {
    sunDirection: [0.34, 0.36, 0.87],
    fogHex: 0x26213c,
    fogDensity: 0.00038,
    agxExposureScale: 1.08,
    skyRays: {
      colorHex: 0xffcfa0,
      intensity: 0.24,
      density: 0.88,
      decay: 0.945,
    },
  },
  kaleidoscope: {
    sunDirection: [0.0, 0.42, 0.91],
    fogHex: 0x141028,
    fogDensity: 0.00022,
    agxExposureScale: 1.10,
  },
  last_orbit: {
    sunDirection: [0.56, 0.34, 0.76],
    fogHex: 0x060914,
    fogDensity: 0.00016,
    agxExposureScale: 1.12,
  },
  candy_dimension: {
    sunDirection: [-0.26, 0.56, 0.79],
    fogHex: 0xf4dce8,
    fogDensity: 0.00024,
    agxExposureScale: 1.02,
  },
};

export function getWorldAtmosphereSpec(id: BackgroundThemeId): WorldAtmosphereSpec {
  return WORLD_ATMOSPHERES[id] ?? DEFAULT_ATMO;
}
