import type { MaterialType } from "../engine/types.ts";

export type BarShapeId =
  | "wall_shelf"
  | "piano_key"
  | "neon_plinth"
  | "resonator_xylo"
  | "crystal_prism"
  | "slender_bar";

export type BarStyleId =
  | "murano_crystal"
  | "artisan_marimba"
  | "celadon_porcelain"
  | "sculpted_brass"
  | "kintsugi_stone"
  | "aurora_ribbon";

export type BallStyleId =
  | "obsidian_chrome"
  | "murano_orb"
  | "kintsugi_pearl"
  | "brushed_gold"
  | "jade_marble"
  | "celestial_opal";

export type TrailStyleId =
  | "silk_ribbon"
  | "stardust_mist"
  | "gold_calligraphy"
  | "prism_wake"
  | "minimal_pure";

export type ImpactStyleId =
  | "golden_ripple"
  | "water_caustic"
  | "kintsugi_bloom"
  | "zen_whisper";

export type HardwareStyleId =
  | "atelier_brass"
  | "porcelain_jade"
  | "obsidian_gold"
  | "frosted_crystal";

export type PbrTextureKind =
  | "crystal"
  | "wood"
  | "porcelain"
  | "brushed_metal"
  | "kintsugi"
  | "jade";

export interface InstrumentStyleSelection {
  barShape: BarShapeId;
  barStyle: BarStyleId;
  ballStyle: BallStyleId;
  trailStyle: TrailStyleId;
  impactStyle: ImpactStyleId;
  hardwareStyle: HardwareStyleId;
}

export interface StyleOptionMeta<TId extends string> {
  id: TId;
  nameEn: string;
  nameVi: string;
  descEn: string;
  descVi: string;
  swatches: [string, string, string];
  accentHex: string;
}

export interface StyleCollectionPreset {
  id: string;
  nameEn: string;
  nameVi: string;
  descEn: string;
  descVi: string;
  swatches: [string, string, string, string];
  accentHex: string;
  selection: InstrumentStyleSelection;
}

export interface StyledBarTone {
  id: string;
  baseHex: number;
  litHex: number;
  emissiveHex: number;
  coreHex: number;
  collarHex: number;
  css: string;
  topCss: string;
  midCss: string;
  botCss: string;
  edgeCss: string;
  rgb: string;
}

export interface BarStyleVisualSpec {
  id: BarStyleId;
  textureKind: PbrTextureKind;
  roughness: number;
  metalness: number;
  clearcoat: number;
  clearcoatRoughness: number;
  iridescence: number;
  opacity: number;
  ior: number;
  bumpScale: number;
  envMapIntensity: number;
  hasDewdropCharm: boolean;
  hasEndFerrule: boolean;
  archRatio: number;
  tones: readonly StyledBarTone[];
}

export interface HardwareVisualSpec {
  id: HardwareStyleId;
  textureKind: PbrTextureKind;
  collarHex: number;
  domeHex: number;
  domeLitHex: number;
  prismHex: number;
  prismLitHex: number;
  railPrimaryHex: number;
  railTrimHex: number;
  emitterFaceHex: number;
  accentCss: string;
  metalness: number;
  roughness: number;
  clearcoat: number;
}

export const DEFAULT_INSTRUMENT_STYLE: InstrumentStyleSelection = {
  barShape: "wall_shelf",
  barStyle: "murano_crystal",
  ballStyle: "obsidian_chrome",
  trailStyle: "silk_ribbon",
  impactStyle: "golden_ripple",
  hardwareStyle: "atelier_brass",
};

export const BAR_SHAPE_OPTIONS: readonly StyleOptionMeta<BarShapeId>[] = [
  {
    id: "wall_shelf",
    nameEn: "Cantilevered Paddle",
    nameVi: "Thanh Nhạc Chĩa Nổi",
    descEn: "Anchored to the wall on one end and cantilevered outward on a sleek dark boom with dual risers",
    descVi: "Gắn 1 đầu vào tường, chĩa nổi về phía đối diện trên trục đỡ kim loại tối màu như bàn phím không trung",
    swatches: ["#7C58D6", "#DFB972", "#283044"],
    accentHex: "#A786F8",
  },
  {
    id: "piano_key",
    nameEn: "Piano Key Block",
    nameVi: "Phím Đàn Piano",
    descEn: "Cantilevered acoustic key block with dark chassis base that visibly depresses on impact",
    descVi: "Khối phím đàn vươn nổi kèm đế chìm tối màu, nhấn nhún xuống rõ rệt khi bóng rơi chạm",
    swatches: ["#EAE6EE", "#3E92E8", "#1A2030"],
    accentHex: "#62AEFA",
  },
  {
    id: "neon_plinth",
    nameEn: "Architectural Lightbox",
    nameVi: "Bệ Hộp Đèn",
    descEn: "Dark matte metal cradle framing a full-length luminous acrylic diffuser light-bar",
    descVi: "Khung kim loại tối màu ôm trọn lõi hộp đèn phát sáng rực rỡ hắt màu ra nền phía sau",
    swatches: ["#F07EAC", "#52A4FA", "#1C2132"],
    accentHex: "#F07EAC",
  },
  {
    id: "resonator_xylo",
    nameEn: "Resonator Xylophone",
    nameVi: "Mộc Cầm Ống Cộng Hưởng",
    descEn: "Beveled acoustic tone plank over felt cushions with staggered metallic organ pipes below",
    descVi: "Tấm phím phẳng vát cạnh trên gối đệm kèm dàn ống cộng hưởng kim loại bậc thang bên dưới",
    swatches: ["#C8955E", "#DFB972", "#624432"],
    accentHex: "#E0AE6E",
  },
  {
    id: "crystal_prism",
    nameEn: "Beveled Crystal Slab",
    nameVi: "Khối Pha Lê Vát Cạnh",
    descEn: "Sharp faceted architectural prism slab with flat strike top & machined side clamps",
    descVi: "Thanh pha lê đa diện vát cạnh sắc sảo, mặt gõ phẳng & kẹp giữ hiện đại hai đầu",
    swatches: ["#44D49A", "#A786F8", "#E6F4FF"],
    accentHex: "#5AD8A8",
  },
  {
    id: "slender_bar",
    nameEn: "Classic Slender Bar",
    nameVi: "Thanh Mảnh Cổ Điển",
    descEn: "Minimalist straight slender rounded percussion bar with refined turned end ferrules",
    descVi: "Thanh nhạc thẳng mảnh bo tròn cổ điển với cổ đồng tiện gọn và giọt sương pha lê",
    swatches: ["#B8D8F8", "#DFB972", "#7C58D6"],
    accentHex: "#B8D8F8",
  },
];

