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
  gallery_warm_plaster: {
    sunDirection: [-0.26, 0.32, 0.91],
    fogHex: 0xc8c3b9,
    fogDensity: 0.00005,
    agxExposureScale: 1.0,
  },
  studio_slate_wall: {
    sunDirection: [-0.20, 0.28, 0.94],
    fogHex: 0x6f8198,
    fogDensity: 0.00006,
    agxExposureScale: 1.04,
  },
  sakura_sanctuary: {
    sunDirection: [0.38, 0.52, 0.76],
    fogHex: 0xe4ccd6,
    fogDensity: 0.00028,
    agxExposureScale: 1.0,
    skyRays: {
      colorHex: 0xffe6ee,
      intensity: 0.16,
      density: 0.86,
      decay: 0.94,
    },
  },
  vinyl_memories: {
    sunDirection: [-0.14, 0.58, 0.80],
    fogHex: 0x221611,
    fogDensity: 0.00034,
    agxExposureScale: 1.08,
  },
  abyssal_bloom: {
    sunDirection: [0.22, 0.62, 0.75],
    fogHex: 0x061624,
    fogDensity: 0.00046,
    agxExposureScale: 1.10,
  },
  solstice_desert: {
    sunDirection: [0.46, 0.28, 0.84],
    fogHex: 0xb6745a,
    fogDensity: 0.00030,
    agxExposureScale: 1.02,
    skyRays: {
      colorHex: 0xffd2a4,
      intensity: 0.20,
      density: 0.90,
      decay: 0.95,
    },
  },
  winter_letter: {
    sunDirection: [-0.35, 0.48, 0.80],
    fogHex: 0xc6d5e7,
    fogDensity: 0.00028,
    agxExposureScale: 1.0,
  },
  glass_cathedral: {
    sunDirection: [0.06, 0.44, 0.89],
    fogHex: 0x171326,
    fogDensity: 0.00038,
    agxExposureScale: 1.08,
    skyRays: {
      colorHex: 0xcab0d8,
      intensity: 0.22,
      density: 0.92,
      decay: 0.955,
    },
  },
  cloud_kingdom: {
    sunDirection: [0.36, 0.56, 0.74],
    fogHex: 0xe3deea,
    fogDensity: 0.00028,
    agxExposureScale: 1.0,
    skyRays: {
      colorHex: 0xfff2e4,
      intensity: 0.16,
      density: 0.88,
      decay: 0.95,
    },
  },
  pixel_paradise: {
    sunDirection: [-0.25, 0.55, 0.79],
    fogHex: 0x8aa8c2,
    fogDensity: 0.00026,
    agxExposureScale: 1.02,
  },
  amber_forest: {
    sunDirection: [-0.42, 0.48, 0.77],
    fogHex: 0x2e1b10,
    fogDensity: 0.00042,
    agxExposureScale: 1.07,
    skyRays: {
      colorHex: 0xdca862,
      intensity: 0.24,
      density: 0.94,
      decay: 0.955,
    },
  },
  celestial_observatory: {
    sunDirection: [0.42, 0.22, 0.88],
    fogHex: 0x0e1428,
    fogDensity: 0.00032,
    agxExposureScale: 1.09,
  },
  paper_dreams: {
    sunDirection: [0.46, 0.46, 0.76],
    fogHex: 0xe2d3c2,
    fogDensity: 0.00026,
    agxExposureScale: 1.0,
  },
  golden_reverie: {
    sunDirection: [0.12, 0.38, 0.91],
    fogHex: 0x0c221c,
    fogDensity: 0.00036,
    agxExposureScale: 1.07,
    skyRays: {
      colorHex: 0xdcc284,
      intensity: 0.20,
      density: 0.90,
      decay: 0.95,
    },
  },
  upside_down_city: {
    sunDirection: [-0.32, -0.34, 0.88],
    fogHex: 0x3b4e68,
    fogDensity: 0.00034,
    agxExposureScale: 1.04,
  },
  liquid_world: {
    sunDirection: [-0.22, 0.48, 0.85],
    fogHex: 0x5c6f88,
    fogDensity: 0.00028,
    agxExposureScale: 1.02,
  },
  mushroom_valley: {
    sunDirection: [-0.24, 0.52, 0.82],
    fogHex: 0x151328,
    fogDensity: 0.00040,
    agxExposureScale: 1.08,
  },
  ink_horizon: {
    sunDirection: [0.32, 0.44, 0.84],
    fogHex: 0xdcd7cd,
    fogDensity: 0.00026,
    agxExposureScale: 1.0,
  },
  neon_afterglow: {
    sunDirection: [0.0, 0.24, 0.97],
    fogHex: 0x161026,
    fogDensity: 0.00042,
    agxExposureScale: 1.09,
  },
  clockwork_garden: {
    sunDirection: [-0.34, 0.44, 0.83],
    fogHex: 0x201812,
    fogDensity: 0.00038,
    agxExposureScale: 1.07,
  },
  floating_kyoto: {
    sunDirection: [0.34, 0.36, 0.87],
    fogHex: 0x7a566a,
    fogDensity: 0.00032,
    agxExposureScale: 1.03,
    skyRays: {
      colorHex: 0xf4c8b8,
      intensity: 0.18,
      density: 0.88,
      decay: 0.945,
    },
  },
  kaleidoscope: {
    sunDirection: [0.0, 0.42, 0.91],
    fogHex: 0x151128,
    fogDensity: 0.00032,
    agxExposureScale: 1.08,
  },
  last_orbit: {
    sunDirection: [0.56, 0.34, 0.76],
    fogHex: 0x070b16,
    fogDensity: 0.00022,
    agxExposureScale: 1.10,
  },
  candy_dimension: {
    sunDirection: [-0.26, 0.56, 0.79],
    fogHex: 0xe3d2e0,
    fogDensity: 0.00028,
    agxExposureScale: 1.0,
  },
};

export function getWorldAtmosphereSpec(id: BackgroundThemeId): WorldAtmosphereSpec {
  return WORLD_ATMOSPHERES[id] ?? DEFAULT_ATMO;
}
