export type BackgroundThemeId =
  | "dreamy_midnight"
  | "lavender_dreams"
  | "moonlit_ocean"
  | "warm_dusk"
  | "cloud_drift"
  | "rainy_reverie"
  | "starlit_garden"
  | "minimal_noir";

export type BackdropMotif =
  | "moonlight_mist"
  | "ethereal_silk"
  | "ocean_caustics"
  | "sunset_horizon"
  | "layered_clouds"
  | "rain_streaks"
  | "botanical_silhouettes"
  | "studio_grain";

export type ParticleMode =
  | "dust"
  | "bubbles"
  | "cloud_wind"
  | "rain"
  | "fireflies"
  | "minimal";

export interface GradientStop {
  offset: number;
  color: string;
}

export interface AmbientPoolSpec {
  nx: number;
  ny: number;
  radiusScale: number;
  rgb: string;
  alpha: number;
}

export interface VeilLayer3D {
  x: number;
  y: number;
  z: number;
  w: number;
  h: number;
  colorHex: number;
  opacity: number;
}

export interface ThemeLightingConfig {
  hemiSkyHex: number;
  hemiGroundHex: number;
  hemiIntensity: number;
  sunHex: number;
  sunIntensity: number;
  rimHex: number;
  rimIntensity: number;
  warmHex: number;
  warmIntensity: number;
  shadowHex: number;
  shadowOpacity: number;
  exposure: number;
  wallSpillOpacityScale: number;
}

export interface ThemeParticleConfig {
  mode: ParticleMode;
  count3d: number;
  count2d: number;
  primaryHex: number;
  primaryRgb: string;
  secondaryRgb: string;
  size3d: number;
  opacity3d: number;
  opacity2d: number;
  velX: [number, number];
  velY: [number, number];
}

export interface BackgroundThemeConfig {
  id: BackgroundThemeId;
  number: string;
  nameEn: string;
  nameVi: string;
  taglineEn: string;
  taglineVi: string;
  descriptionEn: string;
  descriptionVi: string;
  accentHex: string;
  swatches: [string, string, string, string];
  gradient: {
    x0: number;
    y0: number;
    x1: number;
    y1: number;
    stops: GradientStop[];
  };
  ambientPools: AmbientPoolSpec[];
  motif: BackdropMotif;
  motifPrimaryRgba: string;
  motifSecondaryRgba: string;
  veil2dStops: [string, string, string];
  veils3d: VeilLayer3D[];
  driftSpeed: number;
  driftAmpMultiplier: number;
  particles: ThemeParticleConfig;
  vignette: {
    midRgba: string;
    edgeRgba: string;
    innerRadiusRatio: number;
  };
  lighting: ThemeLightingConfig;
}

export const DEFAULT_BACKGROUND_THEME_ID: BackgroundThemeId = "dreamy_midnight";