export const BAR_STYLE_OPTIONS: readonly StyleOptionMeta<BarStyleId>[] = [
  {
    id: "murano_crystal",
    nameEn: "Murano Blown Glass",
    nameVi: "Pha Lê Giọt Sương",
    descEn: "Sleek straight blown-glass chimes with slim gold ferrules & glass dewdrops",
    descVi: "Thanh pha lê thẳng thon gọn, cổ đồng mảnh tiện tròn & giọt sương pha lê",
    swatches: ["#9D5CFF", "#1C96FF", "#FFAA1D"],
    accentHex: "#B070FF",
  },
  {
    id: "artisan_marimba",
    nameEn: "Artisan Tonewood",
    nameVi: "Gỗ Marimba Thủ Công",
    descEn: "Slender straight cathedral-grained walnut, maple & rosewood acoustic tone bars",
    descVi: "Thanh gỗ thẳng thon gọn vân óc chó, thích & cẩm lai phủ dầu mờ & chốt đồng",
    swatches: ["#E05A34", "#F7B538", "#FF784E"],
    accentHex: "#F7B538",
  },
  {
    id: "celadon_porcelain",
    nameEn: "Celadon Porcelain",
    nameVi: "Gốm Sứ Thanh Ngọc",
    descEn: "Slim kiln-fired straight ceramic bars with soft mineral craquelure & gilded tips",
    descVi: "Thanh sứ nung thẳng thon gọn, men rạn ngọc bích tự nhiên & viền vàng mảnh",
    swatches: ["#20D49E", "#3596FF", "#FF6B94"],
    accentHex: "#2EE0AA",
  },
  {
    id: "sculpted_brass",
    nameEn: "Brushed Atelier Brass",
    nameVi: "Đồng Phay Nghệ Nhân",
    descEn: "Slim hairline-brushed gold, copper & titanium straight resonator blades",
    descVi: "Thanh cộng hưởng kim loại thẳng thon phay xước mịn (vàng, đồng đỏ, titan)",
    swatches: ["#FFC83D", "#FF7652", "#4EB8FF"],
    accentHex: "#FFC83D",
  },
  {
    id: "kintsugi_stone",
    nameEn: "Kintsugi River Stone",
    nameVi: "Đá Kintsugi Vàng",
    descEn: "Slender velvety slate, jade & alabaster bars laced with luminous gold seams",
    descVi: "Thanh đá cuội thẳng thon mịn lì khắc đường ghép vàng Kintsugi bừng sáng khi gõ",
    swatches: ["#2B82F0", "#FFC438", "#1CC48B"],
    accentHex: "#FFC438",
  },
  {
    id: "aurora_ribbon",
    nameEn: "Frosted Opal Silk",
    nameVi: "Lụa Thạch Anh Mờ",
    descEn: "Ultra-slim frosted quartz straight ribbons with pearlescent glow & pearl tips",
    descVi: "Dải thạch anh mờ thẳng mảnh ánh ngọc trai dịu nhẹ & hạt châu hai đầu",
    swatches: ["#3AC8FF", "#C06EFF", "#FF66B2"],
    accentHex: "#66D8FF",
  },
];

export const BALL_STYLE_OPTIONS: readonly StyleOptionMeta<BallStyleId>[] = [
  {
    id: "obsidian_chrome",
    nameEn: "Obsidian Chrome",
    nameVi: "Bạc Gương Lõi Đồng",
    descEn: "Liquid-polished titanium-chrome orb with recessed warm bronze core",
    descVi: "Bi kim loại titan bóng gương kèm rãnh xích đạo và lõi đồng ấm",
    swatches: ["#A8B8D4", "#D89A58", "#2B3246"],
    accentHex: "#B5C6E0",
  },
  {
    id: "murano_orb",
    nameEn: "Murano Dew Orb",
    nameVi: "Ngọc Thủy Tinh",
    descEn: "Crystal-clear blown glass sphere cradling an inner luminous amber pearl",
    descVi: "Cầu thủy tinh trong mịn ôm trọn hạt ngọc ánh vàng ấm bên trong",
    swatches: ["#D4E8FF", "#FFE1A8", "#7A9CE0"],
    accentHex: "#B9DCFF",
  },
  {
    id: "kintsugi_pearl",
    nameEn: "Kintsugi Porcelain",
    nameVi: "Ngọc Sứ Kintsugi",
    descEn: "Velvety dark lacquer-stone orb traced with gleaming molten gold lines",
    descVi: "Bi gốm đen mịn lì điểm đường vân vàng kim Kintsugi óng ánh khi lăn",
    swatches: ["#2A2F3A", "#E8C06E", "#4A5264"],
    accentHex: "#E8C06E",
  },
  {
    id: "brushed_gold",
    nameEn: "Turned Brass Mallet",
    nameVi: "Cầu Đồng Phay",
    descEn: "True conductor brushed antique gold orb with fine satin grooves",
    descVi: "Quả cầu đồng vàng phay xước mịn theo phong cách nhạc cụ giao hưởng",
    swatches: ["#E5BE70", "#B8893D", "#FFF0C8"],
    accentHex: "#E5BE70",
  },
  {
    id: "jade_marble",
    nameEn: "Imperial Jade Stone",
    nameVi: "Ngọc Bích Tự Nhiên",
    descEn: "Hand-polished veined emerald jade sphere with deep glossy kiln glaze",
    descVi: "Viên ngọc bích mài bóng tự nhiên có vân mây sâu và độ bóng men mịn",
    swatches: ["#3EA882", "#9EE4C6", "#1D5E47"],
    accentHex: "#5BC9A0",
  },
  {
    id: "celestial_opal",
    nameEn: "Moonstone Opal",
    nameVi: "Ngọc Opal Ánh Trăng",
    descEn: "Silky pearlescent moonstone orb framed by a smooth floating golden halo",
    descVi: "Cầu đá mặt trăng ánh ngũ sắc dịu cùng vòng hào quang đồng mảnh quay quanh",
    swatches: ["#E2ECFA", "#DFC6F5", "#E8C684"],
    accentHex: "#DEC8FA",
  },
];

