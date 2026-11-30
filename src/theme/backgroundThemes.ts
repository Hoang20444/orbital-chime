export type BackgroundThemeId =
  | "sakura_sanctuary"
  | "vinyl_memories"
  | "abyssal_bloom"
  | "solstice_desert"
  | "winter_letter"
  | "glass_cathedral"
  | "cloud_kingdom"
  | "pixel_paradise"
  | "amber_forest"
  | "celestial_observatory"
  | "paper_dreams"
  | "golden_reverie"
  | "upside_down_city"
  | "liquid_world"
  | "mushroom_valley"
  | "ink_horizon"
  | "neon_afterglow"
  | "clockwork_garden"
  | "floating_kyoto"
  | "kaleidoscope"
  | "last_orbit"
  | "candy_dimension";

export type WorldCategory =
  | "nature"
  | "fantasy"
  | "retro"
  | "architecture"
  | "abstract"
  | "celestial";

export type GraphicsQuality = "high" | "low";

export type BackdropDensityMode = "focus" | "scenic";

export type WorldLuminance = "dark" | "medium" | "bright";

export interface GradientStop {
  offset: number;
  color: string;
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

export interface WorldReadabilitySpec {
  luminance: WorldLuminance;
  marbleColorHex: number;
  marbleEmissiveHex: number;
  marbleEmissiveIntensity: number;
  marbleCoreHex: number;
  marbleRimHex: number;
  marble2dFillHex: string;
  marble2dRimHex: string;
  labelRestCss: string;
  labelLitOverrideCss: string | null;
  ghostDotRgba: string;
  spillBlend2d: GlobalCompositeOperation;
}

export interface BackgroundThemeConfig {
  id: BackgroundThemeId;
  number: string;
  category: WorldCategory;
  isSignature?: boolean;
  nameEn: string;
  nameVi: string;
  taglineEn: string;
  taglineVi: string;
  descriptionEn: string;
  descriptionVi: string;
  moodEn: string;
  moodVi: string;
  accentHex: string;
  swatches: [string, string, string, string];
  gradient: {
    x0: number;
    y0: number;
    x1: number;
    y1: number;
    stops: GradientStop[];
  };
  vignette: {
    midRgba: string;
    edgeRgba: string;
    innerRadiusRatio: number;
  };
  lighting: ThemeLightingConfig;
  readability: WorldReadabilitySpec;
  driftSpeed: number;
  transitionColorHex: string;
}

export const DEFAULT_BACKGROUND_THEME_ID: BackgroundThemeId = "vinyl_memories";

const DARK_READABILITY: WorldReadabilitySpec = {
  luminance: "dark",
  marbleColorHex: 0x5c578a,
  marbleEmissiveHex: 0x3f3c68,
  marbleEmissiveIntensity: 0.44,
  marbleCoreHex: 0xebe4dc,
  marbleRimHex: 0xd4ced1,
  marble2dFillHex: "#8D86B2",
  marble2dRimHex: "#EAE4EE",
  labelRestCss: "rgba(218, 214, 226, 0.64)",
  labelLitOverrideCss: null,
  ghostDotRgba: "rgba(210, 206, 220, 0.36)",
  spillBlend2d: "screen",
};

const MEDIUM_READABILITY: WorldReadabilitySpec = {
  luminance: "medium",
  marbleColorHex: 0x45496c,
  marbleEmissiveHex: 0x2c324e,
  marbleEmissiveIntensity: 0.36,
  marbleCoreHex: 0xf4eee6,
  marbleRimHex: 0xffe8c8,
  marble2dFillHex: "#555B82",
  marble2dRimHex: "#F4EDE2",
  labelRestCss: "rgba(244, 238, 230, 0.72)",
  labelLitOverrideCss: null,
  ghostDotRgba: "rgba(232, 226, 218, 0.4)",
  spillBlend2d: "screen",
};

const BRIGHT_READABILITY: WorldReadabilitySpec = {
  luminance: "bright",
  marbleColorHex: 0x2c3349,
  marbleEmissiveHex: 0x1a2030,
  marbleEmissiveIntensity: 0.22,
  marbleCoreHex: 0x7488a8,
  marbleRimHex: 0x3b445f,
  marble2dFillHex: "#2F364C",
  marble2dRimHex: "#DCE4F0",
  labelRestCss: "rgba(38, 42, 56, 0.76)",
  labelLitOverrideCss: "#242838",
  ghostDotRgba: "rgba(44, 52, 72, 0.36)",
  spillBlend2d: "source-over",
};

export const BACKGROUND_THEMES: readonly BackgroundThemeConfig[] = [
  {
    id: "sakura_sanctuary",
    number: "01",
    category: "nature",
    nameEn: "Sakura Sanctuary",
    nameVi: "Thiền Viên Hoa Anh Đào",
    taglineEn: "Japanese garden · Blossoms · Koi pond",
    taglineVi: "Vườn Nhật · Cánh hoa đào · Hồ tĩnh",
    descriptionEn:
      "Sun-dappled celadon garden mist, carved stone Tōrō lanterns, mossy rocks, rippled spring water and drifting sakura petals.",
    descriptionVi:
      "Sương mai xanh ngọc, đèn đá Tōrō rêu phong, mặt hồ gợn sóng và từng cánh hoa anh đào rơi nghiêng trong gió xuân.",
    moodEn: "Bright Botanical",
    moodVi: "Sáng Tươi Tĩnh Lặng",
    accentHex: "#D96F8F",
    swatches: ["#EEF4F0", "#F7DBE3", "#789E89", "#4B4E5C"],
    gradient: {
      x0: 0,
      y0: 0,
      x1: 0.08,
      y1: 1,
      stops: [
        { offset: 0, color: "#E7EFE9" },
        { offset: 0.36, color: "#F5E9EC" },
        { offset: 0.7, color: "#DCE6DF" },
        { offset: 1, color: "#AFC2B7" },
      ],
    },
    vignette: {
      midRgba: "rgba(92, 114, 102, 0.05)",
      edgeRgba: "rgba(46, 62, 54, 0.26)",
      innerRadiusRatio: 0.44,
    },
    lighting: {
      hemiSkyHex: 0xfff5f7,
      hemiGroundHex: 0x5c7566,
      hemiIntensity: 1.02,
      sunHex: 0xfff2e6,
      sunIntensity: 1.12,
      rimHex: 0xf7b8cc,
      rimIntensity: 0.44,
      warmHex: 0xf5b278,
      warmIntensity: 0.28,
      shadowHex: 0x35473e,
      shadowOpacity: 0.16,
      exposure: 1.0,
      wallSpillOpacityScale: 0.55,
    },
    readability: BRIGHT_READABILITY,
    driftSpeed: 1.0,
    transitionColorHex: "#F4E7EA",
  },
  {
    id: "vinyl_memories",
    number: "02",
    category: "retro",
    nameEn: "Vinyl Memories",
    nameVi: "Ký Ức Đĩa Than",
    taglineEn: "Walnut hi-fi room · Spinning LP · Warm glow",
    taglineVi: "Phòng gỗ óc chó · Đĩa vinyl quay · Đèn ấm",
    descriptionEn:
      "Intimate vintage listening lounge framed by fluted walnut timber slats, a slowly spinning vinyl LP, brass tonearm and dancing VU meters.",
    descriptionVi:
      "Phòng nghe nhạc cổ điển ốp lam gỗ óc chó ấm áp, đĩa than xoay chậm rãi cùng kim đọc đồng và đồng hồ VU nhịp nhạc.",
    moodEn: "Warm Analog",
    moodVi: "Hoài Niệm Ấm Áp",
    accentHex: "#D48C46",
    swatches: ["#18100C", "#4D2B1B", "#C8833A", "#B43E2F"],
    gradient: {
      x0: 0.1,
      y0: 0,
      x1: 0.9,
      y1: 1,
      stops: [
        { offset: 0, color: "#1B110D" },
        { offset: 0.38, color: "#321C13" },
        { offset: 0.72, color: "#26150E" },
        { offset: 1, color: "#120B08" },
      ],
    },
    vignette: {
      midRgba: "rgba(22, 12, 8, 0.16)",
      edgeRgba: "rgba(10, 6, 4, 0.52)",
      innerRadiusRatio: 0.38,
    },
    lighting: {
      hemiSkyHex: 0xf2be85,
      hemiGroundHex: 0x2a140c,
      hemiIntensity: 0.76,
      sunHex: 0xffd299,
      sunIntensity: 0.96,
      rimHex: 0xb86636,
      rimIntensity: 0.42,
      warmHex: 0xff9a44,
      warmIntensity: 0.48,
      shadowHex: 0x0d0604,
      shadowOpacity: 0.28,
      exposure: 1.02,
      wallSpillOpacityScale: 1.08,
    },
    readability: DARK_READABILITY,
    driftSpeed: 0.85,
    transitionColorHex: "#2C1810",
  },
  {
    id: "abyssal_bloom",
    number: "03",
    category: "fantasy",
    nameEn: "Abyssal Bloom",
    nameVi: "Vườn San Hô Đáy Thẳm",
    taglineEn: "Bioluminescent jellyfish · Coral · God rays",
    taglineVi: "Sứa phát sáng · San hô · Tia sáng đáy biển",
    descriptionEn:
      "Quiet midnight ocean trench crossed by shimmering sunbeams, pulsing translucent jellyfish, neon coral fans and rising sea bubbles.",
    descriptionVi:
      "Vực biển sâu tĩnh lặng xuyên bởi luồng sáng khúc xạ, đàn sứa trong suốt bồng bềnh và rạn san hô phát quang huyền ảo.",
    moodEn: "Bioluminescent Deep",
    moodVi: "Đại Dương Phát Quang",
    accentHex: "#30E0CE",
    swatches: ["#03101D", "#082A42", "#2CE6D2", "#FF6EA8"],
    gradient: {
      x0: 0,
      y0: 0,
      x1: 0,
      y1: 1,
      stops: [
        { offset: 0, color: "#09304A" },
        { offset: 0.34, color: "#061D33" },
        { offset: 0.72, color: "#041222" },
        { offset: 1, color: "#020A14" },
      ],
    },
    vignette: {
      midRgba: "rgba(4, 18, 32, 0.14)",
      edgeRgba: "rgba(2, 8, 16, 0.54)",
      innerRadiusRatio: 0.38,
    },
    lighting: {
      hemiSkyHex: 0x52d6e8,
      hemiGroundHex: 0x061322,
      hemiIntensity: 0.82,
      sunHex: 0xaaf4ff,
      sunIntensity: 0.92,
      rimHex: 0x26e0c8,
      rimIntensity: 0.52,
      warmHex: 0xf470a8,
      warmIntensity: 0.28,
      shadowHex: 0x020810,
      shadowOpacity: 0.26,
      exposure: 1.0,
      wallSpillOpacityScale: 1.06,
    },
    readability: DARK_READABILITY,
    driftSpeed: 0.95,
    transitionColorHex: "#062036",
  },
  {
    id: "solstice_desert",
    number: "04",
    category: "nature",
    nameEn: "Solstice Desert",
    nameVi: "Sa Mạc Hạ Chí",
    taglineEn: "Sculpted dunes · Low sun · Desert mirage",
    taglineVi: "Cồn cát vàng · Mặt trời lặn · Ảo ảnh",
    descriptionEn:
      "Sweeping sculptural sand dunes etched under an amber solstice sun, sandstone arches, shimmering heat haze and desert breeze.",
    descriptionVi:
      "Những dải cồn cát uốn lượn dưới mặt trời hạ chí rực ấm, cổng đá sa thạch cổ kính và làn bụi cát bay ngang chân trời.",
    moodEn: "Golden Mirage",
    moodVi: "Hoàng Hôn Cồn Cát",
    accentHex: "#E8A04C",
    swatches: ["#3B2332", "#B85A34", "#E29D54", "#FCE3A4"],
    gradient: {
      x0: 0,
      y0: 0,
      x1: 0,
      y1: 1,
      stops: [
        { offset: 0, color: "#362030" },
        { offset: 0.32, color: "#804036" },
        { offset: 0.64, color: "#CE7A3E" },
        { offset: 1, color: "#7D4424" },
      ],
    },
    vignette: {
      midRgba: "rgba(42, 20, 18, 0.1)",
      edgeRgba: "rgba(28, 14, 12, 0.42)",
      innerRadiusRatio: 0.42,
    },
    lighting: {
      hemiSkyHex: 0xffd2a0,
      hemiGroundHex: 0x4b2416,
      hemiIntensity: 0.88,
      sunHex: 0xffe4b2,
      sunIntensity: 1.08,
      rimHex: 0xf49450,
      rimIntensity: 0.44,
      warmHex: 0xffb85e,
      warmIntensity: 0.42,
      shadowHex: 0x24100a,
      shadowOpacity: 0.24,
      exposure: 1.0,
      wallSpillOpacityScale: 0.9,
    },
    readability: MEDIUM_READABILITY,
    driftSpeed: 1.05,
    transitionColorHex: "#9C5536",
  },
  {
    id: "winter_letter",
    number: "05",
    category: "nature",
    nameEn: "Winter Letter",
    nameVi: "Lá Thư Mùa Đông",
    taglineEn: "Snowy pines · Hearth cabin · Falling snow",
    taglineVi: "Rừng thông tuyết · Cabin ấm áp · Tuyết rơi",
    descriptionEn:
      "Crisp winter valley of snow-draped pines and a distant timber cabin glowing with warm amber window light through falling snow.",
    descriptionVi:
      "Thung lũng tuyết trắng với rừng thông phủ băng, mái nhà gỗ nhỏ hắt ánh đèn sưởi vàng ấm áp giữa màn tuyết rơi.",
    moodEn: "Cozy Nocturne",
    moodVi: "Tuyết Đêm Ấm Cúng",
    accentHex: "#F5AC54",
    swatches: ["#101B2E", "#2C4264", "#E2ECF6", "#F6AA54"],
    gradient: {
      x0: 0,
      y0: 0,
      x1: 0,
      y1: 1,
      stops: [
        { offset: 0, color: "#0D1729" },
        { offset: 0.42, color: "#1C2E4A" },
        { offset: 0.76, color: "#324969" },
        { offset: 1, color: "#DCE6F0" },
      ],
    },
    vignette: {
      midRgba: "rgba(10, 18, 34, 0.14)",
      edgeRgba: "rgba(8, 12, 24, 0.46)",
      innerRadiusRatio: 0.4,
    },
    lighting: {
      hemiSkyHex: 0xbdd4ef,
      hemiGroundHex: 0x1a283e,
      hemiIntensity: 0.82,
      sunHex: 0xeaf2fa,
      sunIntensity: 0.92,
      rimHex: 0x8db2dc,
      rimIntensity: 0.4,
      warmHex: 0xffb15c,
      warmIntensity: 0.36,
      shadowHex: 0x0a1220,
      shadowOpacity: 0.24,
      exposure: 0.99,
      wallSpillOpacityScale: 0.95,
    },
    readability: DARK_READABILITY,
    driftSpeed: 0.9,
    transitionColorHex: "#1B2C46",
  },
  {
    id: "glass_cathedral",
    number: "06",
    category: "architecture",
    nameEn: "Glass Cathedral",
    nameVi: "Thánh Đường Kính Màu",
    taglineEn: "Gothic arches · Rose window · Light shafts",
    taglineVi: "Vòm Gothic · Cửa sổ hoa hồng · Tia màu",
    descriptionEn:
      "Soaring Gothic stone vaulting anchored by a polychrome rose window casting diagonal ruby, sapphire and gold light shafts.",
    descriptionVi:
      "Vòm đá Gothic vươn cao với cửa sổ kính hoa hồng rực rỡ, chiếu những vệt nắng hồng ngọc, lam ngọc và vàng xuyên gian điện.",
    moodEn: "Polychrome Stone",
    moodVi: "Kiến Trúc Kính Màu",
    accentHex: "#E06088",
    swatches: ["#141020", "#332B4C", "#E0567B", "#4AA8E8"],
    gradient: {
      x0: 0,
      y0: 0,
      x1: 0,
      y1: 1,
      stops: [
        { offset: 0, color: "#120E1D" },
        { offset: 0.42, color: "#211C35" },
        { offset: 0.78, color: "#181428" },
        { offset: 1, color: "#0D0B16" },
      ],
    },
    vignette: {
      midRgba: "rgba(14, 10, 24, 0.14)",
      edgeRgba: "rgba(8, 6, 16, 0.52)",
      innerRadiusRatio: 0.38,
    },
    lighting: {
      hemiSkyHex: 0xa298d4,
      hemiGroundHex: 0x161224,
      hemiIntensity: 0.78,
      sunHex: 0xf4e4f8,
      sunIntensity: 0.9,
      rimHex: 0x5cb8f2,
      rimIntensity: 0.46,
      warmHex: 0xe6688a,
      warmIntensity: 0.36,
      shadowHex: 0x090710,
      shadowOpacity: 0.28,
      exposure: 1.0,
      wallSpillOpacityScale: 1.05,
    },
    readability: DARK_READABILITY,
    driftSpeed: 0.75,
    transitionColorHex: "#201A32",
  },
  {
    id: "cloud_kingdom",
    number: "07",
    category: "fantasy",
    nameEn: "Cloud Kingdom",
    nameVi: "Vương Quốc Mây Trời",
    taglineEn: "Floating clouds · Pastel sky · Sky spires",
    taglineVi: "Mây bồng bềnh · Trời pastel · Tháp trời",
    descriptionEn:
      "Airy sunlit sky sanctuary with billowing sculpted cumulus clouds, floating ivory-and-gold spires and soft breeze shimmer.",
    descriptionVi:
      "Bầu trời pastel ngập nắng mai, những tầng mây trắng phồng bồng bềnh ôm lấy các ngọn tháp trắng viền vàng lơ lửng.",
    moodEn: "Pastel Daydream",
    moodVi: "Thiên Không Tươi Sáng",
    accentHex: "#62A6DF",
    swatches: ["#9FD0F7", "#F7DCE7", "#FFFFFF", "#E6B86E"],
    gradient: {
      x0: 0,
      y0: 0,
      x1: 0.12,
      y1: 1,
      stops: [
        { offset: 0, color: "#9CCDF6" },
        { offset: 0.42, color: "#D6E8FA" },
        { offset: 0.76, color: "#F6E2EC" },
        { offset: 1, color: "#EBDDF2" },
      ],
    },
    vignette: {
      midRgba: "rgba(120, 148, 184, 0.04)",
      edgeRgba: "rgba(74, 96, 134, 0.24)",
      innerRadiusRatio: 0.44,
    },
    lighting: {
      hemiSkyHex: 0xffffff,
      hemiGroundHex: 0xc2b6d6,
      hemiIntensity: 1.06,
      sunHex: 0xfff8ed,
      sunIntensity: 1.14,
      rimHex: 0x98ccf8,
      rimIntensity: 0.46,
      warmHex: 0xf4c284,
      warmIntensity: 0.3,
      shadowHex: 0x5c6f8e,
      shadowOpacity: 0.14,
      exposure: 1.0,
      wallSpillOpacityScale: 0.55,
    },
    readability: BRIGHT_READABILITY,
    driftSpeed: 1.05,
    transitionColorHex: "#CFE4F7",
  },
  {
    id: "pixel_paradise",
    number: "08",
    category: "retro",
    nameEn: "Pixel Paradise",
    nameVi: "Thiên Đường 8-Bit",
    taglineEn: "Voxel islands · 8-bit sky · Stepped falls",
    taglineVi: "Đảo khối pixel · Trời 8-bit · Thác bậc thang",
    descriptionEn:
      "Crisp retro 16-bit landscape with quantized sky bands, blocky floating voxel islands, stepped waterfalls and square star sparkles.",
    descriptionVi:
      "Thế giới retro 16-bit sắc cạnh với dải trời phân bậc, đảo nổi khối vuông, thác nước pixel chuyển động và hạt sao vuông.",
    moodEn: "Crisp Voxel Retro",
    moodVi: "Hoài Cổ 8-Bit Rực Rỡ",
    accentHex: "#38D96C",
    swatches: ["#1D2B53", "#29ADFF", "#00E436", "#FFEC27"],
    gradient: {
      x0: 0,
      y0: 0,
      x1: 0,
      y1: 1,
      stops: [
        { offset: 0, color: "#1D2B53" },
        { offset: 0.34, color: "#27538C" },
        { offset: 0.68, color: "#2983C8" },
        { offset: 1, color: "#19335E" },
      ],
    },
    vignette: {
      midRgba: "rgba(18, 26, 54, 0.08)",
      edgeRgba: "rgba(12, 18, 38, 0.38)",
      innerRadiusRatio: 0.44,
    },
    lighting: {
      hemiSkyHex: 0x8bd6ff,
      hemiGroundHex: 0x1d2b53,
      hemiIntensity: 0.94,
      sunHex: 0xfff7c8,
      sunIntensity: 1.06,
      rimHex: 0x45e880,
      rimIntensity: 0.42,
      warmHex: 0xffd84d,
      warmIntensity: 0.3,
      shadowHex: 0x0f1830,
      shadowOpacity: 0.22,
      exposure: 1.0,
      wallSpillOpacityScale: 0.85,
    },
    readability: MEDIUM_READABILITY,
    driftSpeed: 1.1,
    transitionColorHex: "#244A7E",
  },
  {
    id: "amber_forest",
    number: "09",
    category: "nature",
    nameEn: "Amber Forest",
    nameVi: "Rừng Thu Hổ Phách",
    taglineEn: "Autumn woods · Sun shafts · Falling leaves",
    taglineVi: "Rừng thu vàng · Nắng xuyên tán · Lá rơi",
    descriptionEn:
      "Golden woodland clearing with towering autumn trunks, diagonal amber sun shafts pouring through canopies and tumbling maple leaves.",
    descriptionVi:
      "Khu rừng mùa thu với thân cây cổ thụ, những luồng nắng mật ong xiên qua kẽ lá và từng chiếc lá phong đỏ vàng xoay mình rơi xuống.",
    moodEn: "Sunlit Woodland",
    moodVi: "Rừng Thu Vàng Rực",
    accentHex: "#E89238",
    swatches: ["#22150E", "#5A3016", "#D97824", "#F2BA52"],
    gradient: {
      x0: 0.15,
      y0: 0,
      x1: 0.85,
      y1: 1,
      stops: [
        { offset: 0, color: "#3B2212" },
        { offset: 0.36, color: "#683B1A" },
        { offset: 0.72, color: "#412412" },
        { offset: 1, color: "#1E1109" },
      ],
    },
    vignette: {
      midRgba: "rgba(28, 16, 8, 0.14)",
      edgeRgba: "rgba(16, 9, 4, 0.5)",
      innerRadiusRatio: 0.38,
    },
    lighting: {
      hemiSkyHex: 0xf4c278,
      hemiGroundHex: 0x2a160a,
      hemiIntensity: 0.84,
      sunHex: 0xffe09c,
      sunIntensity: 1.04,
      rimHex: 0xe68436,
      rimIntensity: 0.44,
      warmHex: 0xffb24c,
      warmIntensity: 0.42,
      shadowHex: 0x160a04,
      shadowOpacity: 0.26,
      exposure: 1.0,
      wallSpillOpacityScale: 0.98,
    },
    readability: DARK_READABILITY,
    driftSpeed: 1.0,
    transitionColorHex: "#4D2B14",
  },
  {
    id: "celestial_observatory",
    number: "10",
    category: "celestial",
    nameEn: "Celestial Observatory",
    nameVi: "Đài Thiên Văn Cổ",
    taglineEn: "Brass armillary · Constellations · Star dome",
    taglineVi: "Hỗn thiên nghi · Chòm sao · Vòm tinh tú",
    descriptionEn:
      "Deep indigo planetarium vault housing rotating antique brass armillary gimbals, engraved constellation arcs and orbiting moons.",
    descriptionVi:
      "Vòm thiên văn xanh chàm khắc bản đồ chòm sao cổ, vòng hỗn thiên nghi bằng đồng xoay chuyển nhịp nhàng cùng các hành tinh nhỏ.",
    moodEn: "Astronomical Brass",
    moodVi: "Thiên Văn Cổ Điển",
    accentHex: "#D6AF64",
    swatches: ["#090E22", "#1C294E", "#D6AF64", "#EAE5DA"],
    gradient: {
      x0: 0,
      y0: 0,
      x1: 0.2,
      y1: 1,
      stops: [
        { offset: 0, color: "#090E22" },
        { offset: 0.42, color: "#141E3E" },
        { offset: 0.78, color: "#1B284C" },
        { offset: 1, color: "#080B18" },
      ],
    },
    vignette: {
      midRgba: "rgba(8, 12, 28, 0.14)",
      edgeRgba: "rgba(5, 8, 20, 0.52)",
      innerRadiusRatio: 0.4,
    },
    lighting: {
      hemiSkyHex: 0x98b0e2,
      hemiGroundHex: 0x10162b,
      hemiIntensity: 0.78,
      sunHex: 0xf6ebd2,
      sunIntensity: 0.95,
      rimHex: 0x6f92d6,
      rimIntensity: 0.42,
      warmHex: 0xd9b066,
      warmIntensity: 0.36,
      shadowHex: 0x060914,
      shadowOpacity: 0.26,
      exposure: 1.0,
      wallSpillOpacityScale: 1.02,
    },
    readability: DARK_READABILITY,
    driftSpeed: 0.75,
    transitionColorHex: "#141D38",
  },
  {
    id: "paper_dreams",
    number: "11",
    category: "abstract",
    nameEn: "Paper Dreams",
    nameVi: "Giấc Mơ Giấy Thủ Công",
    taglineEn: "Cut-paper layers · Origami birds · Diorama",
    taglineVi: "Giấy cắt lớp · Chim hạc giấy · Đổ bóng",
    descriptionEn:
      "Tactile handmade paper-craft diorama with depth-stacked deckled hills casting crisp paper shadows, string-hung sun and swaying origami birds.",
    descriptionVi:
      "Không gian cắt dán thủ công từ nhiều lớp giấy mỹ thuật đổ bóng nổi khối, mặt trời treo dây và đàn hạc giấy chao nghiêng nhẹ nhàng.",
    moodEn: "Tactile Papercraft",
    moodVi: "Thủ Công Giấy Nổi",
    accentHex: "#D97454",
    swatches: ["#F5EFE4", "#E4D4BE", "#DF7A58", "#507B88"],
    gradient: {
      x0: 0,
      y0: 0,
      x1: 0,
      y1: 1,
      stops: [
        { offset: 0, color: "#F7F1E7" },
        { offset: 0.45, color: "#EFE4D4" },
        { offset: 0.8, color: "#E4D4BE" },
        { offset: 1, color: "#D2BFAA" },
      ],
    },
    vignette: {
      midRgba: "rgba(130, 108, 86, 0.05)",
      edgeRgba: "rgba(86, 68, 52, 0.26)",
      innerRadiusRatio: 0.44,
    },
    lighting: {
      hemiSkyHex: 0xfff8ee,
      hemiGroundHex: 0xb6a28c,
      hemiIntensity: 1.04,
      sunHex: 0xfff3de,
      sunIntensity: 1.12,
      rimHex: 0xf0c29e,
      rimIntensity: 0.36,
      warmHex: 0xe68866,
      warmIntensity: 0.28,
      shadowHex: 0x624e3e,
      shadowOpacity: 0.18,
      exposure: 1.0,
      wallSpillOpacityScale: 0.52,
    },
    readability: BRIGHT_READABILITY,
    driftSpeed: 0.85,
    transitionColorHex: "#EFE5D6",
  },
  {
    id: "golden_reverie",
    number: "12",
    category: "architecture",
    nameEn: "Golden Reverie",
    nameVi: "Hoàng Kim Art Deco",
    taglineEn: "Emerald lacquer · Champagne gold · Sunburst",
    taglineVi: "Ngọc lục bảo · Vàng champagne · Hình học",
    descriptionEn:
      "Opulent 1920s Art Deco salon dressed in deep lacquered emerald green, fluted champagne-gold sunbursts, chevron arches and brass pendulums.",
    descriptionVi:
      "Sảnh Art Deco sang trọng với nền sơn mài xanh ngọc lục bảo thẫm, họa tiết tia nắng vàng champagne đối xứng và con lắc đồng nhịp nhàng.",
    moodEn: "Emerald Art Deco",
    moodVi: "Sang Trọng Ngọc & Vàng",
    accentHex: "#DFBE74",
    swatches: ["#08201A", "#133D32", "#DFBE74", "#FAF0D7"],
    gradient: {
      x0: 0,
      y0: 0,
      x1: 0,
      y1: 1,
      stops: [
        { offset: 0, color: "#09211B" },
        { offset: 0.4, color: "#12382E" },
        { offset: 0.78, color: "#0C2921" },
        { offset: 1, color: "#061612" },
      ],
    },
    vignette: {
      midRgba: "rgba(6, 24, 18, 0.14)",
      edgeRgba: "rgba(4, 14, 10, 0.52)",
      innerRadiusRatio: 0.4,
    },
    lighting: {
      hemiSkyHex: 0x8ccab4,
      hemiGroundHex: 0x0a221b,
      hemiIntensity: 0.8,
      sunHex: 0xfff0cc,
      sunIntensity: 0.98,
      rimHex: 0xdfbe74,
      rimIntensity: 0.48,
      warmHex: 0xe8c476,
      warmIntensity: 0.4,
      shadowHex: 0x04100c,
      shadowOpacity: 0.26,
      exposure: 1.0,
      wallSpillOpacityScale: 1.04,
    },
    readability: DARK_READABILITY,
    driftSpeed: 0.75,
    transitionColorHex: "#103228",
  },
  {
    id: "upside_down_city",
    number: "13",
    category: "architecture",
    nameEn: "Upside Down City",
    nameVi: "Thành Phố Đảo Ngược",
    taglineEn: "Suspended skyline · Floating blocks · Twilight",
    taglineVi: "Đô thị lơ lửng · Đảo ngược trọng lực · Hoàng hôn",
    descriptionEn:
      "Surreal suspended metropolis hanging down from a twilight sky above floating architectural monoliths lit with warm dusk windows.",
    descriptionVi:
      "Thành phố siêu thực mọc ngược từ bầu trời chạng vạng, đối trọng với các khối kiến trúc lơ lửng và ô cửa sổ sáng đèn phía dưới.",
    moodEn: "Surreal Architecture",
    moodVi: "Kiến Trúc Siêu Thực",
    accentHex: "#E8B278",
    swatches: ["#1C283A", "#465872", "#E8B278", "#A8C4D8"],
    gradient: {
      x0: 0,
      y0: 0,
      x1: 0,
      y1: 1,
      stops: [
        { offset: 0, color: "#1A2538" },
        { offset: 0.44, color: "#324560" },
        { offset: 0.74, color: "#4D5F78" },
        { offset: 1, color: "#28364A" },
      ],
    },
    vignette: {
      midRgba: "rgba(18, 26, 40, 0.12)",
      edgeRgba: "rgba(10, 14, 24, 0.46)",
      innerRadiusRatio: 0.42,
    },
    lighting: {
      hemiSkyHex: 0x9ab8d8,
      hemiGroundHex: 0x202c3e,
      hemiIntensity: 0.86,
      sunHex: 0xf4e4d0,
      sunIntensity: 0.98,
      rimHex: 0x7ea2cc,
      rimIntensity: 0.42,
      warmHex: 0xeeb472,
      warmIntensity: 0.36,
      shadowHex: 0x0c1420,
      shadowOpacity: 0.24,
      exposure: 1.0,
      wallSpillOpacityScale: 0.9,
    },
    readability: MEDIUM_READABILITY,
    driftSpeed: 0.8,
    transitionColorHex: "#31425A",
  },
  {
    id: "liquid_world",
    number: "14",
    category: "abstract",
    nameEn: "Liquid World",
    nameVi: "Thế Giới Chất Lỏng",
    taglineEn: "Iridescent ripples · Fluid orbs · Chrome flow",
    taglineVi: "Sóng ngũ sắc · Giọt lỏng lơ lửng · Chuyển động",
    descriptionEn:
      "Hypnotic zero-gravity realm of rippling iridescent silk-chrome tides and glossy floating liquid orbs catching pearl reflections.",
    descriptionVi:
      "Dòng chảy ngũ sắc lấp lánh như lụa lỏng cùng những khối cầu chất lỏng phản chiếu ánh ngọc trôi nhẹ trong không trọng lực.",
    moodEn: "Fluid Iridescence",
    moodVi: "Chất Lỏng Ngũ Sắc",
    accentHex: "#5AE4DF",
    swatches: ["#18243E", "#5A4082", "#5AE4DF", "#F69CD8"],
    gradient: {
      x0: 0,
      y0: 0,
      x1: 1,
      y1: 1,
      stops: [
        { offset: 0, color: "#192642" },
        { offset: 0.35, color: "#364478" },
        { offset: 0.7, color: "#54407A" },
        { offset: 1, color: "#223D54" },
      ],
    },
    vignette: {
      midRgba: "rgba(18, 24, 46, 0.1)",
      edgeRgba: "rgba(10, 14, 30, 0.44)",
      innerRadiusRatio: 0.42,
    },
    lighting: {
      hemiSkyHex: 0xa2ecea,
      hemiGroundHex: 0x261d3e,
      hemiIntensity: 0.88,
      sunHex: 0xf4f8ff,
      sunIntensity: 1.0,
      rimHex: 0x5ae4df,
      rimIntensity: 0.5,
      warmHex: 0xf498d8,
      warmIntensity: 0.34,
      shadowHex: 0x0e1222,
      shadowOpacity: 0.22,
      exposure: 1.0,
      wallSpillOpacityScale: 0.94,
    },
    readability: MEDIUM_READABILITY,
    driftSpeed: 1.05,
    transitionColorHex: "#364272",
  },
  {
    id: "mushroom_valley",
    number: "15",
    category: "fantasy",
    nameEn: "Mushroom Valley",
    nameVi: "Thung Lũng Nấm Thần",
    taglineEn: "Bioluminescent caps · Glowing gills · Spores",
    taglineVi: "Nấm phát sáng · Bào tử huyền ảo · Rừng đêm",
    descriptionEn:
      "Enchanted twilight glade filled with towering luminescent toadstools, striated glowing gills, twisted mycelium and drifting spores.",
    descriptionVi:
      "Thung lũng kỳ ảo với những tán nấm khổng lồ phát sáng ngọc bích và tím hồng cùng làn bào tử lung linh trôi trong đêm.",
    moodEn: "Enchanted Biolume",
    moodVi: "Rừng Nấm Huyền Ảo",
    accentHex: "#56F0C8",
    swatches: ["#110D22", "#2D1E52", "#56F0C8", "#C87DFF"],
    gradient: {
      x0: 0,
      y0: 0,
      x1: 0,
      y1: 1,
      stops: [
        { offset: 0, color: "#110D24" },
        { offset: 0.4, color: "#1E173B" },
        { offset: 0.74, color: "#271F4A" },
        { offset: 1, color: "#0D1A26" },
      ],
    },
    vignette: {
      midRgba: "rgba(14, 10, 30, 0.14)",
      edgeRgba: "rgba(8, 6, 18, 0.52)",
      innerRadiusRatio: 0.38,
    },
    lighting: {
      hemiSkyHex: 0x9e82f4,
      hemiGroundHex: 0x0f2024,
      hemiIntensity: 0.8,
      sunHex: 0xd6f8ee,
      sunIntensity: 0.88,
      rimHex: 0x56f0c8,
      rimIntensity: 0.52,
      warmHex: 0xd480ff,
      warmIntensity: 0.36,
      shadowHex: 0x080614,
      shadowOpacity: 0.28,
      exposure: 1.01,
      wallSpillOpacityScale: 1.06,
    },
    readability: DARK_READABILITY,
    driftSpeed: 0.95,
    transitionColorHex: "#1E183C",
  },
  {
    id: "ink_horizon",
    number: "16",
    category: "abstract",
    nameEn: "Ink Horizon",
    nameVi: "Chân Trời Thủy Mặc",
    taglineEn: "Sumi-e mountains · Rice paper · White mist",
    taglineVi: "Núi thủy mặc · Giấy dó · Sương trắng",
    descriptionEn:
      "Minimalist Japanese sumi-e ink-wash landscape on warm Xuan rice paper with receding mountain ink gradients, mist and a single red seal.",
    descriptionVi:
      "Tranh thủy mặc tối giản trên nền giấy dó ấm với năm lớp núi mờ dần trong sương trắng và một dấu ấn son đỏ điểm xuyết.",
    moodEn: "Zen Monochrome",
    moodVi: "Thủy Mặc Tối Giản",
    accentHex: "#C03A2E",
    swatches: ["#EFECE4", "#B8B4AC", "#484744", "#C03A2E"],
    gradient: {
      x0: 0,
      y0: 0,
      x1: 0,
      y1: 1,
      stops: [
        { offset: 0, color: "#F1EEE6" },
        { offset: 0.44, color: "#E6E2D8" },
        { offset: 0.78, color: "#D4CFC4" },
        { offset: 1, color: "#BFBAB0" },
      ],
    },
    vignette: {
      midRgba: "rgba(96, 94, 88, 0.05)",
      edgeRgba: "rgba(48, 46, 42, 0.24)",
      innerRadiusRatio: 0.44,
    },
    lighting: {
      hemiSkyHex: 0xfbf9f4,
      hemiGroundHex: 0x76746e,
      hemiIntensity: 1.04,
      sunHex: 0xfffcf5,
      sunIntensity: 1.06,
      rimHex: 0xd0ccc2,
      rimIntensity: 0.34,
      warmHex: 0xd8b8a8,
      warmIntensity: 0.2,
      shadowHex: 0x383632,
      shadowOpacity: 0.16,
      exposure: 0.99,
      wallSpillOpacityScale: 0.45,
    },
    readability: BRIGHT_READABILITY,
    driftSpeed: 0.65,
    transitionColorHex: "#E8E4DA",
  },
  {
    id: "neon_afterglow",
    number: "17",
    category: "retro",
    isSignature: true,
    nameEn: "Neon Afterglow",
    nameVi: "Hào Quang Cyberpunk",
    taglineEn: "Synthwave skyline · Holo-ads · Light tracks",
    taglineVi: "Đô thị neon · Biển hologram · Đường sáng",
    descriptionEn:
      "Rain-slicked retro-futurist skyline above a glowing synthwave grid, flickering holographic billboards, and surging electronic light tracks.",
    descriptionVi:
      "Đường chân trời cyberpunk rực ánh tím hồng trên lưới synthwave, biển quảng cáo hologram nhấp nháy và làn xe ánh sáng điện tử.",
    moodEn: "Cyberpunk Synthwave",
    moodVi: "Hoài Cổ Tương Lai",
    accentHex: "#FF3CAC",
    swatches: ["#0B071E", "#2A124C", "#FF3CAC", "#2CF2FF"],
    gradient: {
      x0: 0,
      y0: 0,
      x1: 0,
      y1: 1,
      stops: [
        { offset: 0, color: "#090618" },
        { offset: 0.42, color: "#1C0D3A" },
        { offset: 0.72, color: "#431554" },
        { offset: 1, color: "#120A26" },
      ],
    },
    vignette: {
      midRgba: "rgba(12, 6, 28, 0.14)",
      edgeRgba: "rgba(6, 3, 16, 0.54)",
      innerRadiusRatio: 0.38,
    },
    lighting: {
      hemiSkyHex: 0x7ae8ff,
      hemiGroundHex: 0x260b38,
      hemiIntensity: 0.84,
      sunHex: 0xffc6ec,
      sunIntensity: 0.96,
      rimHex: 0x2cf2ff,
      rimIntensity: 0.62,
      warmHex: 0xff3cac,
      warmIntensity: 0.52,
      shadowHex: 0x070414,
      shadowOpacity: 0.28,
      exposure: 1.03,
      wallSpillOpacityScale: 1.12,
    },
    readability: DARK_READABILITY,
    driftSpeed: 1.15,
    transitionColorHex: "#241046",
  },
  {
    id: "clockwork_garden",
    number: "18",
    category: "architecture",
    isSignature: true,
    nameEn: "Clockwork Garden",
    nameVi: "Khu Vườn Bánh Răng",
    taglineEn: "Giant brass gears · Astrolabe · Steam vents",
    taglineVi: "Bánh răng đồng · Đồng hồ cơ · Hơi nước",
    descriptionEn:
      "Steampunk conservatory of interlocking gilded gears, a grand mechanical clock pendulum, copper pipes and drifting pressure steam.",
    descriptionVi:
      "Nhà kính Steampunk với hệ bánh răng đồng đan khớp chuyển động, con lắc đồng hồ cơ khí khổng lồ và làn hơi nước ấm áp.",
    moodEn: "Steampunk Brass",
    moodVi: "Cơ Khí Hoàng Kim",
    accentHex: "#E3A857",
    swatches: ["#14100C", "#3A2818", "#D99B48", "#6EA08E"],
    gradient: {
      x0: 0,
      y0: 0,
      x1: 0.12,
      y1: 1,
      stops: [
        { offset: 0, color: "#1E1610" },
        { offset: 0.38, color: "#3A2718" },
        { offset: 0.72, color: "#523821" },
        { offset: 1, color: "#21170F" },
      ],
    },
    vignette: {
      midRgba: "rgba(24, 16, 10, 0.14)",
      edgeRgba: "rgba(10, 7, 4, 0.54)",
      innerRadiusRatio: 0.39,
    },
    lighting: {
      hemiSkyHex: 0xf4cf94,
      hemiGroundHex: 0x261a10,
      hemiIntensity: 0.82,
      sunHex: 0xffe4b4,
      sunIntensity: 1.04,
      rimHex: 0x7cb8a4,
      rimIntensity: 0.42,
      warmHex: 0xe89c42,
      warmIntensity: 0.54,
      shadowHex: 0x0c0804,
      shadowOpacity: 0.28,
      exposure: 1.02,
      wallSpillOpacityScale: 1.04,
    },
    readability: DARK_READABILITY,
    driftSpeed: 0.85,
    transitionColorHex: "#322316",
  },
  {
    id: "floating_kyoto",
    number: "19",
    category: "nature",
    isSignature: true,
    nameEn: "Floating Kyoto",
    nameVi: "Kyoto Lơ Lửng",
    taglineEn: "Floating temples · Lanterns · Ripple pond",
    taglineVi: "Chùa bay · Đèn lồng Nhật · Hồ gợn sóng",
    descriptionEn:
      "Suspended pagoda sanctuaries drifting over a reactive mirror pond, glowing crimson torii arches, warm paper lanterns and wind-blown sakura.",
    descriptionVi:
      "Những ngôi chùa mái cong lơ lửng trên mặt hồ gương tương tác sóng nước, cổng torii son đỏ, đèn lồng chōchin và hoa đào bay trong gió thiền.",
    moodEn: "Zen Twilight",
    moodVi: "Thiền Cảnh Huyền Ảo",
    accentHex: "#F48FB1",
    swatches: ["#182034", "#3B3759", "#E87A96", "#F7C986"],
    gradient: {
      x0: 0,
      y0: 0,
      x1: 0,
      y1: 1,
      stops: [
        { offset: 0, color: "#262448" },
        { offset: 0.38, color: "#4D3B66" },
        { offset: 0.7, color: "#8B5C78" },
        { offset: 1, color: "#29344E" },
      ],
    },
    vignette: {
      midRgba: "rgba(22, 24, 44, 0.1)",
      edgeRgba: "rgba(12, 14, 28, 0.44)",
      innerRadiusRatio: 0.42,
    },
    lighting: {
      hemiSkyHex: 0xf9d6e4,
      hemiGroundHex: 0x252c44,
      hemiIntensity: 0.9,
      sunHex: 0xffe4cc,
      sunIntensity: 1.02,
      rimHex: 0xf496b4,
      rimIntensity: 0.48,
      warmHex: 0xf7b96b,
      warmIntensity: 0.44,
      shadowHex: 0x101424,
      shadowOpacity: 0.22,
      exposure: 1.02,
      wallSpillOpacityScale: 0.92,
    },
    readability: MEDIUM_READABILITY,
    driftSpeed: 0.9,
    transitionColorHex: "#3C385A",
  },
  {
    id: "kaleidoscope",
    number: "20",
    category: "abstract",
    isSignature: true,
    nameEn: "Kaleidoscope",
    nameVi: "Kính Vạn Hoa",
    taglineEn: "Prismatic mandala · Light refraction · Audio geometry",
    taglineVi: "Mandala lăng kính · Khúc xạ ánh sáng · Hình học âm nhạc",
    descriptionEn:
      "Rotating geometric crystal mandala refracting spectral light bands and sound-reactive polygonal facets that spin with every struck note.",
    descriptionVi:
      "Hệ vòng lăng kính hình học xoay đa tầng khúc xạ ánh sáng quang phổ và tự biến đổi màu sắc theo cao độ từng nốt nhạc.",
    moodEn: "Prismatic Geometry",
    moodVi: "Quang Phổ Đa Diện",
    accentHex: "#48F0E8",
    swatches: ["#0E0922", "#3B1768", "#48F0E8", "#FF6EC7"],
    gradient: {
      x0: 0,
      y0: 0,
      x1: 1,
      y1: 1,
      stops: [
        { offset: 0, color: "#0D0820" },
        { offset: 0.36, color: "#24104A" },
        { offset: 0.72, color: "#152B4A" },
        { offset: 1, color: "#0B071C" },
      ],
    },
    vignette: {
      midRgba: "rgba(12, 8, 28, 0.14)",
      edgeRgba: "rgba(6, 4, 16, 0.52)",
      innerRadiusRatio: 0.38,
    },
    lighting: {
      hemiSkyHex: 0x8ef5f2,
      hemiGroundHex: 0x240f42,
      hemiIntensity: 0.86,
      sunHex: 0xf6ecff,
      sunIntensity: 0.98,
      rimHex: 0x48f0e8,
      rimIntensity: 0.58,
      warmHex: 0xff70c8,
      warmIntensity: 0.44,
      shadowHex: 0x070414,
      shadowOpacity: 0.26,
      exposure: 1.03,
      wallSpillOpacityScale: 1.1,
    },
    readability: DARK_READABILITY,
    driftSpeed: 1.1,
    transitionColorHex: "#241448",
  },
  {
    id: "last_orbit",
    number: "21",
    category: "celestial",
    isSignature: true,
    nameEn: "Last Orbit",
    nameVi: "Quỹ Đạo Cuối Cùng",
    taglineEn: "Derelict station · Ringed planet · Zero-G debris",
    taglineVi: "Trạm không gian · Hành tinh vành đai · Mảnh vỡ vi trọng lực",
    descriptionEn:
      "Quiet abandoned orbital station framing a distant ringed gas giant, slowly tumbling hull debris, amber emergency beacons and low-gravity arcs.",
    descriptionVi:
      "Trạm không gian bỏ hoang lặng lẽ bên hành tinh vành đai xa xăm, những mảnh vỡ lơ lửng không trọng lực và đèn tín hiệu cam nhấp nháy.",
    moodEn: "Sci-Fi Atmospheric",
    moodVi: "Không Gian Viễn Tưởng",
    accentHex: "#5BC8FF",
    swatches: ["#050914", "#12213B", "#5BC8FF", "#E89A54"],
    gradient: {
      x0: 0,
      y0: 0,
      x1: 0.25,
      y1: 1,
      stops: [
        { offset: 0, color: "#040812" },
        { offset: 0.4, color: "#0C172B" },
        { offset: 0.76, color: "#12233E" },
        { offset: 1, color: "#050912" },
      ],
    },
    vignette: {
      midRgba: "rgba(5, 10, 22, 0.14)",
      edgeRgba: "rgba(2, 4, 12, 0.56)",
      innerRadiusRatio: 0.38,
    },
    lighting: {
      hemiSkyHex: 0x82ccff,
      hemiGroundHex: 0x0c1424,
      hemiIntensity: 0.78,
      sunHex: 0xe6f4ff,
      sunIntensity: 0.96,
      rimHex: 0x5bc8ff,
      rimIntensity: 0.56,
      warmHex: 0xe89a54,
      warmIntensity: 0.38,
      shadowHex: 0x03060e,
      shadowOpacity: 0.3,
      exposure: 1.0,
      wallSpillOpacityScale: 1.06,
    },
    readability: DARK_READABILITY,
    driftSpeed: 0.7,
    transitionColorHex: "#0E1C34",
  },
  {
    id: "candy_dimension",
    number: "22",
    category: "fantasy",
    isSignature: true,
    nameEn: "Candy Dimension",
    nameVi: "Thế Giới Kẹo Ngọt",
    taglineEn: "Peppermint arches · Bouncy gumdrops · Toy pastel",
    taglineVi: "Cổng kẹo gậy · Kẹo dẻo đàn hồi · Đồ chơi pastel",
    descriptionEn:
      "Whimsical art-directed toy kingdom of peppermint candy arches, glossy bouncing gumdrop domes, spinning lollipops and floating sugar confetti.",
    descriptionVi:
      "Vương quốc đồ chơi kẹo ngọt tươi vui với cổng kẹo bạc hà, những mái vòm kẹo dẻo nhún nhảy theo nhịp nảy và hoa giấy pastel lơ lửng.",
    moodEn: "Whimsical Toyland",
    moodVi: "Kẹo Ngọt Tươi Vui",
    accentHex: "#FF78B4",
    swatches: ["#FFF1F6", "#FFD8E8", "#7CE0C8", "#F7B65C"],
    gradient: {
      x0: 0,
      y0: 0,
      x1: 0.1,
      y1: 1,
      stops: [
        { offset: 0, color: "#FFF0F5" },
        { offset: 0.38, color: "#FDE2EC" },
        { offset: 0.74, color: "#E4F4EE" },
        { offset: 1, color: "#F7DEC8" },
      ],
    },
    vignette: {
      midRgba: "rgba(182, 118, 148, 0.05)",
      edgeRgba: "rgba(128, 78, 108, 0.24)",
      innerRadiusRatio: 0.44,
    },
    lighting: {
      hemiSkyHex: 0xfff8fb,
      hemiGroundHex: 0xd8b4c4,
      hemiIntensity: 1.08,
      sunHex: 0xfff7ec,
      sunIntensity: 1.12,
      rimHex: 0x8cead4,
      rimIntensity: 0.44,
      warmHex: 0xff9cc6,
      warmIntensity: 0.34,
      shadowHex: 0x7a5468,
      shadowOpacity: 0.15,
      exposure: 1.0,
      wallSpillOpacityScale: 0.52,
    },
    readability: BRIGHT_READABILITY,
    driftSpeed: 1.12,
    transitionColorHex: "#FBE0EB",
  },
];

const THEME_MAP = new Map<BackgroundThemeId, BackgroundThemeConfig>(
  BACKGROUND_THEMES.map((t) => [t.id, t])
);

export function isValidBackgroundThemeId(id: string): id is BackgroundThemeId {
  return THEME_MAP.has(id as BackgroundThemeId);
}

export function getBackgroundTheme(id: string): BackgroundThemeConfig {
  return THEME_MAP.get(id as BackgroundThemeId) ?? BACKGROUND_THEMES[0];
}