export const BACKGROUND_THEMES: readonly BackgroundThemeConfig[] = [
  {
    id: "dreamy_midnight",
    number: "01",
    nameEn: "Dreamy Midnight",
    nameVi: "Đêm Mơ Huyền Ảo",
    taglineEn: "Deep navy · Smoky violet",
    taglineVi: "Xanh đêm · Tím khói",
    descriptionEn:
      "Deep navy fading into smoky violet haze with diffused moonlight and quiet floating dust.",
    descriptionVi:
      "Nền xanh đêm chuyển mượt sang sương tím khói, ánh trăng dịu nhẹ và bụi sáng trôi lơ lửng.",
    accentHex: "#C5A77C",
    swatches: ["#111522", "#191E30", "#45415D", "#C5A77C"],
    gradient: {
      x0: 0,
      y0: 0,
      x1: 0.16,
      y1: 1,
      stops: [
        { offset: 0, color: "#111522" },
        { offset: 0.32, color: "#191E30" },
        { offset: 0.62, color: "#292F47" },
        { offset: 0.84, color: "#373450" },
        { offset: 1, color: "#161B2C" },
      ],
    },
    ambientPools: [
      { nx: 0.24, ny: 0.26, radiusScale: 0.56, rgb: "113, 132, 154", alpha: 0.14 },
      { nx: 0.72, ny: 0.34, radiusScale: 0.54, rgb: "137, 129, 159", alpha: 0.13 },
      { nx: 0.48, ny: 0.72, radiusScale: 0.64, rgb: "69, 65, 93", alpha: 0.22 },
      { nx: 0.62, ny: 0.52, radiusScale: 0.45, rgb: "137, 129, 159", alpha: 0.08 },
    ],
    motif: "moonlight_mist",
    motifPrimaryRgba: "rgba(137, 129, 159, 0.10)",
    motifSecondaryRgba: "rgba(197, 167, 124, 0.06)",
    veil2dStops: [
      "rgba(41, 47, 71, 0)",
      "rgba(69, 65, 93, 0.14)",
      "rgba(17, 21, 34, 0)",
    ],
    veils3d: [
      { x: -340, y: 180, z: -48, w: 1200, h: 980, colorHex: 0x71849a, opacity: 0.15 },
      { x: 360, y: -120, z: -44, w: 1280, h: 1020, colorHex: 0x89819f, opacity: 0.14 },
      { x: -60, y: -260, z: -52, w: 1450, h: 1100, colorHex: 0x45415d, opacity: 0.28 },
      { x: 240, y: 260, z: -38, w: 1080, h: 860, colorHex: 0x292f47, opacity: 0.28 },
      { x: -280, y: -160, z: -34, w: 960, h: 780, colorHex: 0x89819f, opacity: 0.1 },
      { x: 80, y: 40, z: -28, w: 1150, h: 880, colorHex: 0x71849a, opacity: 0.08 },
      { x: 0, y: -320, z: -24, w: 1300, h: 920, colorHex: 0x45415d, opacity: 0.14 },
    ],
    driftSpeed: 1.0,
    driftAmpMultiplier: 1.0,
    particles: {
      mode: "dust",
      count3d: 42,
      count2d: 34,
      primaryHex: 0xd4ced1,
      primaryRgb: "212, 206, 209",
      secondaryRgb: "137, 129, 159",
      size3d: 2.6,
      opacity3d: 0.16,
      opacity2d: 0.14,
      velX: [-1.6, 1.6],
      velY: [1.4, 4.2],
    },
    vignette: {
      midRgba: "rgba(12, 15, 26, 0.12)",
      edgeRgba: "rgba(10, 12, 22, 0.38)",
      innerRadiusRatio: 0.4,
    },
    lighting: {
      hemiSkyHex: 0x89819f,
      hemiGroundHex: 0x151928,
      hemiIntensity: 0.72,
      sunHex: 0xdcd6e2,
      sunIntensity: 0.86,
      rimHex: 0x71849a,
      rimIntensity: 0.38,
      warmHex: 0xc5a77c,
      warmIntensity: 0.22,
      shadowHex: 0x0b0e1a,
      shadowOpacity: 0.24,
      exposure: 0.98,
      wallSpillOpacityScale: 1.0,
    },
  },

  {
    id: "lavender_dreams",
    number: "02",
    nameEn: "Lavender Dreams",
    nameVi: "Giấc Mơ Oải Hương",
    taglineEn: "Smoky purple · Ethereal silk",
    taglineVi: "Tím khói · Lụa huyền ảo",
    descriptionEn:
      "Velvet plum twilight laced with flowing wisteria silk ribbons and soft amethyst light.",
    descriptionVi:
      "Ánh tím oải hương trầm lắng cùng những dải lụa sương mềm mại uốn lượn trong đêm.",
    accentHex: "#C7B2E6",
    swatches: ["#171226", "#261E3C", "#4E3E6B", "#C7B2E6"],
    gradient: {
      x0: 0.08,
      y0: 0,
      x1: 0.92,
      y1: 1,
      stops: [
        { offset: 0, color: "#171226" },
        { offset: 0.3, color: "#261E3C" },
        { offset: 0.62, color: "#3B2F57" },
        { offset: 0.85, color: "#4E3E6B" },
        { offset: 1, color: "#1B152D" },
      ],
    },
    ambientPools: [
      { nx: 0.3, ny: 0.28, radiusScale: 0.58, rgb: "167, 150, 201", alpha: 0.16 },
      { nx: 0.74, ny: 0.58, radiusScale: 0.6, rgb: "136, 110, 178", alpha: 0.18 },
      { nx: 0.5, ny: 0.45, radiusScale: 0.48, rgb: "199, 178, 230", alpha: 0.09 },
    ],
    motif: "ethereal_silk",
    motifPrimaryRgba: "rgba(199, 178, 230, 0.14)",
    motifSecondaryRgba: "rgba(137, 118, 184, 0.11)",
    veil2dStops: [
      "rgba(59, 47, 87, 0)",
      "rgba(137, 118, 184, 0.16)",
      "rgba(23, 18, 38, 0)",
    ],
    veils3d: [
      { x: -300, y: 200, z: -48, w: 1320, h: 920, colorHex: 0x9b88c4, opacity: 0.18 },
      { x: 340, y: -110, z: -44, w: 1260, h: 980, colorHex: 0x6b5694, opacity: 0.2 },
      { x: -40, y: -220, z: -50, w: 1450, h: 1050, colorHex: 0x4e3e6b, opacity: 0.28 },
      { x: 220, y: 240, z: -36, w: 1080, h: 860, colorHex: 0x3b2f57, opacity: 0.26 },
      { x: -240, y: -150, z: -32, w: 980, h: 780, colorHex: 0xa796c9, opacity: 0.12 },
      { x: 90, y: 70, z: -26, w: 1120, h: 860, colorHex: 0x7e68a6, opacity: 0.1 },
      { x: -80, y: -300, z: -22, w: 1220, h: 860, colorHex: 0x5c4980, opacity: 0.14 },
    ],
    driftSpeed: 1.15,
    driftAmpMultiplier: 1.25,
    particles: {
      mode: "dust",
      count3d: 46,
      count2d: 36,
      primaryHex: 0xe6dcf2,
      primaryRgb: "230, 220, 242",
      secondaryRgb: "167, 150, 201",
      size3d: 2.8,
      opacity3d: 0.18,
      opacity2d: 0.15,
      velX: [-1.8, 1.8],
      velY: [1.6, 4.4],
    },
    vignette: {
      midRgba: "rgba(18, 13, 30, 0.12)",
      edgeRgba: "rgba(14, 10, 24, 0.40)",
      innerRadiusRatio: 0.39,
    },
    lighting: {
      hemiSkyHex: 0xa796c9,
      hemiGroundHex: 0x191329,
      hemiIntensity: 0.75,
      sunHex: 0xe6dcf2,
      sunIntensity: 0.84,
      rimHex: 0x8976b8,
      rimIntensity: 0.4,
      warmHex: 0xd4c2e0,
      warmIntensity: 0.2,
      shadowHex: 0x120d22,
      shadowOpacity: 0.24,
      exposure: 0.99,
      wallSpillOpacityScale: 1.05,
    },
  },

  {
    id: "moonlit_ocean",
    number: "03",
    nameEn: "Moonlit Ocean",
    nameVi: "Đại Dương Ánh Trăng",
    taglineEn: "Deep ocean blue · Water shimmer",
    taglineVi: "Xanh biển sâu · Gợn sáng trăng",
    descriptionEn:
      "Calm pelagic navy depths with silvery moonlight reflections and slow ascending sea-mist pearls.",
    descriptionVi:
      "Lòng biển đêm tĩnh lặng phản chiếu vệt trăng bạc cùng những gợn sóng và bọt sương dịu mắt.",
    accentHex: "#8DB6CE",
    swatches: ["#0B1726", "#112438", "#21425E", "#8DB6CE"],
    gradient: {
      x0: 0,
      y0: 0,
      x1: 0,
      y1: 1,
      stops: [
        { offset: 0, color: "#0B1726" },
        { offset: 0.28, color: "#112438" },
        { offset: 0.58, color: "#1A354E" },
        { offset: 0.82, color: "#21425E" },
        { offset: 1, color: "#0D1B2B" },
      ],
    },
    ambientPools: [
      { nx: 0.5, ny: 0.22, radiusScale: 0.54, rgb: "141, 182, 206", alpha: 0.16 },
      { nx: 0.26, ny: 0.56, radiusScale: 0.52, rgb: "62, 110, 146", alpha: 0.16 },
      { nx: 0.74, ny: 0.68, radiusScale: 0.56, rgb: "88, 134, 168", alpha: 0.14 },
    ],
    motif: "ocean_caustics",
    motifPrimaryRgba: "rgba(182, 212, 232, 0.12)",
    motifSecondaryRgba: "rgba(110, 158, 192, 0.10)",
    veil2dStops: [
      "rgba(17, 36, 56, 0)",
      "rgba(42, 82, 114, 0.16)",
      "rgba(11, 23, 38, 0)",
    ],
    veils3d: [
      { x: 0, y: 240, z: -46, w: 1480, h: 780, colorHex: 0x6f9ec0, opacity: 0.15 },
      { x: -340, y: -60, z: -42, w: 1200, h: 880, colorHex: 0x2f5a7d, opacity: 0.24 },
      { x: 340, y: -180, z: -48, w: 1280, h: 920, colorHex: 0x224666, opacity: 0.26 },
      { x: 40, y: -280, z: -36, w: 1380, h: 820, colorHex: 0x1b3752, opacity: 0.24 },
      { x: -200, y: 120, z: -30, w: 1080, h: 740, colorHex: 0x7aa4c4, opacity: 0.1 },
      { x: 220, y: 80, z: -26, w: 1020, h: 720, colorHex: 0x5682a4, opacity: 0.1 },
      { x: 0, y: -140, z: -22, w: 1280, h: 820, colorHex: 0x3b678a, opacity: 0.14 },
    ],
    driftSpeed: 0.85,
    driftAmpMultiplier: 1.3,
    particles: {
      mode: "bubbles",
      count3d: 40,
      count2d: 32,
      primaryHex: 0xcbe0ee,
      primaryRgb: "203, 224, 238",
      secondaryRgb: "123, 164, 199",
      size3d: 2.9,
      opacity3d: 0.16,
      opacity2d: 0.14,
      velX: [-2.2, 2.2],
      velY: [2.4, 5.4],
    },
    vignette: {
      midRgba: "rgba(9, 20, 34, 0.12)",
      edgeRgba: "rgba(7, 15, 26, 0.42)",
      innerRadiusRatio: 0.4,
    },
    lighting: {
      hemiSkyHex: 0x7ba4c7,
      hemiGroundHex: 0x0c1929,
      hemiIntensity: 0.72,
      sunHex: 0xd8eaf6,
      sunIntensity: 0.88,
      rimHex: 0x628fb3,
      rimIntensity: 0.42,
      warmHex: 0xb8cddb,
      warmIntensity: 0.16,
      shadowHex: 0x07111c,
      shadowOpacity: 0.26,
      exposure: 0.98,
      wallSpillOpacityScale: 0.96,
    },
  },

  {
    id: "warm_dusk",
    number: "04",
    nameEn: "Warm Dusk",
    nameVi: "Hoàng Hôn Trầm Ấm",
    taglineEn: "Muted amber · Warm slate",
    taglineVi: "Hổ phách dịu · Xám xanh ấm",
    descriptionEn:
      "Twilight navy melting into dusty bronze, terracotta-amber afterglow and distant dusk ridges.",
    descriptionVi:
      "Chân trời chạng vạng với sắc hổ phách dịu, nâu khói và nền xanh xám ấm áp thư thái.",
    accentHex: "#D4A373",
    swatches: ["#171C2D", "#433230", "#5E4233", "#D4A373"],
    gradient: {
      x0: 0,
      y0: 0,
      x1: 0.08,
      y1: 1,
      stops: [
        { offset: 0, color: "#171C2D" },
        { offset: 0.34, color: "#292336" },
        { offset: 0.64, color: "#433230" },
        { offset: 0.86, color: "#5E4233" },
        { offset: 1, color: "#241A1B" },
      ],
    },
    ambientPools: [
      { nx: 0.5, ny: 0.74, radiusScale: 0.64, rgb: "184, 130, 88", alpha: 0.2 },
      { nx: 0.24, ny: 0.34, radiusScale: 0.52, rgb: "120, 114, 146", alpha: 0.13 },
      { nx: 0.76, ny: 0.56, radiusScale: 0.52, rgb: "162, 112, 82", alpha: 0.15 },
    ],
    motif: "sunset_horizon",
    motifPrimaryRgba: "rgba(212, 163, 115, 0.14)",
    motifSecondaryRgba: "rgba(94, 66, 51, 0.36)",
    veil2dStops: [
      "rgba(41, 35, 54, 0)",
      "rgba(148, 102, 74, 0.14)",
      "rgba(24, 18, 22, 0)",
    ],
    veils3d: [
      { x: 0, y: -250, z: -48, w: 1520, h: 860, colorHex: 0xa67452, opacity: 0.22 },
      { x: -320, y: 180, z: -44, w: 1220, h: 920, colorHex: 0x3b3552, opacity: 0.24 },
      { x: 340, y: -120, z: -40, w: 1260, h: 880, colorHex: 0x7a5442, opacity: 0.2 },
      { x: -220, y: -220, z: -36, w: 1180, h: 800, colorHex: 0x6b4b3b, opacity: 0.2 },
      { x: 180, y: 200, z: -32, w: 1080, h: 820, colorHex: 0x4b4863, opacity: 0.18 },
      { x: 0, y: -60, z: -26, w: 1300, h: 840, colorHex: 0x946a4e, opacity: 0.1 },
      { x: 120, y: -310, z: -22, w: 1380, h: 760, colorHex: 0x5c3e31, opacity: 0.16 },
    ],
    driftSpeed: 0.8,
    driftAmpMultiplier: 0.9,
    particles: {
      mode: "dust",
      count3d: 36,
      count2d: 30,
      primaryHex: 0xe6cdb2,
      primaryRgb: "230, 205, 178",
      secondaryRgb: "197, 152, 114",
      size3d: 2.5,
      opacity3d: 0.16,
      opacity2d: 0.14,
      velX: [-1.4, 1.4],
      velY: [1.1, 3.2],
    },
    vignette: {
      midRgba: "rgba(26, 18, 22, 0.12)",
      edgeRgba: "rgba(18, 12, 16, 0.40)",
      innerRadiusRatio: 0.4,
    },
    lighting: {
      hemiSkyHex: 0xb8967e,
      hemiGroundHex: 0x22191c,
      hemiIntensity: 0.72,
      sunHex: 0xf0d6b8,
      sunIntensity: 0.86,
      rimHex: 0x8e7c9c,
      rimIntensity: 0.34,
      warmHex: 0xd4956a,
      warmIntensity: 0.34,
      shadowHex: 0x160f12,
      shadowOpacity: 0.24,
      exposure: 0.98,
      wallSpillOpacityScale: 1.0,
    },
  },

  {
    id: "cloud_drift",
    number: "05",
    nameEn: "Cloud Drift",
    nameVi: "Mây Trôi Đêm Tĩnh",
    taglineEn: "Deep blue · Drifting purple clouds",
    taglineVi: "Xanh thẫm · Mây tím trôi chậm",
    descriptionEn:
      "Layered nocturnal cloud banks in deep indigo and smoky purple drifting gently across the sky.",
    descriptionVi:
      "Các tầng mây đêm xanh thẫm pha tím khói bồng bềnh trôi ngang tạo chiều sâu êm ả.",
    accentHex: "#B5AED8",
    swatches: ["#121A2E", "#1D2844", "#433B61", "#B5AED8"],
    gradient: {
      x0: 0,
      y0: 0,
      x1: 0.24,
      y1: 1,
      stops: [
        { offset: 0, color: "#121A2E" },
        { offset: 0.34, color: "#1D2844" },
        { offset: 0.65, color: "#343052" },
        { offset: 0.86, color: "#433B61" },
        { offset: 1, color: "#171F36" },
      ],
    },
    ambientPools: [
      { nx: 0.22, ny: 0.34, radiusScale: 0.58, rgb: "120, 134, 178", alpha: 0.16 },
      { nx: 0.76, ny: 0.42, radiusScale: 0.6, rgb: "145, 132, 184", alpha: 0.16 },
      { nx: 0.48, ny: 0.72, radiusScale: 0.62, rgb: "78, 70, 114", alpha: 0.22 },
    ],
    motif: "layered_clouds",
    motifPrimaryRgba: "rgba(181, 174, 216, 0.12)",
    motifSecondaryRgba: "rgba(86, 82, 126, 0.22)",
    veil2dStops: [
      "rgba(29, 40, 68, 0)",
      "rgba(104, 96, 148, 0.16)",
      "rgba(18, 26, 46, 0)",
    ],
    veils3d: [
      { x: -380, y: 200, z: -48, w: 1420, h: 780, colorHex: 0x7d84b0, opacity: 0.2 },
      { x: 380, y: -40, z: -42, w: 1460, h: 840, colorHex: 0x675b91, opacity: 0.24 },
      { x: -80, y: -240, z: -50, w: 1580, h: 880, colorHex: 0x4c4470, opacity: 0.28 },
      { x: 260, y: 260, z: -36, w: 1220, h: 720, colorHex: 0x3b486e, opacity: 0.26 },
      { x: -240, y: -100, z: -30, w: 1280, h: 700, colorHex: 0x8d86b8, opacity: 0.14 },
      { x: 140, y: 40, z: -26, w: 1180, h: 680, colorHex: 0x6e78a6, opacity: 0.12 },
      { x: -120, y: -320, z: -22, w: 1340, h: 720, colorHex: 0x554d7c, opacity: 0.18 },
    ],
    driftSpeed: 2.2,
    driftAmpMultiplier: 2.0,
    particles: {
      mode: "cloud_wind",
      count3d: 34,
      count2d: 28,
      primaryHex: 0xd9d6eb,
      primaryRgb: "217, 214, 235",
      secondaryRgb: "141, 146, 184",
      size3d: 2.8,
      opacity3d: 0.15,
      opacity2d: 0.13,
      velX: [5.5, 11.5],
      velY: [-0.6, 0.8],
    },
    vignette: {
      midRgba: "rgba(14, 20, 36, 0.12)",
      edgeRgba: "rgba(11, 15, 28, 0.38)",
      innerRadiusRatio: 0.4,
    },
    lighting: {
      hemiSkyHex: 0x8d92b8,
      hemiGroundHex: 0x151c30,
      hemiIntensity: 0.74,
      sunHex: 0xe0def0,
      sunIntensity: 0.84,
      rimHex: 0x7a8bb5,
      rimIntensity: 0.4,
      warmHex: 0xc2b2d4,
      warmIntensity: 0.18,
      shadowHex: 0x0d1222,
      shadowOpacity: 0.22,
      exposure: 0.98,
      wallSpillOpacityScale: 0.98,
    },
  },

  {
    id: "rainy_reverie",
    number: "06",
    nameEn: "Rainy Reverie",
    nameVi: "Khúc Mưa Trầm Mặc",
    taglineEn: "Blue-grey slate · Gentle rain",
    taglineVi: "Xám xanh trầm · Hạt mưa mảnh",
    descriptionEn:
      "Quiet rainy midnight slate with blurred distant window bokeh and delicate slanting rain.",
    descriptionVi:
      "Đêm mưa yên tĩnh trên nền xanh xám trầm với ánh đèn nhòe dịu và làn mưa rơi nghiêng nhẹ.",
    accentHex: "#9CB2C9",
    swatches: ["#0F1621", "#1A2432", "#303E50", "#9CB2C9"],
    gradient: {
      x0: 0,
      y0: 0,
      x1: 0.12,
      y1: 1,
      stops: [
        { offset: 0, color: "#0F1621" },
        { offset: 0.34, color: "#1A2432" },
        { offset: 0.64, color: "#263344" },
        { offset: 0.86, color: "#303E50" },
        { offset: 1, color: "#131B26" },
      ],
    },
    ambientPools: [
      { nx: 0.26, ny: 0.3, radiusScale: 0.46, rgb: "136, 160, 186", alpha: 0.13 },
      { nx: 0.72, ny: 0.36, radiusScale: 0.42, rgb: "194, 168, 134", alpha: 0.08 },
      { nx: 0.38, ny: 0.72, radiusScale: 0.54, rgb: "88, 108, 132", alpha: 0.18 },
      { nx: 0.78, ny: 0.7, radiusScale: 0.44, rgb: "126, 138, 166", alpha: 0.12 },
    ],
    motif: "rain_streaks",
    motifPrimaryRgba: "rgba(182, 200, 218, 0.10)",
    motifSecondaryRgba: "rgba(210, 186, 152, 0.08)",
    veil2dStops: [
      "rgba(26, 36, 50, 0)",
      "rgba(72, 92, 114, 0.14)",
      "rgba(15, 22, 33, 0)",
    ],
    veils3d: [
      { x: -320, y: 180, z: -48, w: 1200, h: 920, colorHex: 0x607891, opacity: 0.16 },
      { x: 350, y: -110, z: -44, w: 1240, h: 960, colorHex: 0x4c6078, opacity: 0.2 },
      { x: -60, y: -250, z: -50, w: 1400, h: 1020, colorHex: 0x36475c, opacity: 0.26 },
      { x: 240, y: 240, z: -38, w: 960, h: 780, colorHex: 0x8c7d72, opacity: 0.09 },
      { x: -240, y: -140, z: -34, w: 920, h: 740, colorHex: 0x6f859c, opacity: 0.11 },
      { x: 100, y: 60, z: -28, w: 1100, h: 820, colorHex: 0x52677d, opacity: 0.1 },
      { x: 0, y: -290, z: -24, w: 1260, h: 860, colorHex: 0x3b4d63, opacity: 0.16 },
    ],
    driftSpeed: 0.95,
    driftAmpMultiplier: 0.85,
    particles: {
      mode: "rain",
      count3d: 48,
      count2d: 42,
      primaryHex: 0x9fb4c8,
      primaryRgb: "168, 188, 208",
      secondaryRgb: "197, 178, 152",
      size3d: 2.0,
      opacity3d: 0.13,
      opacity2d: 0.13,
      velX: [-42, -32],
      velY: [-140, -105],
    },
    vignette: {
      midRgba: "rgba(12, 18, 28, 0.14)",
      edgeRgba: "rgba(9, 13, 21, 0.44)",
      innerRadiusRatio: 0.38,
    },
    lighting: {
      hemiSkyHex: 0x7d90a6,
      hemiGroundHex: 0x131b26,
      hemiIntensity: 0.72,
      sunHex: 0xcfdbe6,
      sunIntensity: 0.82,
      rimHex: 0x6d8299,
      rimIntensity: 0.38,
      warmHex: 0xc2ab92,
      warmIntensity: 0.18,
      shadowHex: 0x090e17,
      shadowOpacity: 0.26,
      exposure: 0.96,
      wallSpillOpacityScale: 0.95,
    },
  },

  {
    id: "starlit_garden",
    number: "07",
    nameEn: "Starlit Garden",
    nameVi: "Khu Vườn Đêm Sao",
    taglineEn: "Deep forest blue · Botanical glow",
    taglineVi: "Xanh rừng đêm · Lá sương mờ",
    descriptionEn:
      "Quiet nocturnal garden in deep forest-teal and muted violet with soft botanical silhouettes.",
    descriptionVi:
      "Khu vườn đêm thanh bình với sắc xanh rừng trầm, tím dịu và bóng lá mảnh nơi rìa khung hình.",
    accentHex: "#A8BEB2",
    swatches: ["#0D1820", "#152530", "#2F2944", "#A8BEB2"],
    gradient: {
      x0: 0,
      y0: 0,
      x1: 0.15,
      y1: 1,
      stops: [
        { offset: 0, color: "#0D1820" },
        { offset: 0.32, color: "#152530" },
        { offset: 0.62, color: "#24313E" },
        { offset: 0.84, color: "#2F2944" },
        { offset: 1, color: "#101B22" },
      ],
    },
    ambientPools: [
      { nx: 0.25, ny: 0.3, radiusScale: 0.54, rgb: "102, 134, 128", alpha: 0.15 },
      { nx: 0.72, ny: 0.36, radiusScale: 0.54, rgb: "132, 120, 158", alpha: 0.14 },
      { nx: 0.48, ny: 0.74, radiusScale: 0.6, rgb: "76, 98, 102", alpha: 0.18 },
    ],
    motif: "botanical_silhouettes",
    motifPrimaryRgba: "rgba(22, 36, 40, 0.42)",
    motifSecondaryRgba: "rgba(180, 206, 192, 0.18)",
    veil2dStops: [
      "rgba(21, 37, 48, 0)",
      "rgba(74, 102, 98, 0.13)",
      "rgba(13, 24, 32, 0)",
    ],
    veils3d: [
      { x: -340, y: 180, z: -48, w: 1200, h: 940, colorHex: 0x4f706b, opacity: 0.18 },
      { x: 350, y: -110, z: -44, w: 1260, h: 980, colorHex: 0x675b85, opacity: 0.18 },
      { x: -50, y: -250, z: -50, w: 1420, h: 1040, colorHex: 0x2f434a, opacity: 0.26 },
      { x: 240, y: 240, z: -38, w: 1080, h: 840, colorHex: 0x263842, opacity: 0.24 },
      { x: -260, y: -150, z: -34, w: 960, h: 780, colorHex: 0x73948b, opacity: 0.11 },
      { x: 90, y: 50, z: -28, w: 1120, h: 860, colorHex: 0x7e729c, opacity: 0.09 },
      { x: 0, y: -300, z: -24, w: 1280, h: 880, colorHex: 0x3b4f52, opacity: 0.15 },
    ],
    driftSpeed: 0.9,
    driftAmpMultiplier: 1.05,
    particles: {
      mode: "fireflies",
      count3d: 44,
      count2d: 34,
      primaryHex: 0xd4e2d8,
      primaryRgb: "212, 226, 216",
      secondaryRgb: "164, 152, 194",
      size3d: 2.7,
      opacity3d: 0.17,
      opacity2d: 0.16,
      velX: [-2.4, 2.4],
      velY: [1.0, 3.4],
    },
    vignette: {
      midRgba: "rgba(11, 20, 26, 0.12)",
      edgeRgba: "rgba(8, 14, 20, 0.42)",
      innerRadiusRatio: 0.4,
    },
    lighting: {
      hemiSkyHex: 0x869e9c,
      hemiGroundHex: 0x101c22,
      hemiIntensity: 0.72,
      sunHex: 0xdce8e4,
      sunIntensity: 0.85,
      rimHex: 0x7a7099,
      rimIntensity: 0.36,
      warmHex: 0xc2b89e,
      warmIntensity: 0.2,
      shadowHex: 0x091117,
      shadowOpacity: 0.24,
      exposure: 0.98,
      wallSpillOpacityScale: 1.0,
    },
  },

  {
    id: "minimal_noir",
    number: "08",
    nameEn: "Minimal Noir",
    nameVi: "Phòng Thu Tối Giản",
    taglineEn: "Charcoal · Soft neutral studio",
    taglineVi: "Than chì · Ánh sáng studio",
    descriptionEn:
      "Refined matte charcoal & graphite acoustic studio backdrop with soft overhead neutral falloff.",
    descriptionVi:
      "Không gian phòng thu âm học tối giản với sắc than chì mịn màng và nguồn sáng trung tính dịu nhẹ.",
    accentHex: "#B5B0BD",
    swatches: ["#15161A", "#1E2026", "#2A2D35", "#B5B0BD"],
    gradient: {
      x0: 0,
      y0: 0,
      x1: 0,
      y1: 1,
      stops: [
        { offset: 0, color: "#15161A" },
        { offset: 0.34, color: "#1E2026" },
        { offset: 0.64, color: "#2A2D35" },
        { offset: 0.86, color: "#23252C" },
        { offset: 1, color: "#121317" },
      ],
    },
    ambientPools: [
      { nx: 0.5, ny: 0.32, radiusScale: 0.56, rgb: "168, 170, 178", alpha: 0.11 },
      { nx: 0.32, ny: 0.65, radiusScale: 0.5, rgb: "120, 122, 130", alpha: 0.1 },
    ],
    motif: "studio_grain",
    motifPrimaryRgba: "rgba(196, 198, 206, 0.08)",
    motifSecondaryRgba: "rgba(128, 130, 138, 0.05)",
    veil2dStops: [
      "rgba(30, 32, 38, 0)",
      "rgba(84, 86, 94, 0.10)",
      "rgba(18, 19, 23, 0)",
    ],
    veils3d: [
      { x: 0, y: 180, z: -46, w: 1320, h: 980, colorHex: 0x626570, opacity: 0.14 },
      { x: -300, y: -80, z: -42, w: 1120, h: 860, colorHex: 0x454852, opacity: 0.18 },
      { x: 300, y: -120, z: -44, w: 1140, h: 880, colorHex: 0x3b3e47, opacity: 0.18 },
      { x: 0, y: -260, z: -36, w: 1280, h: 820, colorHex: 0x2e3138, opacity: 0.2 },
      { x: -180, y: 140, z: -30, w: 940, h: 740, colorHex: 0x70737d, opacity: 0.08 },
      { x: 200, y: 120, z: -28, w: 920, h: 720, colorHex: 0x565963, opacity: 0.08 },
      { x: 0, y: -140, z: -22, w: 1180, h: 780, colorHex: 0x484b54, opacity: 0.1 },
    ],
    driftSpeed: 0.5,
    driftAmpMultiplier: 0.55,
    particles: {
      mode: "minimal",
      count3d: 12,
      count2d: 10,
      primaryHex: 0xd4d4d8,
      primaryRgb: "212, 212, 216",
      secondaryRgb: "160, 162, 170",
      size3d: 2.1,
      opacity3d: 0.09,
      opacity2d: 0.08,
      velX: [-0.8, 0.8],
      velY: [0.6, 1.8],
    },
    vignette: {
      midRgba: "rgba(14, 15, 18, 0.14)",
      edgeRgba: "rgba(10, 11, 14, 0.44)",
      innerRadiusRatio: 0.38,
    },
    lighting: {
      hemiSkyHex: 0xa4a6b0,
      hemiGroundHex: 0x16171c,
      hemiIntensity: 0.72,
      sunHex: 0xe2e3e8,
      sunIntensity: 0.86,
      rimHex: 0x7b7e88,
      rimIntensity: 0.36,
      warmHex: 0xb8b5ae,
      warmIntensity: 0.16,
      shadowHex: 0x0a0b0e,
      shadowOpacity: 0.26,
      exposure: 0.96,
      wallSpillOpacityScale: 0.9,
    },
  },
];

export function isValidBackgroundThemeId(id: string | null | undefined): id is BackgroundThemeId {
  if (!id) return false;
  return BACKGROUND_THEMES.some((t) => t.id === id);
}

export function getBackgroundTheme(id: BackgroundThemeId): BackgroundThemeConfig {
  return (
    BACKGROUND_THEMES.find((t) => t.id === id) ??
    BACKGROUND_THEMES[0]
  );
}