export const TRAIL_STYLE_OPTIONS: readonly StyleOptionMeta<TrailStyleId>[] = [
  {
    id: "silk_ribbon",
    nameEn: "Silk Light Ribbon",
    nameVi: "Dải Lụa Ánh Sáng",
    descEn: "Smooth tapered translucent satin ribbon tracing every bounce arc",
    descVi: "Dải lụa ánh sáng thuôn mượt uốn theo từng nhịp nảy của quả bóng",
    swatches: ["#B8CCFA", "#E0EAFF", "#6882C2"],
    accentHex: "#B8CCFA",
  },
  {
    id: "stardust_mist",
    nameEn: "Stardust Droplets",
    nameVi: "Bụi Sao Mịn",
    descEn: "Delicate stream of soft glowing dew droplets trailing along the arc",
    descVi: "Chuỗi hạt sương phát sáng mịn màng lơ lửng theo quỹ đạo bay",
    swatches: ["#FFF0C8", "#D0E4FF", "#A8B8E0"],
    accentHex: "#FFE8B8",
  },
  {
    id: "gold_calligraphy",
    nameEn: "Golden Brushstroke",
    nameVi: "Nét Bút Vàng",
    descEn: "Warm champagne-gold calligraphic ink ribbon with soft tapering tail",
    descVi: "Dải mực vàng sâm-panh ấm áp thuôn nhọn mềm mại như nét thư pháp",
    swatches: ["#F2C97D", "#FFE8B5", "#A67C3A"],
    accentHex: "#F2C97D",
  },
  {
    id: "prism_wake",
    nameEn: "Twin Harmonic Wake",
    nameVi: "Sóng Đôi Hòa Âm",
    descEn: "Dual parallel whisper-thin acoustic filaments following the flight path",
    descVi: "Hai sợi sóng âm mảnh song song uốn lượn nhẹ nhàng phía sau bóng",
    swatches: ["#A8E0FA", "#D8B8FA", "#76A4D8"],
    accentHex: "#A8E0FA",
  },
  {
    id: "minimal_pure",
    nameEn: "Pure Whisper",
    nameVi: "Tối Giản Tinh Khiết",
    descEn: "Ultra-subtle translucent hair-thin trace for distraction-free focus",
    descVi: "Vệt chuyển động siêu mảnh, thanh lịch để tập trung hoàn toàn vào nhạc cụ",
    swatches: ["#D8E0EE", "#9AA6BA", "#5C687C"],
    accentHex: "#CBD5E6",
  },
];

export const IMPACT_STYLE_OPTIONS: readonly StyleOptionMeta<ImpactStyleId>[] = [
  {
    id: "golden_ripple",
    nameEn: "Golden Acoustic Ripples",
    nameVi: "Sóng Vàng Đồng Tâm",
    descEn: "Warm golden contact flare, triple concentric rings & floating sparkles",
    descVi: "Tia sáng vàng ấm tại điểm chạm, 3 vòng sóng đồng tâm & bụi sao bay lên",
    swatches: ["#FFE6A6", "#F2B854", "#FFF8E4"],
    accentHex: "#FFE099",
  },
  {
    id: "water_caustic",
    nameEn: "Dewdrop Ripples",
    nameVi: "Gợn Sóng Giọt Sương",
    descEn: "Silky translucent liquid rings tinted to each bar with rising glass mist",
    descVi: "Vòng sóng nước pha lê mang màu riêng từng thanh nhạc kèm hạt sương nhẹ",
    swatches: ["#A8E6FF", "#7AC8F5", "#E8F9FF"],
    accentHex: "#9BE0FF",
  },
  {
    id: "kintsugi_bloom",
    nameEn: "Kintsugi Ember Bloom",
    nameVi: "Bừng Sáng Kintsugi",
    descEn: "Rich warm molten-gold internal wave surging through the bar with embers",
    descVi: "Làn sóng ánh vàng ấm lan tỏa từ lõi thanh nhạc cùng hạt đốm ấm dịu",
    swatches: ["#FFB85C", "#FFE099", "#D97B2B"],
    accentHex: "#FFB85C",
  },
  {
    id: "zen_whisper",
    nameEn: "Zen Harmonic Ring",
    nameVi: "Thiền Tĩnh Tối Giản",
    descEn: "Restrained single crisp acoustic ring & calm internal bar illumination",
    descVi: "Một vòng sóng thanh thoát duy nhất & ánh sáng nội tại dịu nhẹ",
    swatches: ["#E8EEF8", "#B4C2D8", "#FFFFFF"],
    accentHex: "#DCE6F5",
  },
];

export const HARDWARE_STYLE_OPTIONS: readonly StyleOptionMeta<HardwareStyleId>[] = [
  {
    id: "atelier_brass",
    nameEn: "Atelier Brushed Brass",
    nameVi: "Đồng Thủ Công",
    descEn: "Warm brushed champagne brass fittings, smoked glass domes & pearl cores",
    descVi: "Khung đồng phay sâm-panh, vòm kính khói mượt & lõi ngọc trai ấm",
    swatches: ["#D9B472", "#6A768C", "#EFE6D8"],
    accentHex: "#D9B472",
  },
  {
    id: "porcelain_jade",
    nameEn: "Porcelain & Jade",
    nameVi: "Sứ Ngọc Thanh Nhã",
    descEn: "Glazed celadon ceramic bumpers, smooth jade teardrops & ivory emitters",
    descVi: "Bumper gốm thanh ngọc, lăng kính ngọc bích bo mượt & đầu phát sứ trắng",
    swatches: ["#7BC0A8", "#ECE7DD", "#D9BA7C"],
    accentHex: "#7BC0A8",
  },
  {
    id: "obsidian_gold",
    nameEn: "Obsidian & Gold",
    nameVi: "Hắc Diện Thạch & Vàng",
    descEn: "Velvety volcanic obsidian housings accented with gleaming gold trim rings",
    descVi: "Khung đá obsidian đen mịn lì kết hợp viền vàng kim tinh xảo",
    swatches: ["#2B303D", "#E5BC6A", "#50596E"],
    accentHex: "#E5BC6A",
  },
  {
    id: "frosted_crystal",
    nameEn: "Frosted Silver Glass",
    nameVi: "Thủy Tinh Mờ & Bạc",
    descEn: "Satin frosted glass prisms, pearlescent domes & brushed platinum rails",
    descVi: "Lăng kính thủy tinh mờ, vòm ngọc trai ánh bạc & thanh ray bạch kim mịn",
    swatches: ["#C8D8EC", "#E8F0FA", "#8BA2BE"],
    accentHex: "#C8D8EC",
  },
];

