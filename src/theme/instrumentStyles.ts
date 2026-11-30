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
    swatches: ["#7C58D6", "#3E92E8", "#E6B86A"],
    accentHex: "#9F7EF2",
  },
  {
    id: "artisan_marimba",
    nameEn: "Artisan Tonewood",
    nameVi: "Gỗ Marimba Thủ Công",
    descEn: "Slender straight cathedral-grained walnut, maple & rosewood acoustic tone bars",
    descVi: "Thanh gỗ thẳng thon gọn vân óc chó, thích & cẩm lai phủ dầu mờ & chốt đồng",
    swatches: ["#9C6338", "#C8955E", "#5A331C"],
    accentHex: "#D4A060",
  },
  {
    id: "celadon_porcelain",
    nameEn: "Celadon Porcelain",
    nameVi: "Gốm Sứ Thanh Ngọc",
    descEn: "Slim kiln-fired straight ceramic bars with soft mineral craquelure & gilded tips",
    descVi: "Thanh sứ nung thẳng thon gọn, men rạn ngọc bích tự nhiên & viền vàng mảnh",
    swatches: ["#7BB8A2", "#6F96C9", "#DFB7A8"],
    accentHex: "#7FC4AC",
  },
  {
    id: "sculpted_brass",
    nameEn: "Brushed Atelier Brass",
    nameVi: "Đồng Phay Nghệ Nhân",
    descEn: "Slim hairline-brushed gold, copper & titanium straight resonator blades",
    descVi: "Thanh cộng hưởng kim loại thẳng thon phay xước mịn (vàng, đồng đỏ, titan)",
    swatches: ["#D9B268", "#CE7E60", "#A6B2C4"],
    accentHex: "#DFB86C",
  },
  {
    id: "kintsugi_stone",
    nameEn: "Kintsugi River Stone",
    nameVi: "Đá Kintsugi Vàng",
    descEn: "Slender velvety slate, jade & alabaster bars laced with luminous gold seams",
    descVi: "Thanh đá cuội thẳng thon mịn lì khắc đường ghép vàng Kintsugi bừng sáng khi gõ",
    swatches: ["#3B4352", "#E2B969", "#4A7868"],
    accentHex: "#E2B969",
  },
  {
    id: "aurora_ribbon",
    nameEn: "Frosted Opal Silk",
    nameVi: "Lụa Thạch Anh Mờ",
    descEn: "Ultra-slim frosted quartz straight ribbons with pearlescent glow & pearl tips",
    descVi: "Dải thạch anh mờ thẳng mảnh ánh ngọc trai dịu nhẹ & hạt châu hai đầu",
    swatches: ["#B8D8F8", "#D9B8F5", "#F4C6D8"],
    accentHex: "#C6DCFA",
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
    iridescence: 0.28,
    opacity: 0.84,
    ior: 1.56,
    bumpScale: 0.1,
    envMapIntensity: 1.65,
    hasDewdropCharm: true,
    hasEndFerrule: true,
    archRatio: 0,
    tones: [
      { id: "amethyst", baseHex: 0x6f4ed4, litHex: 0xd8c4ff, emissiveHex: 0x9b72ff, coreHex: 0xfff0d4, collarHex: 0xdfb972, css: "#A786F8", topCss: "#A886F6", midCss: "#6F4ED4", botCss: "#43288C", edgeCss: "#2A1762", rgb: "167, 134, 248" },
      { id: "amber", baseHex: 0xd89030, litHex: 0xffe4a4, emissiveHex: 0xffb640, coreHex: 0xfff5d4, collarHex: 0xdfb972, css: "#F2BC52", topCss: "#F2C062", midCss: "#D89030", botCss: "#8C5214", edgeCss: "#5E350A", rgb: "242, 188, 82" },
      { id: "sapphire", baseHex: 0x2268c8, litHex: 0x92ccff, emissiveHex: 0x4294ff, coreHex: 0xe2f4ff, collarHex: 0xdcb87a, css: "#52A4FA", topCss: "#5EA8FA", midCss: "#2268C8", botCss: "#113E82", edgeCss: "#092654", rgb: "82, 164, 250" },
      { id: "rose", baseHex: 0xcf5484, litHex: 0xffbdd6, emissiveHex: 0xf46ea2, coreHex: 0xffe8dc, collarHex: 0xe2a484, css: "#F07EAC", topCss: "#F28AB4", midCss: "#CF5484", botCss: "#862A50", edgeCss: "#581733", rgb: "240, 126, 172" },
      { id: "emerald", baseHex: 0x1f9f6d, litHex: 0x8ef7ca, emissiveHex: 0x36d994, coreHex: 0xe6fff2, collarHex: 0xdfb972, css: "#44D49A", topCss: "#52D8A2", midCss: "#1F9F6D", botCss: "#106544", edgeCss: "#08402A", rgb: "68, 212, 154" },
      { id: "moon_ice", baseHex: 0x7cb0d8, litHex: 0xedf7ff, emissiveHex: 0xa4d6ff, coreHex: 0xffffff, collarHex: 0xd6dfec, css: "#AAD6FA", topCss: "#C4E4FC", midCss: "#7CB0D8", botCss: "#46759C", edgeCss: "#2A4B69", rgb: "170, 214, 250" },
    ],
  },
  artisan_marimba: {
    id: "artisan_marimba",
    textureKind: "wood",
    roughness: 0.52,
    metalness: 0.02,
    clearcoat: 0.24,
    clearcoatRoughness: 0.36,
    iridescence: 0.0,
    opacity: 1.0,
    ior: 1.44,
    bumpScale: 0.42,
    envMapIntensity: 0.92,
    hasDewdropCharm: false,
    hasEndFerrule: true,
    archRatio: 0,
    tones: [
      { id: "rosewood", baseHex: 0x8a4832, litHex: 0xdfa082, emissiveHex: 0xd87e4c, coreHex: 0xffe8c6, collarHex: 0xd9b472, css: "#D48862", topCss: "#A85E44", midCss: "#8A4832", botCss: "#5A2B1C", edgeCss: "#3B1B10", rgb: "212, 136, 98" },
      { id: "honey_maple", baseHex: 0xc89558, litHex: 0xffe2b0, emissiveHex: 0xf0b562, coreHex: 0xfff2d2, collarHex: 0xd9b472, css: "#E8BA7A", topCss: "#DCAC6E", midCss: "#C89558", botCss: "#8C6030", edgeCss: "#5E3E1C", rgb: "232, 186, 122" },
      { id: "smoked_walnut", baseHex: 0x624432, litHex: 0xc8a48a, emissiveHex: 0xc99464, coreHex: 0xffe4be, collarHex: 0xd9b472, css: "#B89072", topCss: "#825E48", midCss: "#624432", botCss: "#3F2A1E", edgeCss: "#281911", rgb: "184, 144, 114" },
      { id: "cherry_wood", baseHex: 0xa65a3c, litHex: 0xf4b696, emissiveHex: 0xe68b5a, coreHex: 0xffebd0, collarHex: 0xe0a87e, css: "#DE926E", topCss: "#C27252", midCss: "#A65A3C", botCss: "#6E3722", edgeCss: "#482214", rgb: "222, 146, 110" },
      { id: "hinoki", baseHex: 0xd6b888, litHex: 0xfff0d0, emissiveHex: 0xf2cb84, coreHex: 0xfff7e2, collarHex: 0xd4b072, css: "#EBD0A4", topCss: "#E6CBA0", midCss: "#D6B888", botCss: "#9A7E52", edgeCss: "#6A5434", rgb: "235, 208, 164" },
      { id: "teak_amber", baseHex: 0x9c6e3c, litHex: 0xf0c892, emissiveHex: 0xe4a456, coreHex: 0xfff0cc, collarHex: 0xd9b472, css: "#D4A268", topCss: "#B88650", midCss: "#9C6E3C", botCss: "#684622", edgeCss: "#442C14", rgb: "212, 162, 104" },
    ],
  },
  celadon_porcelain: {
    id: "celadon_porcelain",
    textureKind: "porcelain",
    roughness: 0.16,
    metalness: 0.03,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    iridescence: 0.1,
    opacity: 0.99,
    ior: 1.52,
    bumpScale: 0.18,
    envMapIntensity: 1.25,
    hasDewdropCharm: false,
    hasEndFerrule: true,
    archRatio: 0,
    tones: [
      { id: "celadon", baseHex: 0x6ea894, litHex: 0xc2f2e0, emissiveHex: 0x7ad6b6, coreHex: 0xf0fff8, collarHex: 0xdfc082, css: "#8CD4BC", topCss: "#8CC2AE", midCss: "#6EA894", botCss: "#447362", edgeCss: "#2B4D41", rgb: "140, 212, 188" },
      { id: "sakura_glaze", baseHex: 0xd6a0a8, litHex: 0xffe2e6, emissiveHex: 0xf2a8b6, coreHex: 0xfff4f6, collarHex: 0xe2ba8c, css: "#EABAC2", topCss: "#E8BAC2", midCss: "#D6A0A8", botCss: "#96646C", edgeCss: "#643F46", rgb: "234, 186, 194" },
      { id: "cobalt_mist", baseHex: 0x5c82b8, litHex: 0xbcd8ff, emissiveHex: 0x76a8f0, coreHex: 0xedf6ff, collarHex: 0xdfc082, css: "#82ACE6", topCss: "#7EA2D4", midCss: "#5C82B8", botCss: "#385682", edgeCss: "#223858", rgb: "130, 172, 230" },
      { id: "tea_ochre", baseHex: 0xc8a472, litHex: 0xffe8c2, emissiveHex: 0xebc284, coreHex: 0xfff6e6, collarHex: 0xdfc082, css: "#E2C292", topCss: "#DEC092", midCss: "#C8A472", botCss: "#8A6C44", edgeCss: "#5C472B", rgb: "226, 194, 146" },
      { id: "wisteria_clay", baseHex: 0x9486be, litHex: 0xe2daff, emissiveHex: 0xb2a2ec, coreHex: 0xf6f2ff, collarHex: 0xdfc082, css: "#B4A6DE", topCss: "#B0A2D6", midCss: "#9486BE", botCss: "#605486", edgeCss: "#3E365A", rgb: "180, 166, 222" },
      { id: "ivory_kiln", baseHex: 0xdcd6cc, litHex: 0xffffff, emissiveHex: 0xf2ebd8, coreHex: 0xffffff, collarHex: 0xdcb87a, css: "#EDE8DE", topCss: "#EEEAE2", midCss: "#DCD6CC", botCss: "#A29B90", edgeCss: "#6E685F", rgb: "237, 232, 222" },
    ],
  },
  sculpted_brass: {
    id: "sculpted_brass",
    textureKind: "brushed_metal",
    roughness: 0.23,
    metalness: 1.0,
    clearcoat: 0.0,
    clearcoatRoughness: 0.16,
    iridescence: 0.0,
    opacity: 1.0,
    ior: 1.5,
    bumpScale: 0.18,
    envMapIntensity: 1.08,
    hasDewdropCharm: false,
    hasEndFerrule: true,
    archRatio: 0,
    tones: [
      { id: "champagne_gold", baseHex: 0xdcb668, litHex: 0xfff0be, emissiveHex: 0xf5c868, coreHex: 0xfff7dc, collarHex: 0xc49c52, css: "#EBC87C", topCss: "#EED08E", midCss: "#DCB668", botCss: "#947434", edgeCss: "#604A1E", rgb: "235, 200, 124" },
      { id: "rose_copper", baseHex: 0xd4866c, litHex: 0xffd2be, emissiveHex: 0xf29e80, coreHex: 0xffede4, collarHex: 0xbd7258, css: "#E89E84", topCss: "#E8A68E", midCss: "#D4866C", botCss: "#8E4E3A", edgeCss: "#5E3224", rgb: "232, 158, 132" },
      { id: "titanium_blue", baseHex: 0x8ea6c2, litHex: 0xdcecff, emissiveHex: 0x9ec4f0, coreHex: 0xf2f8ff, collarHex: 0xd4b476, css: "#A6C2E0", topCss: "#B4CBE2", midCss: "#8EA6C2", botCss: "#566C86", edgeCss: "#36465A", rgb: "166, 194, 224" },
      { id: "antique_bronze", baseHex: 0xb68a54, litHex: 0xf5d4a0, emissiveHex: 0xdca864, coreHex: 0xfff0d4, collarHex: 0x966e3c, css: "#CCA06A", topCss: "#CFA672", midCss: "#B68A54", botCss: "#76542C", edgeCss: "#4C351A", rgb: "204, 160, 106" },
      { id: "brushed_platinum", baseHex: 0xc8d0dc, litHex: 0xffffff, emissiveHex: 0xdce8fa, coreHex: 0xffffff, collarHex: 0xd4b476, css: "#DCE4F0", topCss: "#E4EAF4", midCss: "#C8D0DC", botCss: "#8892A2", edgeCss: "#58606E", rgb: "220, 228, 240" },
      { id: "verdigris_brass", baseHex: 0x6ea498, litHex: 0xc2f0e6, emissiveHex: 0x82d2c2, coreHex: 0xecfffb, collarHex: 0xd9b672, css: "#88C2B6", topCss: "#92C6BA", midCss: "#6EA498", botCss: "#406E64", edgeCss: "#26463F", rgb: "136, 194, 182" },
    ],
  },
  kintsugi_stone: {
    id: "kintsugi_stone",
    textureKind: "kintsugi",
    roughness: 0.56,
    metalness: 0.18,
    clearcoat: 0.36,
    clearcoatRoughness: 0.2,
    iridescence: 0.0,
    opacity: 1.0,
    ior: 1.48,
    bumpScale: 0.36,
    envMapIntensity: 1.28,
    hasDewdropCharm: false,
    hasEndFerrule: true,
    archRatio: 0,
    tones: [
      { id: "basalt_gold", baseHex: 0x4b5568, litHex: 0xf4cf7e, emissiveHex: 0xf5b94c, coreHex: 0xfff0c4, collarHex: 0xe4bc68, css: "#E8C06E", topCss: "#626E84", midCss: "#4B5568", botCss: "#2A303E", edgeCss: "#181C26", rgb: "232, 192, 110" },
      { id: "river_jade", baseHex: 0x457c6e, litHex: 0xd6f2c8, emissiveHex: 0xeac268, coreHex: 0xfff2cc, collarHex: 0xe4bc68, css: "#76B89A", topCss: "#5E9A8A", midCss: "#457C6E", botCss: "#274C42", edgeCss: "#17302A", rgb: "118, 184, 154" },
      { id: "lapis_stone", baseHex: 0x3f5f94, litHex: 0xc6dcff, emissiveHex: 0xeec064, coreHex: 0xfff0c8, collarHex: 0xe4bc68, css: "#6C96DC", topCss: "#5A80BD", midCss: "#3F5F94", botCss: "#243A60", edgeCss: "#15233C", rgb: "108, 150, 220" },
      { id: "plum_slate", baseHex: 0x704e74, litHex: 0xecd0f0, emissiveHex: 0xf0be68, coreHex: 0xfff0cc, collarHex: 0xe4bc68, css: "#B486BC", topCss: "#8F6A94", midCss: "#704E74", botCss: "#452D48", edgeCss: "#2A1B2C", rgb: "180, 134, 188" },
      { id: "terracotta_gold", baseHex: 0xa0604e, litHex: 0xf6c6a8, emissiveHex: 0xf4b85a, coreHex: 0xfff0c8, collarHex: 0xe4bc68, css: "#DC967A", topCss: "#BE7A66", midCss: "#A0604E", botCss: "#66382C", edgeCss: "#42221A", rgb: "220, 150, 122" },
      { id: "alabaster_gold", baseHex: 0xd0cabf, litHex: 0xfff6e2, emissiveHex: 0xf2c872, coreHex: 0xfff8e2, collarHex: 0xe4bc68, css: "#E8DEC8", topCss: "#E2DDD4", midCss: "#D0CABF", botCss: "#969086", edgeCss: "#645F58", rgb: "232, 222, 200" },
    ],
  },
  aurora_ribbon: {
    id: "aurora_ribbon",
    textureKind: "crystal",
    roughness: 0.26,
    metalness: 0.05,
    clearcoat: 0.85,
    clearcoatRoughness: 0.16,
    iridescence: 0.92,
    opacity: 0.88,
    ior: 1.46,
    bumpScale: 0.1,
    envMapIntensity: 1.32,
    hasDewdropCharm: true,
    hasEndFerrule: false,
    archRatio: 0,
    tones: [
      { id: "opal_lavender", baseHex: 0xb69ce8, litHex: 0xf0e4ff, emissiveHex: 0xcbaeff, coreHex: 0xffffff, collarHex: 0xdce4f4, css: "#CCB4FA", topCss: "#D4C2F8", midCss: "#B69CE8", botCss: "#7B62AE", edgeCss: "#503D7A", rgb: "204, 180, 250" },
      { id: "opal_peach", baseHex: 0xe6b29a, litHex: 0xfff0e6, emissiveHex: 0xf8c6aa, coreHex: 0xffffff, collarHex: 0xead6b8, css: "#F5C6AE", topCss: "#F4CEBC", midCss: "#E6B29A", botCss: "#A8745E", edgeCss: "#724A3A", rgb: "245, 198, 174" },
      { id: "opal_sky", baseHex: 0x92c4ea, litHex: 0xe8f6ff, emissiveHex: 0xaad8ff, coreHex: 0xffffff, collarHex: 0xdce4f4, css: "#AED8FA", topCss: "#B8DCF8", midCss: "#92C4EA", botCss: "#5888AE", edgeCss: "#365B7A", rgb: "174, 216, 250" },
      { id: "opal_rose", baseHex: 0xe2a2be, litHex: 0xffe8f2, emissiveHex: 0xf6b4d2, coreHex: 0xffffff, collarHex: 0xe8d0dc, css: "#F2B8D2", topCss: "#F2C0D6", midCss: "#E2A2BE", botCss: "#A26480", edgeCss: "#6E3E54", rgb: "242, 184, 210" },
      { id: "opal_mint", baseHex: 0x8cd2be, litHex: 0xe4fff6, emissiveHex: 0xa0ebd4, coreHex: 0xffffff, collarHex: 0xdce4f4, css: "#A6E4D2", topCss: "#B0E4D4", midCss: "#8CD2BE", botCss: "#529482", edgeCss: "#326456", rgb: "166, 228, 210" },
      { id: "opal_pearl", baseHex: 0xd4dcee, litHex: 0xffffff, emissiveHex: 0xe6eeff, coreHex: 0xffffff, collarHex: 0xe6d6bc, css: "#E4ECFA", topCss: "#EEF2FA", midCss: "#D4DCEE", botCss: "#96A2B8", edgeCss: "#626C80", rgb: "228, 236, 250" },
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
