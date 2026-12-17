export type BackgroundThemeId =
  | "gallery_warm_plaster"
  | "studio_slate_wall"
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

export const DEFAULT_BACKGROUND_THEME_ID: BackgroundThemeId = "gallery_warm_plaster";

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
  marbleColorHex: 0x262f46,
  marbleEmissiveHex: 0x1a2236,
  marbleEmissiveIntensity: 0.24,
  marbleCoreHex: 0xf7f2ec,
  marbleRimHex: 0x232a3e,
  marble2dFillHex: "#2F3954",
  marble2dRimHex: "#1C2336",
  labelRestCss: "rgba(32, 38, 56, 0.84)",
  labelLitOverrideCss: "#181E2E",
  ghostDotRgba: "rgba(42, 48, 68, 0.42)",
  spillBlend2d: "source-over",
};

export const BACKGROUND_THEMES: readonly BackgroundThemeConfig[] = [
  {
    id: "gallery_warm_plaster",
    number: "00",
    category: "architecture",
    isSignature: true,
    nameEn: "Gallery Warm Plaster",
    nameVi: "Phòng Triển Lãm Ban Ngày",
    taglineEn: "Warm ivory plaster · Natural daylight · Velvet acoustic shadows",
    taglineVi: "Tường thạch cao ấm · Ánh sáng ban ngày · Bóng đổ mịn tự nhiên",
    descriptionEn:
      "Sun-diffused architectural gallery wall in warm ivory-greige plaster inspired by kinetic museum installations, letting real wood marimbas, ivory piano keys, brushed aluminum vibraphones, and hammered bronze cymbals shine without artificial glow.",
    descriptionVi:
      "Bức tường thạch cao màu ngà ấm áp ánh sáng ban ngày theo phong cách triển lãm nhạc cụ điêu khắc, tôn trọn vẻ đẹp vật liệu thật của gỗ marimba, phím piano ngà, nhôm xước vibraphone và đĩa đồng cymbal.",
    moodEn: "Daylight Museum",
    moodVi: "Triển Lãm Ban Ngày",
    accentHex: "#C97D45",
    swatches: ["#CFCAC0", "#C0BAB0", "#7D4C30", "#2A8F6B"],
    gradient: {
      x0: 0,
      y0: 0,
      x1: 0.25,
      y1: 1,
      stops: [
        { offset: 0, color: "#D4CFC6" },
        { offset: 0.4, color: "#C8C3B9" },
        { offset: 0.76, color: "#BDB7AC" },
        { offset: 1, color: "#B2ACA1" },
      ],
    },
    vignette: {
      midRgba: "rgba(92, 84, 72, 0.04)",
      edgeRgba: "rgba(68, 60, 50, 0.18)",
      innerRadiusRatio: 0.48,
    },
    lighting: {
      hemiSkyHex: 0xfffaf2,
      hemiGroundHex: 0xa69d90,
      hemiIntensity: 1.18,
      sunHex: 0xfff8ee,
      sunIntensity: 1.42,
      rimHex: 0xebe3d5,
      rimIntensity: 0.42,
      warmHex: 0xf0dfca,
      warmIntensity: 0.30,
      shadowHex: 0x3b352c,
      shadowOpacity: 0.28,
      exposure: 1.0,
      wallSpillOpacityScale: 0.22,
    },
    readability: BRIGHT_READABILITY,
    driftSpeed: 0.12,
    transitionColorHex: "#C8C3B9",
  },
  {
    id: "studio_slate_wall",
    number: "00B",
    category: "architecture",
    isSignature: true,
    nameEn: "Studio Slate Wall",
    nameVi: "Tường Studio Tối Giản",
    taglineEn: "Matte slate plaster · Twin chrome pins · Soft Cycles shadows",
    taglineVi: "Tường xám lam mờ · Chốt chrome đôi · Đổ bóng studio mềm",
    descriptionEn:
      "Minimalist architectural matte-slate studio wall lit by diffused overhead softboxes so dark obsidian bars, twin chrome pins, grounded wall shadows, and neon impact flashes pop with photographic clarity.",
    descriptionVi:
      "Bức tường kiến trúc xám-lam mờ phong cách studio Cycles với ánh sáng khuếch tán mềm, làm nổi bật tuyệt đối thanh nhạc obsidian, chốt kim loại đôi, bóng đổ sát tường và ánh sáng bùng nổ khi chạm.",
    moodEn: "Photorealistic Studio",
    moodVi: "Studio Tối Giản",
    accentHex: "#58D5FF",
    swatches: ["#7C8FA6", "#6D8097", "#232836", "#58D5FF"],
    gradient: {
      x0: 0,
      y0: 0,
      x1: 0.25,
      y1: 1,
      stops: [
        { offset: 0, color: "#7F91A8" },
        { offset: 0.38, color: "#73859C" },
        { offset: 0.74, color: "#687A91" },
        { offset: 1, color: "#5E7087" },
      ],
    },
    vignette: {
      midRgba: "rgba(42, 54, 70, 0.05)",
      edgeRgba: "rgba(28, 38, 52, 0.24)",
      innerRadiusRatio: 0.46,
    },
    lighting: {
      hemiSkyHex: 0xdfe9f5,
      hemiGroundHex: 0x5c6d82,
      hemiIntensity: 1.05,
      sunHex: 0xfbfdff,
      sunIntensity: 1.48,
      rimHex: 0xb6d0ea,
      rimIntensity: 0.48,
      warmHex: 0xe6dfd6,
      warmIntensity: 0.26,
      shadowHex: 0x16202e,
      shadowOpacity: 0.36,
      exposure: 1.02,
      wallSpillOpacityScale: 1.15,
    },
    readability: MEDIUM_READABILITY,
    driftSpeed: 0.15,
    transitionColorHex: "#72849B",
  },
  {
    id: "sakura_sanctuary",
    number: "01",
    category: "nature",
    nameEn: "Sakura Sanctuary",
    nameVi: "Thiền Viên Hoa Anh Đào",
    taglineEn: "Blush dawn mist · Weeping sakura · Mirror pond",
    taglineVi: "Bình minh hồng phấn · Tán hoa đào mảnh · Hồ sáng dịu",
    descriptionEn:
      "Serene blush-pink spring dawn framed by slender sweeping cherry-blossom branches, misty pastel hills, a luminous mirror pond and drifting petals.",
    descriptionVi:
      "Bình minh xuân hồng phấn mờ sương với tán cành hoa đào mảnh mai vươn nhẹ, dãy núi xa êm ả, mặt hồ gương sáng dịu và cánh hoa bay.",
    moodEn: "Misty Spring Dawn",
    moodVi: "Bình Minh Hoa Đào",
    accentHex: "#D66D8A",
    swatches: ["#F2DCE3", "#E6C6D2", "#9D8E9B", "#D66D8A"],
    gradient: {
      x0: 0,
      y0: 0,
      x1: 0.08,
      y1: 1,
      stops: [
        { offset: 0, color: "#F2DDE3" },
        { offset: 0.36, color: "#E8CBD5" },
        { offset: 0.72, color: "#D6C1CD" },
        { offset: 1, color: "#C5BBC7" },
      ],
    },
    vignette: {
      midRgba: "rgba(186, 154, 168, 0.08)",
      edgeRgba: "rgba(128, 102, 118, 0.24)",
      innerRadiusRatio: 0.44,
    },
    lighting: {
      hemiSkyHex: 0xfff0f4,
      hemiGroundHex: 0xc2b0bc,
      hemiIntensity: 1.02,
      sunHex: 0xfff5f0,
      sunIntensity: 1.06,
      rimHex: 0xe69cb4,
      rimIntensity: 0.48,
      warmHex: 0xf0b8a6,
      warmIntensity: 0.34,
      shadowHex: 0x624d5c,
      shadowOpacity: 0.20,
      exposure: 0.96,
      wallSpillOpacityScale: 0.72,
    },
    readability: BRIGHT_READABILITY,
    driftSpeed: 0.9,
    transitionColorHex: "#E8CBD5",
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
    taglineEn: "Deep sanctuary · Caustic veils · Silent current",
    taglineVi: "Vòm biển thẳm · Khúc xạ ánh sáng · Dòng sâu",
    descriptionEn:
      "Quiet midnight ocean atrium crossed by soft refracted caustic veils, sculpted abyssal arches and slow-rising luminescence.",
    descriptionVi:
      "Vực biển sâu tĩnh lặng với vòm đá trầm tích, luồng ánh sáng khúc xạ êm dịu và ánh phát quang nhẹ nhàng.",
    moodEn: "Abyssal Sanctuary",
    moodVi: "Đại Dương Trầm Lặng",
    accentHex: "#4CC6C4",
    swatches: ["#06111B", "#0E2538", "#3B99A4", "#8E6F88"],
    gradient: {
      x0: 0,
      y0: 0,
      x1: 0,
      y1: 1,
      stops: [
        { offset: 0, color: "#0B2234" },
        { offset: 0.36, color: "#071828" },
        { offset: 0.72, color: "#05101D" },
        { offset: 1, color: "#030A13" },
      ],
    },
    vignette: {
      midRgba: "rgba(4, 16, 28, 0.14)",
      edgeRgba: "rgba(2, 8, 16, 0.54)",
      innerRadiusRatio: 0.38,
    },
    lighting: {
      hemiSkyHex: 0x6cb8c8,
      hemiGroundHex: 0x071320,
      hemiIntensity: 0.80,
      sunHex: 0xc2e8f2,
      sunIntensity: 0.90,
      rimHex: 0x4cc6c4,
      rimIntensity: 0.46,
      warmHex: 0xc47e9e,
      warmIntensity: 0.24,
      shadowHex: 0x020810,
      shadowOpacity: 0.26,
      exposure: 0.99,
      wallSpillOpacityScale: 1.04,
    },
    readability: DARK_READABILITY,
    driftSpeed: 0.88,
    transitionColorHex: "#071A2B",
  },
  {
    id: "solstice_desert",
    number: "04",
    category: "nature",
    nameEn: "Solstice Desert",
    nameVi: "Sa Mạc Hạ Chí",
    taglineEn: "Apricot sunset · Flowing dunes · Sandstone arch",
    taglineVi: "Hoàng hôn mơ ấm · Cồn cát mềm · Vòm sa thạch",
    descriptionEn:
      "Warm apricot-terracotta desert sunset framed by smooth wind-swept dunes, sandstone silhouettes and a glowing amber solstice sun.",
    descriptionVi:
      "Hoàng hôn sa mạc sắc mơ và đất nung ấm áp với dải cồn cát uốn lượn mềm mại, vòm sa thạch và mặt trời hạ chí dịu dàng.",
    moodEn: "Golden Apricot Dusk",
    moodVi: "Hoàng Hôn Đất Nung",
    accentHex: "#DE9660",
    swatches: ["#523446", "#9E5C50", "#D69068", "#EED0A8"],
    gradient: {
      x0: 0,
      y0: 0,
      x1: 0,
      y1: 1,
      stops: [
        { offset: 0, color: "#4D3244" },
        { offset: 0.36, color: "#8C524C" },
        { offset: 0.68, color: "#C67E5C" },
        { offset: 1, color: "#7B4A3C" },
      ],
    },
    vignette: {
      midRgba: "rgba(68, 36, 32, 0.10)",
      edgeRgba: "rgba(38, 20, 22, 0.36)",
      innerRadiusRatio: 0.42,
    },
    lighting: {
      hemiSkyHex: 0xf4d2b4,
      hemiGroundHex: 0x6a3c2e,
      hemiIntensity: 0.92,
      sunHex: 0xffe2be,
      sunIntensity: 1.04,
      rimHex: 0xe69d66,
      rimIntensity: 0.46,
      warmHex: 0xecac6e,
      warmIntensity: 0.38,
      shadowHex: 0x3a1e18,
      shadowOpacity: 0.22,
      exposure: 0.98,
      wallSpillOpacityScale: 0.88,
    },
    readability: MEDIUM_READABILITY,
    driftSpeed: 0.9,
    transitionColorHex: "#9C5D50",
  },
  {
    id: "winter_letter",
    number: "05",
    category: "nature",
    nameEn: "Winter Letter",
    nameVi: "Lá Thư Mùa Đông",
    taglineEn: "Nordic frost morning · Snow ridges · Quiet snowfall",
    taglineVi: "Sớm tuyết Bắc Âu · Dãy núi sương · Tuyết rơi êm",
    descriptionEn:
      "Crisp Nordic winter morning in soft frost-blue and misty pearl, layered snow ridges, warm brass sill accents and gently drifting snowflakes.",
    descriptionVi:
      "Buổi sớm mùa đông Bắc Âu sắc xanh băng dịu và sương ngọc trai, dãy núi tuyết mờ xa, viền đồng ấm và tuyết rơi chậm rãi.",
    moodEn: "Nordic Frost Morning",
    moodVi: "Sớm Tuyết Bắc Âu",
    accentHex: "#5C84B2",
    swatches: ["#DCE6F2", "#C6D5E8", "#8BA2BD", "#D6A266"],
    gradient: {
      x0: 0,
      y0: 0,
      x1: 0,
      y1: 1,
      stops: [
        { offset: 0, color: "#DCE6F2" },
        { offset: 0.40, color: "#CAD8EA" },
        { offset: 0.74, color: "#B5C6DC" },
        { offset: 1, color: "#C2CFE0" },
      ],
    },
    vignette: {
      midRgba: "rgba(130, 152, 180, 0.08)",
      edgeRgba: "rgba(86, 108, 138, 0.24)",
      innerRadiusRatio: 0.44,
    },
    lighting: {
      hemiSkyHex: 0xf2f7fd,
      hemiGroundHex: 0xa4b8d0,
      hemiIntensity: 1.02,
      sunHex: 0xf8fbff,
      sunIntensity: 1.04,
      rimHex: 0x8cb0d8,
      rimIntensity: 0.44,
      warmHex: 0xe8b278,
      warmIntensity: 0.30,
      shadowHex: 0x485c78,
      shadowOpacity: 0.20,
      exposure: 0.96,
      wallSpillOpacityScale: 0.72,
    },
    readability: BRIGHT_READABILITY,
    driftSpeed: 0.85,
    transitionColorHex: "#CAD8EA",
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
    taglineEn: "Dawn cloud sea · Ivory sky arches · Soft pearl mist",
    taglineVi: "Biển mây bình minh · Vòm ngà thanh mảnh · Sương ngọc",
    descriptionEn:
      "Airy dawn sky sanctuary in soft powder-blue and warm ivory, framed by slender fluted sky-columns and silky layered cloud horizons.",
    descriptionVi:
      "Thánh địa trên tầng mây buổi sớm với sắc xanh phấn và trắng ngà dịu nhẹ, hàng cột thanh mảnh cùng tầng mây mượt mà.",
    moodEn: "Airy Dawn Clouds",
    moodVi: "Tầng Mây Bình Minh",
    accentHex: "#7A9AC6",
    swatches: ["#D4E2F2", "#E4DFEC", "#EFE0DA", "#C9B094"],
    gradient: {
      x0: 0,
      y0: 0,
      x1: 0.12,
      y1: 1,
      stops: [
        { offset: 0, color: "#D4E2F2" },
        { offset: 0.42, color: "#E3DFEC" },
        { offset: 0.76, color: "#EEE0D8" },
        { offset: 1, color: "#D7CDDA" },
      ],
    },
    vignette: {
      midRgba: "rgba(154, 166, 190, 0.08)",
      edgeRgba: "rgba(104, 118, 146, 0.22)",
      innerRadiusRatio: 0.44,
    },
    lighting: {
      hemiSkyHex: 0xf4f8ff,
      hemiGroundHex: 0xc8becc,
      hemiIntensity: 1.02,
      sunHex: 0xfff4e8,
      sunIntensity: 1.04,
      rimHex: 0x92b4dc,
      rimIntensity: 0.44,
      warmHex: 0xe6c49e,
      warmIntensity: 0.30,
      shadowHex: 0x58647c,
      shadowOpacity: 0.19,
      exposure: 0.96,
      wallSpillOpacityScale: 0.72,
    },
    readability: BRIGHT_READABILITY,
    driftSpeed: 0.9,
    transitionColorHex: "#E3DFEC",
  },
  {
    id: "pixel_paradise",
    number: "08",
    category: "retro",
    nameEn: "Pixel Paradise",
    nameVi: "Thiên Đường 8-Bit",
    taglineEn: "Skyline terraces · Crisp afternoon · Chiptune breeze",
    taglineVi: "Bậc thang 8-bit · Chiều xanh trong · Gió chiptune",
    descriptionEn:
      "Crisp late-afternoon 16-bit sky sanctuary with quantized sky-blue and mint-lavender horizon bands, clean stepped terraces and gentle pixel glints.",
    descriptionVi:
      "Không gian 16-bit buổi chiều xanh trong với dải trời phân bậc lam-bạc hà, bậc thang kiến trúc sắc nét và ánh sao vuông nhẹ.",
    moodEn: "Afternoon Chiptune",
    moodVi: "Hoài Cổ 16-Bit Sáng",
    accentHex: "#5CB898",
    swatches: ["#4A72A0", "#739AC0", "#A6BCB8", "#DFC982"],
    gradient: {
      x0: 0,
      y0: 0,
      x1: 0,
      y1: 1,
      stops: [
        { offset: 0, color: "#4A709E" },
        { offset: 0.38, color: "#6D94BA" },
        { offset: 0.72, color: "#9CB4C4" },
        { offset: 1, color: "#68899C" },
      ],
    },
    vignette: {
      midRgba: "rgba(42, 64, 96, 0.10)",
      edgeRgba: "rgba(24, 38, 62, 0.34)",
      innerRadiusRatio: 0.44,
    },
    lighting: {
      hemiSkyHex: 0xd6ecff,
      hemiGroundHex: 0x5a788c,
      hemiIntensity: 0.94,
      sunHex: 0xfff8e2,
      sunIntensity: 1.02,
      rimHex: 0x6ecaa6,
      rimIntensity: 0.42,
      warmHex: 0xe6d288,
      warmIntensity: 0.30,
      shadowHex: 0x2a3e5a,
      shadowOpacity: 0.22,
      exposure: 0.98,
      wallSpillOpacityScale: 0.86,
    },
    readability: MEDIUM_READABILITY,
    driftSpeed: 0.95,
    transitionColorHex: "#6D94BA",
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
    taglineEn: "Handmade washi · Layered relief · Terracotta sun",
    taglineVi: "Giấy washi kem ấm · Phù điêu nhiều lớp · Mặt trời gốm",
    descriptionEn:
      "Tactile handmade washi-paper relief gallery in warm cream, oat and soft clay layers with delicate shadows and a suspended terracotta disc.",
    descriptionVi:
      "Không gian phù điêu giấy thủ công sắc kem ấm và đất gốm dịu nhẹ với các lớp núi cắt giấy xếp tầng cùng mặt trời đất nung.",
    moodEn: "Warm Washi Craft",
    moodVi: "Giấy Thủ Công Ấm Áp",
    accentHex: "#C47458",
    swatches: ["#EFE6DA", "#E3D4C2", "#BFA892", "#C47458"],
    gradient: {
      x0: 0,
      y0: 0,
      x1: 0,
      y1: 1,
      stops: [
        { offset: 0, color: "#EFE6DA" },
        { offset: 0.42, color: "#E5D7C6" },
        { offset: 0.78, color: "#D9C5B0" },
        { offset: 1, color: "#CCB69F" },
      ],
    },
    vignette: {
      midRgba: "rgba(176, 148, 122, 0.08)",
      edgeRgba: "rgba(126, 98, 76, 0.22)",
      innerRadiusRatio: 0.44,
    },
    lighting: {
      hemiSkyHex: 0xfff8ee,
      hemiGroundHex: 0xc6b09a,
      hemiIntensity: 1.02,
      sunHex: 0xfff3e2,
      sunIntensity: 1.04,
      rimHex: 0xd6a688,
      rimIntensity: 0.40,
      warmHex: 0xdc9272,
      warmIntensity: 0.30,
      shadowHex: 0x6c5442,
      shadowOpacity: 0.20,
      exposure: 0.96,
      wallSpillOpacityScale: 0.72,
    },
    readability: BRIGHT_READABILITY,
    driftSpeed: 0.8,
    transitionColorHex: "#E5D7C6",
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
    taglineEn: "Pearlescent silk · Seafoam mist · Quiet ripples",
    taglineVi: "Lụa ngọc trai · Sương ngọc bích · Sóng mềm",
    descriptionEn:
      "Luminous pearlescent atrium with flowing seafoam and misty-lilac silk currents, satin metallic ribbons and calm reflective ripples.",
    descriptionVi:
      "Không gian chất lỏng ánh ngọc trai dịu mắt với dòng lụa ngọc bích và tím khói chuyển động mềm mại cùng mặt hồ phản chiếu.",
    moodEn: "Pearlescent Silk",
    moodVi: "Lụa Ngọc Trai Dịu",
    accentHex: "#6EB8C2",
    swatches: ["#3B506A", "#566C86", "#7D7694", "#A4C6C8"],
    gradient: {
      x0: 0,
      y0: 0,
      x1: 1,
      y1: 1,
      stops: [
        { offset: 0, color: "#394E68" },
        { offset: 0.38, color: "#526882" },
        { offset: 0.72, color: "#6F6A88" },
        { offset: 1, color: "#446272" },
      ],
    },
    vignette: {
      midRgba: "rgba(38, 52, 74, 0.10)",
      edgeRgba: "rgba(22, 30, 48, 0.36)",
      innerRadiusRatio: 0.42,
    },
    lighting: {
      hemiSkyHex: 0xc2e2e8,
      hemiGroundHex: 0x484664,
      hemiIntensity: 0.92,
      sunHex: 0xf2f7ff,
      sunIntensity: 1.0,
      rimHex: 0x7ac6cc,
      rimIntensity: 0.46,
      warmHex: 0xc49ab6,
      warmIntensity: 0.30,
      shadowHex: 0x222c40,
      shadowOpacity: 0.22,
      exposure: 0.98,
      wallSpillOpacityScale: 0.88,
    },
    readability: MEDIUM_READABILITY,
    driftSpeed: 0.9,
    transitionColorHex: "#526882",
  },
  {
    id: "mushroom_valley",
    number: "15",
    category: "fantasy",
    nameEn: "Mushroom Valley",
    nameVi: "Thung Lũng Nấm Thần",
    taglineEn: "Twilight grove · Biolume canopies · Silent spores",
    taglineVi: "Rừng đêm dịu · Tán phát quang · Bào tử tĩnh",
    descriptionEn:
      "Quiet twilight botanical sanctuary with sculptural canopy ribs, muted seafoam and plum bioluminescent wash and slow drifting spores.",
    descriptionVi:
      "Thung lũng đêm trầm lắng với vòm tán điêu khắc mềm mại, sắc phát quang ngọc trầm và tím khói cùng làn bào tử bay chậm.",
    moodEn: "Twilight Biolume",
    moodVi: "Thung Lũng Đêm Dịu",
    accentHex: "#62BFA8",
    swatches: ["#0F0D1D", "#1E1936", "#468C84", "#8D6EA8"],
    gradient: {
      x0: 0,
      y0: 0,
      x1: 0,
      y1: 1,
      stops: [
        { offset: 0, color: "#0E0C1C" },
        { offset: 0.4, color: "#191530" },
        { offset: 0.74, color: "#1E1C38" },
        { offset: 1, color: "#0D1720" },
      ],
    },
    vignette: {
      midRgba: "rgba(12, 10, 26, 0.14)",
      edgeRgba: "rgba(7, 6, 16, 0.52)",
      innerRadiusRatio: 0.38,
    },
    lighting: {
      hemiSkyHex: 0x9888c8,
      hemiGroundHex: 0x0f1c20,
      hemiIntensity: 0.78,
      sunHex: 0xd2ece4,
      sunIntensity: 0.88,
      rimHex: 0x62bfa8,
      rimIntensity: 0.44,
      warmHex: 0x9c78c0,
      warmIntensity: 0.30,
      shadowHex: 0x070612,
      shadowOpacity: 0.27,
      exposure: 1.0,
      wallSpillOpacityScale: 1.04,
    },
    readability: DARK_READABILITY,
    driftSpeed: 0.85,
    transitionColorHex: "#1A1632",
  },
  {
    id: "ink_horizon",
    number: "16",
    category: "abstract",
    nameEn: "Ink Horizon",
    nameVi: "Chân Trời Thủy Mặc",
    taglineEn: "Xuan rice paper · Sumi-e peaks · Vermilion seal",
    taglineVi: "Giấy tuyên sáng dịu · Núi thủy mặc · Dấu ấn son",
    descriptionEn:
      "Serene sumi-e ink-wash panorama on soft Xuan rice paper with graded misty mountain silhouettes and a single quiet vermilion seal.",
    descriptionVi:
      "Tranh thủy mặc thanh tao trên nền giấy tuyên sáng dịu với các lớp núi mực loang mờ sương và dấu ấn son cổ điển.",
    moodEn: "Rice-Paper Sumi-e",
    moodVi: "Thủy Mặc Giấy Tuyên",
    accentHex: "#B6483E",
    swatches: ["#EAE6DF", "#DAD5CB", "#8A8C90", "#B6483E"],
    gradient: {
      x0: 0,
      y0: 0,
      x1: 0,
      y1: 1,
      stops: [
        { offset: 0, color: "#EAE6DF" },
        { offset: 0.42, color: "#DFDAD0" },
        { offset: 0.78, color: "#CFC9BE" },
        { offset: 1, color: "#BEB8AC" },
      ],
    },
    vignette: {
      midRgba: "rgba(154, 148, 138, 0.08)",
      edgeRgba: "rgba(104, 100, 94, 0.22)",
      innerRadiusRatio: 0.44,
    },
    lighting: {
      hemiSkyHex: 0xf6f3ed,
      hemiGroundHex: 0xb6b0a4,
      hemiIntensity: 1.0,
      sunHex: 0xfaf7f0,
      sunIntensity: 1.02,
      rimHex: 0xa4a8ae,
      rimIntensity: 0.38,
      warmHex: 0xc87a6e,
      warmIntensity: 0.24,
      shadowHex: 0x54565a,
      shadowOpacity: 0.20,
      exposure: 0.96,
      wallSpillOpacityScale: 0.72,
    },
    readability: BRIGHT_READABILITY,
    driftSpeed: 0.65,
    transitionColorHex: "#DFDAD0",
  },
  {
    id: "neon_afterglow",
    number: "17",
    category: "retro",
    isSignature: true,
    nameEn: "Neon Afterglow",
    nameVi: "Hào Quang Cyberpunk",
    taglineEn: "Noir atrium · Dusk horizon · Subtle neon glass",
    taglineVi: "Sảnh đêm tối giản · Chân trời tím trầm · Ánh kính dịu",
    descriptionEn:
      "Architectural neo-noir gallery overlooking a rain-hazed horizon, sleek smoked-glass portal frames and restrained rose-amber light lines.",
    descriptionVi:
      "Sảnh đêm hiện đại nhìn ra chân trời sương mưa với khung kính khói thanh mảnh và những dải sáng hồng-hổ phách tiết chế.",
    moodEn: "Neo-Noir Dusk",
    moodVi: "Đêm Đô Thị Tinh Tế",
    accentHex: "#D46E9C",
    swatches: ["#0B0916", "#1D1430", "#6B3860", "#58A6BC"],
    gradient: {
      x0: 0,
      y0: 0,
      x1: 0,
      y1: 1,
      stops: [
        { offset: 0, color: "#0B0916" },
        { offset: 0.42, color: "#19122B" },
        { offset: 0.72, color: "#2D1A3B" },
        { offset: 1, color: "#100C1E" },
      ],
    },
    vignette: {
      midRgba: "rgba(12, 8, 24, 0.14)",
      edgeRgba: "rgba(6, 4, 14, 0.54)",
      innerRadiusRatio: 0.38,
    },
    lighting: {
      hemiSkyHex: 0x8cb8d0,
      hemiGroundHex: 0x1d0f2b,
      hemiIntensity: 0.80,
      sunHex: 0xf0d6e6,
      sunIntensity: 0.92,
      rimHex: 0x5caec4,
      rimIntensity: 0.48,
      warmHex: 0xd46e9c,
      warmIntensity: 0.40,
      shadowHex: 0x070512,
      shadowOpacity: 0.28,
      exposure: 1.0,
      wallSpillOpacityScale: 1.06,
    },
    readability: DARK_READABILITY,
    driftSpeed: 0.95,
    transitionColorHex: "#1C1330",
  },
  {
    id: "clockwork_garden",
    number: "18",
    category: "architecture",
    isSignature: true,
    nameEn: "Clockwork Garden",
    nameVi: "Khu Vườn Bánh Răng",
    taglineEn: "Horological rotunda · Brass meridians · Warm mist",
    taglineVi: "Vòm đồng hồ cơ · Vòng đồng cổ · Sương ấm",
    descriptionEn:
      "Refined horological conservatory with precision brushed-brass meridian rings, architectural iron ribs and a slow silent pendulum.",
    descriptionVi:
      "Không gian đồng hồ cơ khí tinh xảo với vòng kinh tuyến đồng phay xước, khung vòm sắt cổ điển và nhịp chuyển động chậm rãi.",
    moodEn: "Horological Brass",
    moodVi: "Cơ Khí Cổ Điển",
    accentHex: "#CFA05E",
    swatches: ["#14100C", "#2C2016", "#8F6A3B", "#5C7E72"],
    gradient: {
      x0: 0,
      y0: 0,
      x1: 0.12,
      y1: 1,
      stops: [
        { offset: 0, color: "#17120D" },
        { offset: 0.4, color: "#2A1E15" },
        { offset: 0.74, color: "#36261A" },
        { offset: 1, color: "#19120C" },
      ],
    },
    vignette: {
      midRgba: "rgba(20, 14, 10, 0.14)",
      edgeRgba: "rgba(10, 7, 4, 0.54)",
      innerRadiusRatio: 0.39,
    },
    lighting: {
      hemiSkyHex: 0xe6c898,
      hemiGroundHex: 0x221810,
      hemiIntensity: 0.80,
      sunHex: 0xf4dcba,
      sunIntensity: 0.98,
      rimHex: 0x729c8e,
      rimIntensity: 0.40,
      warmHex: 0xd4964e,
      warmIntensity: 0.46,
      shadowHex: 0x0c0804,
      shadowOpacity: 0.28,
      exposure: 1.0,
      wallSpillOpacityScale: 1.02,
    },
    readability: DARK_READABILITY,
    driftSpeed: 0.8,
    transitionColorHex: "#2A1F16",
  },
  {
    id: "floating_kyoto",
    number: "19",
    category: "nature",
    isSignature: true,
    nameEn: "Floating Kyoto",
    nameVi: "Kyoto Lơ Lửng",
    taglineEn: "Vermilion torii · Luminous rose dusk · Mirror pond",
    taglineVi: "Cổng torii son · Hoàng hôn hồng tím · Hồ gương",
    descriptionEn:
      "Luminous Kyoto twilight sanctuary with sleek vermilion torii silhouettes, layered dusk hills, reactive mirror water and drifting blossoms.",
    descriptionVi:
      "Cảnh thiền Kyoto hoàng hôn rạng dịu với dáng cổng torii son tối giản, dãy núi tím lam xa xăm, mặt hồ gương và cánh hoa rơi nhẹ.",
    moodEn: "Luminous Zen Dusk",
    moodVi: "Thiền Cảnh Hoàng Hôn",
    accentHex: "#DE849A",
    swatches: ["#343054", "#5E4764", "#AE6E7C", "#E2B286"],
    gradient: {
      x0: 0,
      y0: 0,
      x1: 0,
      y1: 1,
      stops: [
        { offset: 0, color: "#302D50" },
        { offset: 0.38, color: "#524160" },
        { offset: 0.72, color: "#926270" },
        { offset: 1, color: "#423E5A" },
      ],
    },
    vignette: {
      midRgba: "rgba(38, 32, 58, 0.10)",
      edgeRgba: "rgba(22, 18, 38, 0.36)",
      innerRadiusRatio: 0.42,
    },
    lighting: {
      hemiSkyHex: 0xf4d4e0,
      hemiGroundHex: 0x423a56,
      hemiIntensity: 0.92,
      sunHex: 0xffe4d6,
      sunIntensity: 1.0,
      rimHex: 0xe694ac,
      rimIntensity: 0.46,
      warmHex: 0xe6b078,
      warmIntensity: 0.38,
      shadowHex: 0x201c34,
      shadowOpacity: 0.22,
      exposure: 0.98,
      wallSpillOpacityScale: 0.88,
    },
    readability: MEDIUM_READABILITY,
    driftSpeed: 0.85,
    transitionColorHex: "#584462",
  },
  {
    id: "kaleidoscope",
    number: "20",
    category: "abstract",
    isSignature: true,
    nameEn: "Kaleidoscope",
    nameVi: "Kính Vạn Hoa",
    taglineEn: "Smoked prism · Architectural mandala · Soft refraction",
    taglineVi: "Lăng kính khói · Vòng hình học · Khúc xạ dịu",
    descriptionEn:
      "Refined architectural prism chamber of concentric smoked-glass rings and restrained spectral light caustics breathing with the music.",
    descriptionVi:
      "Không gian lăng kính kiến trúc sang trọng với các vòng kính khói đồng tâm và dải khúc xạ quang phổ dịu mắt thở theo nhịp nhạc.",
    moodEn: "Smoked Prism",
    moodVi: "Lăng Kính Trầm Dịu",
    accentHex: "#6BC6C4",
    swatches: ["#0D0B1C", "#22183E", "#487E8C", "#B06C98"],
    gradient: {
      x0: 0,
      y0: 0,
      x1: 1,
      y1: 1,
      stops: [
        { offset: 0, color: "#0D0A1B" },
        { offset: 0.38, color: "#1C1436" },
        { offset: 0.72, color: "#15253B" },
        { offset: 1, color: "#0B0818" },
      ],
    },
    vignette: {
      midRgba: "rgba(12, 9, 26, 0.14)",
      edgeRgba: "rgba(6, 4, 16, 0.52)",
      innerRadiusRatio: 0.38,
    },
    lighting: {
      hemiSkyHex: 0x90d0d4,
      hemiGroundHex: 0x1c1234,
      hemiIntensity: 0.82,
      sunHex: 0xeee8f8,
      sunIntensity: 0.94,
      rimHex: 0x6bc6c4,
      rimIntensity: 0.48,
      warmHex: 0xc47aa8,
      warmIntensity: 0.34,
      shadowHex: 0x070512,
      shadowOpacity: 0.26,
      exposure: 1.0,
      wallSpillOpacityScale: 1.04,
    },
    readability: DARK_READABILITY,
    driftSpeed: 0.9,
    transitionColorHex: "#1C1536",
  },
  {
    id: "last_orbit",
    number: "21",
    category: "celestial",
    isSignature: true,
    nameEn: "Last Orbit",
    nameVi: "Quỹ Đạo Cuối Cùng",
    taglineEn: "Observatory viewport · Ringed horizon · Quiet cosmos",
    taglineVi: "Cửa sổ quỹ đạo · Hành tinh vành đai · Tĩnh lặng",
    descriptionEn:
      "Sleek orbital observatory viewport framing a distant ringed planet, curved brushed-titanium framing ribs and serene deep-space haze.",
    descriptionVi:
      "Khung cửa sổ trạm quan sát quỹ đạo tinh xảo nhìn ra hành tinh vành đai xa xăm trong bầu không gian sâu thẳm và yên tĩnh.",
    moodEn: "Orbital Minimal",
    moodVi: "Quỹ Đạo Tối Giản",
    accentHex: "#6EB2DC",
    swatches: ["#060A14", "#111D32", "#4B7FA0", "#C88E5A"],
    gradient: {
      x0: 0,
      y0: 0,
      x1: 0.25,
      y1: 1,
      stops: [
        { offset: 0, color: "#050912" },
        { offset: 0.4, color: "#0C1628" },
        { offset: 0.76, color: "#122138" },
        { offset: 1, color: "#050912" },
      ],
    },
    vignette: {
      midRgba: "rgba(5, 10, 22, 0.14)",
      edgeRgba: "rgba(2, 4, 12, 0.56)",
      innerRadiusRatio: 0.38,
    },
    lighting: {
      hemiSkyHex: 0x86bddc,
      hemiGroundHex: 0x0c1424,
      hemiIntensity: 0.78,
      sunHex: 0xe6f2fa,
      sunIntensity: 0.94,
      rimHex: 0x6eb2dc,
      rimIntensity: 0.50,
      warmHex: 0xc88e5a,
      warmIntensity: 0.34,
      shadowHex: 0x03060e,
      shadowOpacity: 0.29,
      exposure: 1.0,
      wallSpillOpacityScale: 1.04,
    },
    readability: DARK_READABILITY,
    driftSpeed: 0.7,
    transitionColorHex: "#0E1A30",
  },
  {
    id: "candy_dimension",
    number: "22",
    category: "fantasy",
    isSignature: true,
    nameEn: "Candy Dimension",
    nameVi: "Thế Giới Kẹo Ngọt",
    taglineEn: "Pastel patisserie · Frosted rose arches · Pistachio mist",
    taglineVi: "Tiệm bánh pastel · Vòm hồng kem · Sương bạc hà",
    descriptionEn:
      "Refined Parisian pastel patisserie atrium in soft macaron rose, pistachio cream and champagne gold arches with gentle pearl shimmer.",
    descriptionVi:
      "Không gian tiệm bánh nghệ thuật sắc hồng macaron, kem bạc hà dịu nhẹ và vòm vàng champagne tinh tế, ngọt ngào mà không chói mắt.",
    moodEn: "Soft Patisserie",
    moodVi: "Pastel Ngọt Dịu",
    accentHex: "#CE6F94",
    swatches: ["#F0DCE5", "#E4D1E2", "#C9DDD6", "#D9A882"],
    gradient: {
      x0: 0,
      y0: 0,
      x1: 0.1,
      y1: 1,
      stops: [
        { offset: 0, color: "#F0DCE5" },
        { offset: 0.38, color: "#E5D3E3" },
        { offset: 0.74, color: "#D4E1DC" },
        { offset: 1, color: "#DDD0DC" },
      ],
    },
    vignette: {
      midRgba: "rgba(180, 152, 174, 0.08)",
      edgeRgba: "rgba(128, 102, 126, 0.22)",
      innerRadiusRatio: 0.44,
    },
    lighting: {
      hemiSkyHex: 0xfff2f7,
      hemiGroundHex: 0xc2b6c6,
      hemiIntensity: 1.02,
      sunHex: 0xfff7ee,
      sunIntensity: 1.04,
      rimHex: 0x90c8bc,
      rimIntensity: 0.44,
      warmHex: 0xe89eb8,
      warmIntensity: 0.32,
      shadowHex: 0x68526c,
      shadowOpacity: 0.19,
      exposure: 0.96,
      wallSpillOpacityScale: 0.72,
    },
    readability: BRIGHT_READABILITY,
    driftSpeed: 0.9,
    transitionColorHex: "#E5D3E3",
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