export const STYLE_COLLECTIONS: readonly StyleCollectionPreset[] = [
  {
    id: "murano_atelier",
    nameEn: "Murano Dew Glass",
    nameVi: "Pha Lê Giọt Sương",
    descEn: "Hand-blown curved glass bars, obsidian-chrome orb & golden acoustic ripples",
    descVi: "Thanh thủy tinh thổi uốn mượt, bi bạc gương & sóng âm vàng đồng tâm",
    swatches: ["#7C58D6", "#3E92E8", "#E6B86A", "#B8CCFA"],
    accentHex: "#A786F8",
    selection: {
      barShape: "wall_shelf",
      barStyle: "murano_crystal",
      ballStyle: "obsidian_chrome",
      trailStyle: "silk_ribbon",
      impactStyle: "golden_ripple",
      hardwareStyle: "atelier_brass",
    },
  },
  {
    id: "luthier_wood",
    nameEn: "Artisan Luthier",
    nameVi: "Xưởng Gỗ Marimba",
    descEn: "Resonator xylophone pipes, oiled walnut tonewoods, brass orb & warm glow",
    descVi: "Mộc cầm ống cộng hưởng gỗ óc chó, cầu đồng phay & ánh sáng vàng ấm",
    swatches: ["#9C6338", "#C8955E", "#E5BE70", "#FFB85C"],
    accentHex: "#E0AE6E",
    selection: {
      barShape: "resonator_xylo",
      barStyle: "artisan_marimba",
      ballStyle: "brushed_gold",
      trailStyle: "gold_calligraphy",
      impactStyle: "kintsugi_bloom",
      hardwareStyle: "atelier_brass",
    },
  },
  {
    id: "celadon_kiln",
    nameEn: "Celadon Kiln",
    nameVi: "Gốm Sứ Thanh Ngọc",
    descEn: "Cantilevered porcelain piano keys, veined jade orb & silky dew ripples",
    descVi: "Phím đàn gốm thanh ngọc nổi khối, viên ngọc bích & gợn sóng giọt sương",
    swatches: ["#7BB8A2", "#6F96C9", "#3EA882", "#A8E6FF"],
    accentHex: "#82CEB4",
    selection: {
      barShape: "piano_key",
      barStyle: "celadon_porcelain",
      ballStyle: "jade_marble",
      trailStyle: "stardust_mist",
      impactStyle: "water_caustic",
      hardwareStyle: "porcelain_jade",
    },
  },
  {
    id: "kintsugi_gold",
    nameEn: "Kintsugi Sanctuary",
    nameVi: "Kintsugi Hoàng Kim",
    descEn: "Faceted river-stone prism slabs with glowing gold seams & obsidian hardware",
    descVi: "Khối đá vát cạnh ghép vàng Kintsugi, bi sứ đen vân vàng & khung hắc diện thạch",
    swatches: ["#343C4A", "#E5BC6A", "#4A7868", "#FFB85C"],
    accentHex: "#ECC472",
    selection: {
      barShape: "crystal_prism",
      barStyle: "kintsugi_stone",
      ballStyle: "kintsugi_pearl",
      trailStyle: "gold_calligraphy",
      impactStyle: "kintsugi_bloom",
      hardwareStyle: "obsidian_gold",
    },
  },
  {
    id: "symphony_brass",
    nameEn: "Symphony Brass",
    nameVi: "Đồng Phay Hộp Đèn",
    descEn: "Architectural brushed-brass lightboxes, chrome orb & twin harmonic wake",
    descVi: "Bệ hộp đèn đồng phay nghệ nhân, bi bạc gương & sóng đôi hòa âm",
    swatches: ["#D9B268", "#CE7E60", "#A6B2C4", "#A8E0FA"],
    accentHex: "#E2BE74",
    selection: {
      barShape: "neon_plinth",
      barStyle: "sculpted_brass",
      ballStyle: "obsidian_chrome",
      trailStyle: "prism_wake",
      impactStyle: "golden_ripple",
      hardwareStyle: "atelier_brass",
    },
  },
  {
    id: "moonlight_opal",
    nameEn: "Moonlight Opal",
    nameVi: "Lụa Ánh Trăng",
    descEn: "Classic slender iridescent quartz chimes, moonstone orb & serene ripples",
    descVi: "Thanh thạch anh mờ cổ điển ánh ngọc trai, cầu đá mặt trăng & sóng âm dịu",
    swatches: ["#B8D8F8", "#D9B8F5", "#E2ECFA", "#F4C6D8"],
    accentHex: "#C6DCFA",
    selection: {
      barShape: "slender_bar",
      barStyle: "aurora_ribbon",
      ballStyle: "celestial_opal",
      trailStyle: "stardust_mist",
      impactStyle: "zen_whisper",
      hardwareStyle: "frosted_crystal",
    },
  },
];

export const BAR_STYLE_SPECS: Record<BarStyleId, BarStyleVisualSpec> = {
  murano_crystal: {
    id: "murano_crystal",
    textureKind: "crystal",
    roughness: 0.06,
    metalness: 0.08,
    clearcoat: 1.0,
    clearcoatRoughness: 0.02,
    iridescence: 0.34,
    opacity: 0.92,
    ior: 1.56,
    bumpScale: 0.1,
    envMapIntensity: 1.8,
    hasDewdropCharm: true,
    hasEndFerrule: true,
    archRatio: 0,
    tones: [
      { id: "amethyst", baseHex: 0x8d4cff, litHex: 0xd9b3ff, emissiveHex: 0xae64ff, coreHex: 0xf4e6ff, collarHex: 0xebb960, css: "#B474FF", topCss: "#BC82FF", midCss: "#8D4CFF", botCss: "#5522B8", edgeCss: "#33107A", rgb: "180, 116, 255" },
      { id: "amber", baseHex: 0xff9b18, litHex: 0xffe28a, emissiveHex: 0xffb824, coreHex: 0xfff4c2, collarHex: 0xebb960, css: "#FFB830", topCss: "#FFC648", midCss: "#FF9B18", botCss: "#B85C06", edgeCss: "#7A3900", rgb: "255, 184, 48" },
      { id: "sapphire", baseHex: 0x1688ff, litHex: 0x8cd2ff, emissiveHex: 0x2ca8ff, coreHex: 0xdcf4ff, collarHex: 0xe6be72, css: "#38AAFF", topCss: "#52B8FF", midCss: "#1688FF", botCss: "#0A4EB0", edgeCss: "#052E6E", rgb: "56, 170, 255" },
      { id: "rose", baseHex: 0xff3b82, litHex: 0xffa8ca, emissiveHex: 0xff5498, coreHex: 0xffe0ee, collarHex: 0xeda078, css: "#FF5C9E", topCss: "#FF72AC", midCss: "#FF3B82", botCss: "#AD1A52", edgeCss: "#6E0B32", rgb: "255, 92, 158" },
      { id: "emerald", baseHex: 0x10d484, litHex: 0x82ffcb, emissiveHex: 0x20f09c, coreHex: 0xdcffef, collarHex: 0xebb960, css: "#26EA9C", topCss: "#46F2AE", midCss: "#10D484", botCss: "#08804E", edgeCss: "#044F30", rgb: "38, 234, 156" },
      { id: "moon_ice", baseHex: 0x24c6ff, litHex: 0xb4eeff, emissiveHex: 0x48dcff, coreHex: 0xebfbff, collarHex: 0xdbe6f6, css: "#52DEFF", topCss: "#78E8FF", midCss: "#24C6FF", botCss: "#0E7AA8", edgeCss: "#074B6B", rgb: "82, 222, 255" },
    ],
  },
  artisan_marimba: {
    id: "artisan_marimba",
    textureKind: "wood",
    roughness: 0.46,
    metalness: 0.02,
    clearcoat: 0.3,
    clearcoatRoughness: 0.3,
    iridescence: 0.0,
    opacity: 1.0,
    ior: 1.44,
    bumpScale: 0.38,
    envMapIntensity: 1.05,
    hasDewdropCharm: false,
    hasEndFerrule: true,
    archRatio: 0,
    tones: [
      { id: "rosewood", baseHex: 0xd44b2c, litHex: 0xff9e7a, emissiveHex: 0xff6a3c, coreHex: 0xffe0c2, collarHex: 0xebb960, css: "#F26E48", topCss: "#E8643E", midCss: "#D44B2C", botCss: "#8C2914", edgeCss: "#591608", rgb: "242, 110, 72" },
      { id: "honey_maple", baseHex: 0xf4a82a, litHex: 0xffe38a, emissiveHex: 0xffc038, coreHex: 0xfff3c4, collarHex: 0xebb960, css: "#FFC042", topCss: "#FFC854", midCss: "#F4A82A", botCss: "#A8660C", edgeCss: "#6E4004", rgb: "255, 192, 66" },
      { id: "smoked_walnut", baseHex: 0xb8582a, litHex: 0xffb47e, emissiveHex: 0xf27d38, coreHex: 0xffe2be, collarHex: 0xebb960, css: "#E68246", topCss: "#D4703A", midCss: "#B8582A", botCss: "#783214", edgeCss: "#4D1E0A", rgb: "230, 130, 70" },
      { id: "cherry_wood", baseHex: 0xeb563a, litHex: 0xffa890, emissiveHex: 0xff704e, coreHex: 0xffe4d0, collarHex: 0xeda078, css: "#FF7656", topCss: "#FA6E50", midCss: "#EB563A", botCss: "#9C2C18", edgeCss: "#63180A", rgb: "255, 118, 86" },
      { id: "hinoki", baseHex: 0xf6c24a, litHex: 0xfff0a4, emissiveHex: 0xffd65c, coreHex: 0xfff8d4, collarHex: 0xe6be72, css: "#FFD662", topCss: "#FFDC72", midCss: "#F6C24A", botCss: "#AD7E1C", edgeCss: "#70500C", rgb: "255, 214, 98" },
      { id: "teak_amber", baseHex: 0xe28220, litHex: 0xffcb78, emissiveHex: 0xffa230, coreHex: 0xffecc0, collarHex: 0xebb960, css: "#FFA43A", topCss: "#F29834", midCss: "#E28220", botCss: "#964E0C", edgeCss: "#613004", rgb: "255, 164, 58" },
    ],
  },
  celadon_porcelain: {
    id: "celadon_porcelain",
    textureKind: "porcelain",
    roughness: 0.14,
    metalness: 0.03,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    iridescence: 0.14,
    opacity: 0.99,
    ior: 1.52,
    bumpScale: 0.16,
    envMapIntensity: 1.38,
    hasDewdropCharm: false,
    hasEndFerrule: true,
    archRatio: 0,
    tones: [
      { id: "celadon", baseHex: 0x1fd49c, litHex: 0x94ffe0, emissiveHex: 0x2ef0b4, coreHex: 0xe2fff6, collarHex: 0xebc476, css: "#32E8B0", topCss: "#4AF0BC", midCss: "#1FD49C", botCss: "#0E8560", edgeCss: "#07543C", rgb: "50, 232, 176" },
      { id: "sakura_glaze", baseHex: 0xff668e, litHex: 0xffbfd2, emissiveHex: 0xff80a4, coreHex: 0xffe8f0, collarHex: 0xeda078, css: "#FF82A6", topCss: "#FF92B2", midCss: "#FF668E", botCss: "#B03256", edgeCss: "#701C36", rgb: "255, 130, 166" },
      { id: "cobalt_mist", baseHex: 0x2b88ff, litHex: 0x9ed0ff, emissiveHex: 0x4ca2ff, coreHex: 0xe4f3ff, collarHex: 0xebc476, css: "#4FA6FF", topCss: "#62B2FF", midCss: "#2B88FF", botCss: "#1452AD", edgeCss: "#0B326E", rgb: "79, 166, 255" },
      { id: "tea_ochre", baseHex: 0xf6a638, litHex: 0xffe29c, emissiveHex: 0xffbe4a, coreHex: 0xfff5d4, collarHex: 0xebc476, css: "#FFC052", topCss: "#FFC864", midCss: "#F6A638", botCss: "#AD6A14", edgeCss: "#6E4108", rgb: "255, 192, 82" },
      { id: "wisteria_clay", baseHex: 0x9662ff, litHex: 0xd6bdff, emissiveHex: 0xb080ff, coreHex: 0xf2e8ff, collarHex: 0xebc476, css: "#B486FF", topCss: "#C096FF", midCss: "#9662FF", botCss: "#5E34B5", edgeCss: "#3A1E75", rgb: "180, 134, 255" },
      { id: "ivory_kiln", baseHex: 0x4ce0d4, litHex: 0xbefcf6, emissiveHex: 0x6af5ea, coreHex: 0xebfffd, collarHex: 0xebc476, css: "#6CF2E8", topCss: "#82F7EE", midCss: "#4CE0D4", botCss: "#20948B", edgeCss: "#115C56", rgb: "108, 242, 232" },
    ],
  },
  sculpted_brass: {
    id: "sculpted_brass",
    textureKind: "brushed_metal",
    roughness: 0.21,
    metalness: 1.0,
    clearcoat: 0.0,
    clearcoatRoughness: 0.16,
    iridescence: 0.0,
    opacity: 1.0,
    ior: 1.5,
    bumpScale: 0.16,
    envMapIntensity: 1.24,
    hasDewdropCharm: false,
    hasEndFerrule: true,
    archRatio: 0,
    tones: [
      { id: "champagne_gold", baseHex: 0xffc43a, litHex: 0xffeb96, emissiveHex: 0xffd44c, coreHex: 0xfff6cc, collarHex: 0xd4a448, css: "#FFD252", topCss: "#FFDC6C", midCss: "#FFC43A", botCss: "#B07C14", edgeCss: "#704E08", rgb: "255, 210, 82" },
      { id: "rose_copper", baseHex: 0xff704d, litHex: 0xffbe9e, emissiveHex: 0xff8a62, coreHex: 0xffe6d6, collarHex: 0xc96c4c, css: "#FF8A68", topCss: "#FF9A7A", midCss: "#FF704D", botCss: "#B03B20", edgeCss: "#702210", rgb: "255, 138, 104" },
      { id: "titanium_blue", baseHex: 0x46b0ff, litHex: 0xb6e2ff, emissiveHex: 0x62c4ff, coreHex: 0xe6f6ff, collarHex: 0xe0bc72, css: "#66C6FF", topCss: "#7ED0FF", midCss: "#46B0FF", botCss: "#1D6BB0", edgeCss: "#0F4370", rgb: "102, 198, 255" },
      { id: "antique_bronze", baseHex: 0xf09c32, litHex: 0xffd88c, emissiveHex: 0xffb442, coreHex: 0xfff0c4, collarHex: 0xb07c36, css: "#FFB448", topCss: "#FFC05E", midCss: "#F09C32", botCss: "#9E5C10", edgeCss: "#663A06", rgb: "255, 180, 72" },
      { id: "brushed_platinum", baseHex: 0x8ad8ff, litHex: 0xdcf4ff, emissiveHex: 0xa6e4ff, coreHex: 0xf4fbff, collarHex: 0xe0bc72, css: "#A8E6FF", topCss: "#BCEEFF", midCss: "#8AD8FF", botCss: "#428EB5", edgeCss: "#265975", rgb: "168, 230, 255" },
      { id: "verdigris_brass", baseHex: 0x22d8b2, litHex: 0x9effea, emissiveHex: 0x3ef0ca, coreHex: 0xe4fff9, collarHex: 0xe6be72, css: "#3EEDC8", topCss: "#5AF2D2", midCss: "#22D8B2", botCss: "#0F8A70", edgeCss: "#085746", rgb: "62, 237, 200" },
    ],
  },
  kintsugi_stone: {
    id: "kintsugi_stone",
    textureKind: "kintsugi",
    roughness: 0.48,
    metalness: 0.18,
    clearcoat: 0.44,
    clearcoatRoughness: 0.18,
    iridescence: 0.0,
    opacity: 1.0,
    ior: 1.48,
    bumpScale: 0.34,
    envMapIntensity: 1.4,
    hasDewdropCharm: false,
    hasEndFerrule: true,
    archRatio: 0,
    tones: [
      { id: "basalt_gold", baseHex: 0x3d6cd6, litHex: 0xffd266, emissiveHex: 0xffbe38, coreHex: 0xfff0b8, collarHex: 0xf0c258, css: "#FFC248", topCss: "#5482E8", midCss: "#3D6CD6", botCss: "#203E8C", edgeCss: "#122457", rgb: "255, 194, 72" },
      { id: "river_jade", baseHex: 0x1cb884, litHex: 0x9effc8, emissiveHex: 0x34e8a8, coreHex: 0xe6fff0, collarHex: 0xf0c258, css: "#36E2A6", topCss: "#32CC98", midCss: "#1CB884", botCss: "#0E704E", edgeCss: "#074530", rgb: "54, 226, 166" },
      { id: "lapis_stone", baseHex: 0x267cf0, litHex: 0x9ecaff, emissiveHex: 0x4ca2ff, coreHex: 0xe8f4ff, collarHex: 0xf0c258, css: "#4FA6FF", topCss: "#4896FA", midCss: "#267CF0", botCss: "#14499E", edgeCss: "#0B2C63", rgb: "79, 166, 255" },
      { id: "plum_slate", baseHex: 0x9c48c8, litHex: 0xe8b2ff, emissiveHex: 0xc268f0, coreHex: 0xf6e6ff, collarHex: 0xf0c258, css: "#C874F5", topCss: "#B462DE", midCss: "#9C48C8", botCss: "#622482", edgeCss: "#3C1452", rgb: "200, 116, 245" },
      { id: "terracotta_gold", baseHex: 0xe8643e, litHex: 0xffbe94, emissiveHex: 0xff844c, coreHex: 0xffe8cc, collarHex: 0xf0c258, css: "#FF8454", topCss: "#F57A54", midCss: "#E8643E", botCss: "#99361C", edgeCss: "#61200E", rgb: "255, 132, 84" },
      { id: "alabaster_gold", baseHex: 0xf4c85c, litHex: 0xfff0aa, emissiveHex: 0xffd864, coreHex: 0xfff8d6, collarHex: 0xf0c258, css: "#FFDA6E", topCss: "#FFE080", midCss: "#F4C85C", botCss: "#AB8424", edgeCss: "#6E5312", rgb: "255, 218, 110" },
    ],
  },
  aurora_ribbon: {
    id: "aurora_ribbon",
    textureKind: "crystal",
    roughness: 0.2,
    metalness: 0.06,
    clearcoat: 0.92,
    clearcoatRoughness: 0.12,
    iridescence: 1.0,
    opacity: 0.93,
    ior: 1.48,
    bumpScale: 0.1,
    envMapIntensity: 1.5,
    hasDewdropCharm: true,
    hasEndFerrule: false,
    archRatio: 0,
    tones: [
      { id: "opal_lavender", baseHex: 0xb666ff, litHex: 0xe8c4ff, emissiveHex: 0xcc82ff, coreHex: 0xffffff, collarHex: 0xdce4f4, css: "#CE88FF", topCss: "#D496FF", midCss: "#B666FF", botCss: "#7230B8", edgeCss: "#461A78", rgb: "206, 136, 255" },
      { id: "opal_peach", baseHex: 0xff825c, litHex: 0xffcbb8, emissiveHex: 0xff9c76, coreHex: 0xffffff, collarHex: 0xead6b8, css: "#FF9E7A", topCss: "#FFAC8C", midCss: "#FF825C", botCss: "#B84928", edgeCss: "#752A14", rgb: "255, 158, 122" },
      { id: "opal_sky", baseHex: 0x34c0ff, litHex: 0xb2e8ff, emissiveHex: 0x56d2ff, coreHex: 0xffffff, collarHex: 0xdce4f4, css: "#5ED6FF", topCss: "#78DEFF", midCss: "#34C0FF", botCss: "#1478B0", edgeCss: "#0A4A70", rgb: "94, 214, 255" },
      { id: "opal_rose", baseHex: 0xff5ca8, litHex: 0xffb8da, emissiveHex: 0xff78ba, coreHex: 0xffffff, collarHex: 0xe8d0dc, css: "#FF7CBE", topCss: "#FF8EC8", midCss: "#FF5CA8", botCss: "#B5286B", edgeCss: "#731442", rgb: "255, 124, 190" },
      { id: "opal_mint", baseHex: 0x22e4b0, litHex: 0xa4ffe6, emissiveHex: 0x42f5c6, coreHex: 0xffffff, collarHex: 0xdce4f4, css: "#4AF2C8", topCss: "#66F7D2", midCss: "#22E4B0", botCss: "#0E9470", edgeCss: "#075C46", rgb: "74, 242, 200" },
      { id: "opal_pearl", baseHex: 0x60d8ff, litHex: 0xc8f2ff, emissiveHex: 0x82e4ff, coreHex: 0xffffff, collarHex: 0xe6d6bc, css: "#86E6FF", topCss: "#A0ECFF", midCss: "#60D8FF", botCss: "#248EB5", edgeCss: "#145975", rgb: "134, 230, 255" },
    ],
  },
};

export const HARDWARE_STYLE_SPECS: Record<HardwareStyleId, HardwareVisualSpec> = {
  atelier_brass: {
    id: "atelier_brass",
    textureKind: "brushed_metal",
    collarHex: 0xd9b472,
    domeHex: 0x627086,
    domeLitHex: 0xe8ddc8,
    prismHex: 0x948bb8,
    prismLitHex: 0xf0e4ff,
    railPrimaryHex: 0x42485c,
    railTrimHex: 0xd6b276,
    emitterFaceHex: 0x1a1f32,
    accentCss: "#D9B472",
    metalness: 0.9,
    roughness: 0.24,
    clearcoat: 0.45,
  },
  porcelain_jade: {
    id: "porcelain_jade",
    textureKind: "porcelain",
    collarHex: 0xe2dcd0,
    domeHex: 0x5ea28c,
    domeLitHex: 0xc2f5e2,
    prismHex: 0x64b49a,
    prismLitHex: 0xd8fff2,
    railPrimaryHex: 0x4c7c6e,
    railTrimHex: 0xe2c48a,
    emitterFaceHex: 0x263d38,
    accentCss: "#7BC0A8",
    metalness: 0.12,
    roughness: 0.18,
    clearcoat: 1.0,
  },
  obsidian_gold: {
    id: "obsidian_gold",
    textureKind: "kintsugi",
    collarHex: 0xe5bc6a,
    domeHex: 0x282e3b,
    domeLitHex: 0xf5cf7e,
    prismHex: 0x3b4458,
    prismLitHex: 0xffe4a0,
    railPrimaryHex: 0x222632,
    railTrimHex: 0xe5bc6a,
    emitterFaceHex: 0x12151d,
    accentCss: "#E5BC6A",
    metalness: 0.72,
    roughness: 0.36,
    clearcoat: 0.55,
  },
  frosted_crystal: {
    id: "frosted_crystal",
    textureKind: "crystal",
    collarHex: 0xd2dce8,
    domeHex: 0x8eaad0,
    domeLitHex: 0xf0f7ff,
    prismHex: 0xa4c2e8,
    prismLitHex: 0xffffff,
    railPrimaryHex: 0x7288a8,
    railTrimHex: 0xdce6f2,
    emitterFaceHex: 0x263246,
    accentCss: "#C8D8EC",
    metalness: 0.35,
    roughness: 0.22,
    clearcoat: 0.95,
  },
};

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
 * Deterministically picks a rich, varied natural tone for each individual bar
 * inside the active BarStyleId so neighboring bars always display harmonious
 * multi-color variety matching their chosen craft material.
 */
export function getStyledBarTone(
  barId: string | undefined,
  material: MaterialType = "marimba",
  barStyle: BarStyleId = "murano_crystal"
): StyledBarTone {
  const spec = BAR_STYLE_SPECS[barStyle] ?? BAR_STYLE_SPECS.murano_crystal;
  const tones = spec.tones;
  const count = tones.length;
  if (!barId) {
    return tones[MATERIAL_OFFSET[material] % count];
  }
  const trailingNum = barId.match(/(\d+)$/);
  if (trailingNum) {
    const n = parseInt(trailingNum[1], 10);
    if (Number.isFinite(n) && n >= 0 && n < 10000) {
      const idx = (n === 0 ? 0 : n - 1) % count;
      return tones[idx];
    }
  }
  const idx = (fnv1a(barId) + MATERIAL_OFFSET[material]) % count;
  return tones[idx];
}

export function isValidBarShape(id: string | null | undefined): id is BarShapeId {
  return !!id && BAR_SHAPE_OPTIONS.some((o) => o.id === id);
}

export function isValidBarStyle(id: string | null | undefined): id is BarStyleId {
  return !!id && id in BAR_STYLE_SPECS;
}

export function isValidBallStyle(id: string | null | undefined): id is BallStyleId {
  return !!id && BALL_STYLE_OPTIONS.some((o) => o.id === id);
}

export function isValidTrailStyle(id: string | null | undefined): id is TrailStyleId {
  return !!id && TRAIL_STYLE_OPTIONS.some((o) => o.id === id);
}

export function isValidImpactStyle(id: string | null | undefined): id is ImpactStyleId {
  return !!id && IMPACT_STYLE_OPTIONS.some((o) => o.id === id);
}

export function isValidHardwareStyle(id: string | null | undefined): id is HardwareStyleId {
  return !!id && id in HARDWARE_STYLE_SPECS;
}

export function parseStyleSelectionFromHash(
  hash: string,
  base: InstrumentStyleSelection = DEFAULT_INSTRUMENT_STYLE
): InstrumentStyleSelection {
  const clean = hash.replace(/^#/, "");
  if (!clean) return { ...base };
  const params = new URLSearchParams(clean);
  let next: InstrumentStyleSelection = { ...base };

  const colId = params.get("style");
  if (colId) {
    const col = STYLE_COLLECTIONS.find((c) => c.id === colId);
    if (col) next = { ...col.selection };
  }

  const shape = params.get("barShape");
  if (isValidBarShape(shape)) next.barShape = shape;
  const bs = params.get("barStyle");
  if (isValidBarStyle(bs)) next.barStyle = bs;
  const ball = params.get("ballStyle");
  if (isValidBallStyle(ball)) next.ballStyle = ball;
  const tr = params.get("trailStyle");
  if (isValidTrailStyle(tr)) next.trailStyle = tr;
  const imp = params.get("impactStyle");
  if (isValidImpactStyle(imp)) next.impactStyle = imp;
  const hw = params.get("hardwareStyle");
  if (isValidHardwareStyle(hw)) next.hardwareStyle = hw;
  return next;
}

export function findMatchingCollectionId(
  sel: InstrumentStyleSelection
): string | null {
  for (const col of STYLE_COLLECTIONS) {
    const s = col.selection;
    if (
      s.barShape === sel.barShape &&
      s.barStyle === sel.barStyle &&
      s.ballStyle === sel.ballStyle &&
      s.trailStyle === sel.trailStyle &&
      s.impactStyle === sel.impactStyle &&
      s.hardwareStyle === sel.hardwareStyle
    ) {
      return col.id;
    }
  }
  return null;
}

const STORAGE_KEY = "orbital_chime_instrument_style_v2";

export class InstrumentStyleManager {
  private applied: InstrumentStyleSelection;
  private preview: InstrumentStyleSelection | null = null;
  private listeners = new Set<() => void>();
  private version = 1;

  constructor() {
    this.applied = this.loadInitial();
  }

  private loadInitial(): InstrumentStyleSelection {
    let base: InstrumentStyleSelection = { ...DEFAULT_INSTRUMENT_STYLE };
    try {
      if (typeof localStorage !== "undefined") {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as Partial<InstrumentStyleSelection>;
          if (isValidBarShape(parsed.barShape)) base.barShape = parsed.barShape;
          if (isValidBarStyle(parsed.barStyle)) base.barStyle = parsed.barStyle;
          if (isValidBallStyle(parsed.ballStyle)) base.ballStyle = parsed.ballStyle;
          if (isValidTrailStyle(parsed.trailStyle)) base.trailStyle = parsed.trailStyle;
          if (isValidImpactStyle(parsed.impactStyle)) base.impactStyle = parsed.impactStyle;
          if (isValidHardwareStyle(parsed.hardwareStyle)) base.hardwareStyle = parsed.hardwareStyle;
        }
      }
    } catch {
      // ignore storage errors
    }
    if (typeof window !== "undefined" && window.location.hash) {
      base = parseStyleSelectionFromHash(window.location.hash, base);
    }
    return base;
  }

  public getApplied(): InstrumentStyleSelection {
    return { ...this.applied };
  }

  public getPreview(): InstrumentStyleSelection | null {
    return this.preview ? { ...this.preview } : null;
  }

  public getActiveSelection(): InstrumentStyleSelection {
    return this.preview ? { ...this.preview } : { ...this.applied };
  }

  public getVersion(): number {
    return this.version;
  }

  public getActiveAccentHex(): string {
    const sel = this.getActiveSelection();
    const opt = BAR_STYLE_OPTIONS.find((o) => o.id === sel.barStyle);
    return opt?.accentHex ?? "#9F7EF2";
  }

  public previewSelection(patch: Partial<InstrumentStyleSelection>): void {
    const cur = this.preview ?? this.applied;
    this.preview = { ...cur, ...patch };
    this.bump();
  }

  public applySelection(next?: InstrumentStyleSelection): void {
    this.applied = next ? { ...next } : this.preview ? { ...this.preview } : { ...this.applied };
    this.preview = null;
    try {
      if (typeof localStorage !== "undefined") {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(this.applied));
      }
    } catch {
      // ignore storage errors
    }
    this.bump();
  }

  public cancelPreview(): void {
    if (!this.preview) return;
    this.preview = null;
    this.bump();
  }

  public resetToDefault(): void {
    this.preview = { ...DEFAULT_INSTRUMENT_STYLE };
    this.bump();
  }

  public subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private bump(): void {
    this.version++;
    for (const l of this.listeners) l();
  }
}

export const instrumentStyleManager = new InstrumentStyleManager();
