import type { MaterialType } from "../engine/types.ts";

export type BarShapeId =
  | "instrument_auto"
  | "wall_shelf"
  | "piano_key"
  | "neon_plinth"
  | "resonator_xylo"
  | "crystal_prism"
  | "slender_bar";

export type BarStyleId =
  | "acoustic_sculpture"
  | "studio_obsidian"
  | "murano_crystal"
  | "artisan_marimba"
  | "celadon_porcelain"
  | "sculpted_brass"
  | "kintsugi_stone"
  | "aurora_ribbon";

export type BallStyleId =
  | "glass_swirl"
  | "obsidian_chrome"
  | "murano_orb"
  | "kintsugi_pearl"
  | "brushed_gold"
  | "jade_marble"
  | "celestial_opal";

export type TrailStyleId =
  | "none"
  | "silk_ribbon"
  | "aurora_comet"
  | "helix_ribbon"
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
  | "kinetic_wire"
  | "twin_chrome"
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
  barShape: "instrument_auto",
  barStyle: "acoustic_sculpture",
  ballStyle: "glass_swirl",
  trailStyle: "none",
  impactStyle: "zen_whisper",
  hardwareStyle: "kinetic_wire",
};

export const BAR_SHAPE_OPTIONS: readonly StyleOptionMeta<BarShapeId>[] = [
  {
    id: "instrument_auto",
    nameEn: "Real Instrument Shapes (Auto)",
    nameVi: "Theo Nhạc Cụ Thật (Tự Động)",
    descEn: "Each musical voice takes its true 3D silhouette (piano key, marimba, xylophone, vibraphone, hollow tube, cymbal) wearing your chosen Style material",
    descVi: "Mỗi nhạc cụ tự mang hình khối 3D thật (piano, marimba, xylophone, vibraphone, ống boomwhacker, đĩa cymbal) khoác đúng chất liệu Style bạn chọn",
    swatches: ["#EAE7E0", "#C97D45", "#48D860"],
    accentHex: "#E0A458",
  },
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
    id: "acoustic_sculpture",
    nameEn: "Real Acoustic Sculptures",
    nameVi: "Điêu Khắc Nhạc Cụ Thật",
    descEn: "True physical 3D instruments per voice: ivory piano keys, rosewood marimba, rainbow xylophone, silver vibraphone, boomwhacker tubes & hammered bronze cymbals",
    descVi: "Hình khối 3D thật theo từng nhạc cụ: phím piano ngà, gỗ marimba, đàn xylophone màu, nhôm vibraphone, ống boomwhacker & đĩa đồng cymbal",
    swatches: ["#EAE7E0", "#824E30", "#C59852"],
    accentHex: "#C97D45",
  },
  {
    id: "studio_obsidian",
    nameEn: "Studio Obsidian Neon",
    nameVi: "Obsidian Phát Sáng Studio",
    descEn: "Matte satin obsidian blocks at rest that ignite with graphic equalizer, piano, LED & ECG neon glow on impact",
    descVi: "Khối than chì vát cạnh tối giản khi nghỉ, bùng sáng rực rỡ họa tiết phím đàn/EQ/LED/nhịp tim ngay khi bi chạm",
    swatches: ["#1C202B", "#4DF2FF", "#FF4DC4"],
    accentHex: "#4DF2FF",
  },
  {
    id: "murano_crystal",
    nameEn: "Murano Blown Glass",
    nameVi: "Pha Lê Giọt Sương",
    descEn: "Mirror-gloss jewel lacquer & crystal bars in pure vivid colors with live orb reflections",
    descVi: "Thanh pha lê phủ bóng gương màu sắc rực rỡ tinh khiết, phản chiếu trực tiếp ánh sáng bóng",
    swatches: ["#6420FF", "#00DC52", "#F21860"],
    accentHex: "#8B4CFF",
  },
  {
    id: "artisan_marimba",
    nameEn: "Artisan Tonewood",
    nameVi: "Gỗ Marimba Thủ Công",
    descEn: "Gloss-lacquered tonewood bars in rich crimson-rosewood, vivid amber & golden maple",
    descVi: "Thanh gỗ thủ công phủ bóng sâu màu (đỏ cẩm lai, vàng hổ phách, thích mật ong) rõ nét",
    swatches: ["#E63B1E", "#FF9E00", "#F05224"],
    accentHex: "#FF9E00",
  },
  {
    id: "celadon_porcelain",
    nameEn: "Celadon Porcelain",
    nameVi: "Gốm Sứ Thanh Ngọc",
    descEn: "Mirror-glazed porcelain bars in pure emerald, vivid coral-pink & deep cobalt blue",
    descVi: "Thanh sứ nung men gương sắc ngọc bích tươi, hồng san hô đậm & xanh cobalt rực rỡ",
    swatches: ["#00D684", "#007CFF", "#FF2E78"],
    accentHex: "#00DE8E",
  },
  {
    id: "sculpted_brass",
    nameEn: "Brushed Atelier Brass",
    nameVi: "Đồng Phay Nghệ Nhân",
    descEn: "Radiant hairline-brushed gold, vivid copper & anodized electric-blue titanium blades",
    descVi: "Thanh cộng hưởng kim loại phay xước sáng rực (vàng ròng, đồng đỏ, titan xanh dương)",
    swatches: ["#FFB800", "#FF5628", "#009CFF"],
    accentHex: "#FFB800",
  },
  {
    id: "kintsugi_stone",
    nameEn: "Kintsugi River Stone",
    nameVi: "Đá Kintsugi Vàng",
    descEn: "Polished royal-lapis, emerald-jade & deep amethyst stone bars with glowing gold seams",
    descVi: "Thanh đá quý mài bóng màu lam ngọc, lục bảo & tím thạch anh ghép vân vàng phát sáng",
    swatches: ["#1468FF", "#FFBA00", "#00C978"],
    accentHex: "#FFBA00",
  },
  {
    id: "aurora_ribbon",
    nameEn: "Frosted Opal Silk",
    nameVi: "Lụa Thạch Anh Mờ",
    descEn: "High-gloss iridescent crystal-opal bars in pure cyan, electric violet & vivid rose",
    descVi: "Thanh thạch anh pha lê bóng gương ánh ngũ sắc màu lam, tím điện & hồng tươi rực rỡ",
    swatches: ["#00C4FF", "#9628FF", "#FF2496"],
    accentHex: "#24CCFF",
  },
];

export const BALL_STYLE_OPTIONS: readonly StyleOptionMeta<BallStyleId>[] = [
  {
    id: "glass_swirl",
    nameEn: "Cat's-Eye Glass Swirl",
    nameVi: "Bi Thủy Tinh Vân Xoáy",
    descEn: "Photorealistic refractive crystal marble cradling vivid magenta, cyan & cobalt glass ribbons inside",
    descVi: "Viên bi ve thủy tinh trong suốt chân thực với lõi dải màu hồng tím, lam ngọc & xanh dương xoáy khi lăn",
    swatches: ["#3B7BFF", "#E838A8", "#5AE8FF"],
    accentHex: "#62C8FF",
  },
  {
    id: "murano_orb",
    nameEn: "Luminous Crystal Orb",
    nameVi: "Ngọc Pha Lê Phát Sáng",
    descEn: "Glossy crystal-clear glass orb cradling a radiant warm golden core & soft glowing halo",
    descVi: "Quả cầu pha lê bóng mịn ôm lõi ánh sáng vàng ấm phát quang kèm hào quang dịu nhẹ",
    swatches: ["#FFF4C4", "#FFBE42", "#B8E6FF"],
    accentHex: "#FFD470",
  },
  {
    id: "celestial_opal",
    nameEn: "Moonstone Opal",
    nameVi: "Ngọc Opal Ánh Trăng",
    descEn: "Luminous iridescent moonstone sphere with glowing starlight core & floating golden halo",
    descVi: "Cầu đá mặt trăng căng bóng ánh ngũ sắc, lõi sao phát sáng & vòng hào quang vàng",
    swatches: ["#FFFFFF", "#E4C8FF", "#FFD882"],
    accentHex: "#E6CCFF",
  },
  {
    id: "jade_marble",
    nameEn: "Imperial Jade Glow",
    nameVi: "Ngọc Bích Phát Quang",
    descEn: "Glossy luminous emerald jade orb with glowing mint heart & soft jade aura",
    descVi: "Viên ngọc bích xanh tươi bóng gương có lõi ánh sáng lục bảo và quầng sáng dịu",
    swatches: ["#48E8AD", "#C2FFE8", "#18A874"],
    accentHex: "#5EF0BA",
  },
  {
    id: "brushed_gold",
    nameEn: "Sunlit Gold Orb",
    nameVi: "Cầu Vàng Ánh Dương",
    descEn: "Radiant champagne-gold orb with mirror sheen & warm luminous solar glow",
    descVi: "Quả cầu vàng sâm-panh rạng rỡ bắt sáng mượt mà kèm hào quang vàng ấm",
    swatches: ["#FFF5C8", "#FFD258", "#F0A632"],
    accentHex: "#FFD666",
  },
  {
    id: "kintsugi_pearl",
    nameEn: "Kintsugi Porcelain",
    nameVi: "Ngọc Sứ Kintsugi",
    descEn: "Glossy indigo-porcelain orb traced with brightly glowing molten-gold seams",
    descVi: "Bi sứ xanh đêm bóng mượt điểm đường vân vàng kim phát sáng rực rỡ khi lăn",
    swatches: ["#44506E", "#FFD45E", "#FFF2B8"],
    accentHex: "#FFD45E",
  },
  {
    id: "obsidian_chrome",
    nameEn: "Starlight Silver Orb",
    nameVi: "Bạc Ánh Sao Lõi Vàng",
    descEn: "Gleaming liquid-silver orb with blazing amber plasma core & crisp luminous sheen",
    descVi: "Quả cầu bạc gương sáng rực ôm lõi ánh sáng hổ phách phát quang & quầng sáng mịn",
    swatches: ["#E6F0FF", "#FFC452", "#9CB4E0"],
    accentHex: "#D4E4FF",
  },
];

export const TRAIL_STYLE_OPTIONS: readonly StyleOptionMeta<TrailStyleId>[] = [
  {
    id: "none",
    nameEn: "Pure Physical (No Trail)",
    nameVi: "Thuần Vật Lý (Không Đuôi)",
    descEn: "Clean Cycles-style physical glass ball motion with zero cartoon ribbons or sparks",
    descVi: "Chuyển động viên bi vật lý chân thực tuyệt đối không vệt sao chổi hay hạt giả lập",
    swatches: ["#8BA0B8", "#5B6E84", "#232A36"],
    accentHex: "#8FA8C4",
  },
  {
    id: "silk_ribbon",
    nameEn: "Luminous Comet Silk",
    nameVi: "Dải Lụa Sao Chổi",
    descEn: "Dual-layer luminous comet silk ribbon tinted to your orb with trailing micro-sparkles",
    descVi: "Dải lụa sao chổi hai lớp rực rỡ đồng màu quả bóng kèm bụi sao lấp lánh kéo dài",
    swatches: ["#FFB830", "#FFF2B2", "#FF6B2B"],
    accentHex: "#FFBE42",
  },
  {
    id: "aurora_comet",
    nameEn: "Aurora Prism Comet",
    nameVi: "Sao Chổi Cực Quang",
    descEn: "Flowing rainbow aurora veil shifting from cyan through violet, rose & solar gold with star flecks",
    descVi: "Dải cực quang cầu vồng chuyển sắc lam, tím, hồng và vàng nắng cùng tia sao lung linh",
    swatches: ["#26E6FF", "#B84DFF", "#FF4EA8"],
    accentHex: "#8C62FF",
  },
  {
    id: "helix_ribbon",
    nameEn: "Twin Light Helix",
    nameVi: "Xoắn Ốc Ánh Sáng",
    descEn: "Two intertwining luminous ribbons spiraling dynamically around a crystal spine",
    descVi: "Hai dải ánh sáng xoắn ốc đan xen mềm mại quanh lõi pha lê theo từng đường bay",
    swatches: ["#38F0C4", "#FF78C4", "#FFF0B8"],
    accentHex: "#38F0C4",
  },
  {
    id: "stardust_mist",
    nameEn: "Constellation Stardust",
    nameVi: "Bụi Sao Ngân Hà",
    descEn: "Dense twinkling stream of starlight motes & glowing crystal droplets fanning behind the orb",
    descVi: "Dải bụi sao ngân hà dày đặc với hàng chục đốm sáng lấp lánh tung bay theo quỹ đạo",
    swatches: ["#FFF0B0", "#8CE0FF", "#E2A8FF"],
    accentHex: "#FFE496",
  },
  {
    id: "gold_calligraphy",
    nameEn: "Molten Gold Brush",
    nameVi: "Nét Bút Vàng Lỏng",
    descEn: "Expressive speed-reactive molten-gold ink stroke with bright core & drifting ember sparks",
    descVi: "Nét cọ vàng lỏng thay đổi độ dày theo tốc độ kèm lõi sáng và tia lửa vàng bay nhẹ",
    swatches: ["#FFD24C", "#FFF4C4", "#D47A14"],
    accentHex: "#FFD24C",
  },
  {
    id: "prism_wake",
    nameEn: "Triple Harmonic Wave",
    nameVi: "Sóng Ba Hòa Âm",
    descEn: "Three parallel vibrating chromatic acoustic filaments humming behind every arc",
    descVi: "Ba sợi sóng âm đa sắc song song rung nhẹ như dây đàn dọc theo đường bay",
    swatches: ["#32D8FF", "#FFF2B2", "#B868FF"],
    accentHex: "#48DCFF",
  },
  {
    id: "minimal_pure",
    nameEn: "Crystal Filament",
    nameVi: "Sợi Pha Lê Mảnh",
    descEn: "Ultra-sleek tapered translucent glass filament for refined distraction-free focus",
    descVi: "Sợi ánh sáng pha lê siêu mảnh thanh lịch, tôn trọn vẻ bóng mượt của quả cầu",
    swatches: ["#E8F0FF", "#A8B8D8", "#6C7D9C"],
    accentHex: "#D4E0F5",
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
    id: "kinetic_wire",
    nameEn: "Kinetic T-Frame & Wire Ladder",
    nameVi: "Ngàm Chữ T & Ray Thang Mảnh",
    descEn: "Gallery-grade chrome under-bar T-brackets, spherical wall studs & delicate wire-ladder dual rails",
    descVi: "Ngàm chữ T cơ khí gọn dưới bụng thanh đàn, chốt bi tường & đường ray dây thép kiểu thang siêu mảnh",
    swatches: ["#D6DCE4", "#8F99A8", "#555E6B"],
    accentHex: "#C8D0DC",
  },
  {
    id: "twin_chrome",
    nameEn: "Twin Chrome Studio Pins",
    nameVi: "Chốt Chrome Đôi Studio",
    descEn: "Ultra-slim parallel stainless steel wall rods with spherical chrome wall sockets & fine wire dual rails",
    descVi: "Cặp thanh thép chrome mảnh song song gắn chốt cầu trên tường kèm đường ray dây kim loại tinh tế",
    swatches: ["#DCE4EE", "#8A98AA", "#2A3240"],
    accentHex: "#CBD7E6",
  },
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
    id: "acoustic_gallery",
    nameEn: "Daylight Acoustic Gallery",
    nameVi: "Triển Lãm Nhạc Cụ Ban Ngày",
    descEn: "Real-shape 3D acoustic instruments (piano, marimba, xylophone, vibraphone, tubes & cymbals) on kinetic wire T-brackets with dual-color glass marbles",
    descVi: "Nhạc cụ 3D hình khối thật (piano, marimba, xylophone, vibraphone, ống boomwhacker, đĩa cymbal) trên ngàm chữ T cơ khí & bi thủy tinh song tấu",
    swatches: ["#EAE7E0", "#824E30", "#30C858", "#C89A52"],
    accentHex: "#C97D45",
    selection: {
      barShape: "instrument_auto",
      barStyle: "acoustic_sculpture",
      ballStyle: "glass_swirl",
      trailStyle: "none",
      impactStyle: "zen_whisper",
      hardwareStyle: "kinetic_wire",
    },
  },
  {
    id: "studio_cycles",
    nameEn: "Studio Obsidian Cycles",
    nameVi: "Studio Obsidian Tối Giản",
    descEn: "Dark beveled obsidian graphic bars on twin chrome pins, refractive swirl glass marble & clean physical motion",
    descVi: "Thanh obsidian tối giản bùng sáng neon khi chạm trên chốt chrome đôi, bi thủy tinh vân xoáy & chuyển động thuần vật lý",
    swatches: ["#1C202B", "#4DF2FF", "#FFE838", "#FF4DC4"],
    accentHex: "#4DF2FF",
    selection: {
      barShape: "wall_shelf",
      barStyle: "studio_obsidian",
      ballStyle: "glass_swirl",
      trailStyle: "none",
      impactStyle: "zen_whisper",
      hardwareStyle: "twin_chrome",
    },
  },
  {
    id: "murano_atelier",
    nameEn: "Murano Dew Glass",
    nameVi: "Pha Lê Giọt Sương",
    descEn: "Vivid crystal-clear glass bars, warm-core luminous crystal orb & golden acoustic ripples",
    descVi: "Thanh pha lê màu rực rỡ căng bóng, quả cầu pha lê phát sáng lõi ấm & sóng âm vàng",
    swatches: ["#6420FF", "#00DC52", "#F21860", "#FFD470"],
    accentHex: "#8B4CFF",
    selection: {
      barShape: "instrument_auto",
      barStyle: "murano_crystal",
      ballStyle: "murano_orb",
      trailStyle: "silk_ribbon",
      impactStyle: "golden_ripple",
      hardwareStyle: "atelier_brass",
    },
  },
  {
    id: "luthier_wood",
    nameEn: "Artisan Luthier",
    nameVi: "Xưởng Gỗ Marimba",
    descEn: "Resonator xylophone pipes, lustrous tonewoods, sunlit gold orb & warm ember glow",
    descVi: "Mộc cầm ống cộng hưởng gỗ tươi bóng, cầu vàng ánh dương & ánh sáng ấm áp",
    swatches: ["#FF6844", "#FFC43D", "#FFD666", "#FF9A52"],
    accentHex: "#FFC43D",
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
    descEn: "Glossy porcelain piano keys, luminous emerald jade orb & silky dew ripples",
    descVi: "Phím đàn gốm men bóng sắc ngọc tươi, ngọc bích phát quang & gợn sóng giọt sương",
    swatches: ["#26F0B2", "#3EA4FF", "#48E8AD", "#A8F0FF"],
    accentHex: "#48E8AD",
    selection: {
      barShape: "piano_key",
      barStyle: "celadon_porcelain",
      ballStyle: "jade_marble",
      trailStyle: "helix_ribbon",
      impactStyle: "water_caustic",
      hardwareStyle: "porcelain_jade",
    },
  },
  {
    id: "kintsugi_gold",
    nameEn: "Kintsugi Sanctuary",
    nameVi: "Kintsugi Hoàng Kim",
    descEn: "Jewel-toned river-stone prism slabs with glowing gold seams & obsidian hardware",
    descVi: "Khối đá quý vát cạnh ghép vàng Kintsugi rực sáng, bi sứ vân vàng & khung hắc diện thạch",
    swatches: ["#3B92FF", "#FFD45E", "#22DE9E", "#FFB84D"],
    accentHex: "#FFD45E",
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
    descEn: "Radiant brushed-brass lightboxes, starlight silver orb & twin harmonic wake",
    descVi: "Bệ hộp đèn đồng phay sáng rực, cầu bạc ánh sao lõi vàng & sóng đôi hòa âm",
    swatches: ["#FFD248", "#FF7F58", "#54C4FF", "#D4E4FF"],
    accentHex: "#FFD248",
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
    descEn: "Luminous iridescent crystal-opal chimes, moonstone orb & serene ripples",
    descVi: "Thanh thạch anh pha lê tươi sáng ánh ngọc trai, cầu đá mặt trăng & sóng âm dịu",
    swatches: ["#42D6FF", "#CC74FF", "#FF6EC0", "#E6CCFF"],
    accentHex: "#8CE4FF",
    selection: {
      barShape: "slender_bar",
      barStyle: "aurora_ribbon",
      ballStyle: "celestial_opal",
      trailStyle: "aurora_comet",
      impactStyle: "zen_whisper",
      hardwareStyle: "frosted_crystal",
    },
  },
];

export const BAR_STYLE_SPECS: Record<BarStyleId, BarStyleVisualSpec> = {
  acoustic_sculpture: {
    id: "acoustic_sculpture",
    textureKind: "wood",
    roughness: 0.34,
    metalness: 0.08,
    clearcoat: 0.32,
    clearcoatRoughness: 0.22,
    iridescence: 0.0,
    opacity: 1.0,
    ior: 1.52,
    bumpScale: 0.14,
    envMapIntensity: 0.92,
    hasDewdropCharm: false,
    hasEndFerrule: false,
    archRatio: 0,
    tones: [
      { id: "ac_sage", baseHex: 0x6f8472, litHex: 0xc2dcc6, emissiveHex: 0x8fb094, coreHex: 0xf2faf3, collarHex: 0xc8d0da, css: "#6F8472", topCss: "#879E8A", midCss: "#6F8472", botCss: "#4F6152", edgeCss: "#344236", rgb: "111, 132, 114" },
      { id: "ac_terracotta", baseHex: 0x9c6e56, litHex: 0xe6baa0, emissiveHex: 0xc48b6c, coreHex: 0xfdf2ea, collarHex: 0xc8d0da, css: "#9C6E56", topCss: "#B4856C", midCss: "#9C6E56", botCss: "#734F3C", edgeCss: "#4D3326", rgb: "156, 110, 86" },
      { id: "ac_ochre", baseHex: 0xb29264, litHex: 0xf0d6ad, emissiveHex: 0xd4b07c, coreHex: 0xfff8eb, collarHex: 0xc8d0da, css: "#B29264", topCss: "#C9AA7C", midCss: "#B29264", botCss: "#856B45", edgeCss: "#59462C", rgb: "178, 146, 100" },
      { id: "ac_slate", baseHex: 0x6c7a89, litHex: 0xbcd0e4, emissiveHex: 0x8ea4ba, coreHex: 0xf0f6fc, collarHex: 0xc8d0da, css: "#6C7A89", topCss: "#8494A6", midCss: "#6C7A89", botCss: "#4E5A66", edgeCss: "#343D47", rgb: "108, 122, 137" },
      { id: "ac_clay", baseHex: 0x8e796b, litHex: 0xd9c6b8, emissiveHex: 0xb59c8b, coreHex: 0xfaf4ef, collarHex: 0xc8d0da, css: "#8E796B", topCss: "#A69082", midCss: "#8E796B", botCss: "#69584D", edgeCss: "#473B33", rgb: "142, 121, 107" },
      { id: "ac_olive", baseHex: 0x84876c, litHex: 0xd4d8b8, emissiveHex: 0xaab08a, coreHex: 0xf7f8ee, collarHex: 0xc8d0da, css: "#84876C", topCss: "#9CA082", midCss: "#84876C", botCss: "#61644E", edgeCss: "#424534", rgb: "132, 135, 108" },
    ],
  },
  studio_obsidian: {
    id: "studio_obsidian",
    textureKind: "kintsugi",
    roughness: 0.30,
    metalness: 0.14,
    clearcoat: 0.58,
    clearcoatRoughness: 0.16,
    iridescence: 0.0,
    opacity: 1.0,
    ior: 1.54,
    bumpScale: 0.04,
    envMapIntensity: 1.35,
    hasDewdropCharm: false,
    hasEndFerrule: false,
    archRatio: 0,
    tones: [
      { id: "obs_cyan", baseHex: 0x1a1e28, litHex: 0x62f4ff, emissiveHex: 0x3ae8ff, coreHex: 0xe6fdff, collarHex: 0xcfd9e6, css: "#42EEFF", topCss: "#262C3B", midCss: "#1A1E28", botCss: "#11141C", edgeCss: "#0A0C12", rgb: "66, 238, 255" },
      { id: "obs_ice", baseHex: 0x1c212c, litHex: 0x86f6ff, emissiveHex: 0x52e6ff, coreHex: 0xebfeff, collarHex: 0xcfd9e6, css: "#5CEBFF", topCss: "#283040", midCss: "#1C212C", botCss: "#12161F", edgeCss: "#0A0D14", rgb: "92, 235, 255" },
      { id: "obs_sky", baseHex: 0x181f2b, litHex: 0x68d4ff, emissiveHex: 0x36b8ff, coreHex: 0xe6f8ff, collarHex: 0xcfd9e6, css: "#42C4FF", topCss: "#242E40", midCss: "#181F2B", botCss: "#10151F", edgeCss: "#090C14", rgb: "66, 196, 255" },
      { id: "obs_glacier", baseHex: 0x1b222e, litHex: 0x76e8ff, emissiveHex: 0x48d6ff, coreHex: 0xeafbff, collarHex: 0xcfd9e6, css: "#54DEFF", topCss: "#273142", midCss: "#1B222E", botCss: "#111620", edgeCss: "#0A0D15", rgb: "84, 222, 255" },
      { id: "obs_aqua", baseHex: 0x19212a, litHex: 0x68f8ec, emissiveHex: 0x34e2d8, coreHex: 0xe6fffc, collarHex: 0xcfd9e6, css: "#40ECE0", topCss: "#25303D", midCss: "#19212A", botCss: "#10161D", edgeCss: "#090C12", rgb: "64, 236, 224" },
      { id: "obs_cobalt", baseHex: 0x171d29, litHex: 0x6ec2ff, emissiveHex: 0x369eff, coreHex: 0xe6f4ff, collarHex: 0xcfd9e6, css: "#48A8FF", topCss: "#232B3D", midCss: "#171D29", botCss: "#0F131D", edgeCss: "#080B12", rgb: "72, 168, 255" },
    ],
  },
  murano_crystal: {
    id: "murano_crystal",
    textureKind: "crystal",
    roughness: 0.04,
    metalness: 0.06,
    clearcoat: 1.0,
    clearcoatRoughness: 0.012,
    iridescence: 0.28,
    opacity: 1.0,
    ior: 1.72,
    bumpScale: 0.04,
    envMapIntensity: 2.35,
    hasDewdropCharm: true,
    hasEndFerrule: true,
    archRatio: 0,
    tones: [
      { id: "sapphire", baseHex: 0x1e58d8, litHex: 0x8cc2ff, emissiveHex: 0x3684ff, coreHex: 0xe8f4ff, collarHex: 0xe2ecfa, css: "#2C6EE8", topCss: "#4888FF", midCss: "#1E58D8", botCss: "#103594", edgeCss: "#081E5C", rgb: "44, 110, 232" },
      { id: "azure", baseHex: 0x1674e6, litHex: 0x8ed6ff, emissiveHex: 0x38a2ff, coreHex: 0xebf8ff, collarHex: 0xe2ecfa, css: "#2686F2", topCss: "#4AA0FF", midCss: "#1674E6", botCss: "#0B4BA3", edgeCss: "#062B66", rgb: "38, 134, 242" },
      { id: "cerulean", baseHex: 0x128ce0, litHex: 0x90e4ff, emissiveHex: 0x36beff, coreHex: 0xecfbff, collarHex: 0xe2ecfa, css: "#229EED", topCss: "#4AB6FF", midCss: "#128CE0", botCss: "#085B9C", edgeCss: "#043763", rgb: "34, 158, 237" },
      { id: "moon_ice", baseHex: 0x26a2d8, litHex: 0x9eeeff, emissiveHex: 0x48d0ff, coreHex: 0xeefcff, collarHex: 0xe2ecfa, css: "#36B4E8", topCss: "#5ACAFA", midCss: "#26A2D8", botCss: "#146B96", edgeCss: "#0A415E", rgb: "54, 180, 232" },
      { id: "cobalt_dew", baseHex: 0x2c48c8, litHex: 0x98b4ff, emissiveHex: 0x4c74ff, coreHex: 0xedf2ff, collarHex: 0xe2ecfa, css: "#3C5CE0", topCss: "#5A7AFF", midCss: "#2C48C8", botCss: "#1A2B8A", edgeCss: "#0E1957", rgb: "60, 92, 224" },
      { id: "glacial_blue", baseHex: 0x3482cc, litHex: 0xa4dcff, emissiveHex: 0x54b2ff, coreHex: 0xf0f9ff, collarHex: 0xe2ecfa, css: "#4494DC", topCss: "#66AEF0", midCss: "#3482CC", botCss: "#1E568F", edgeCss: "#11345C", rgb: "68, 148, 220" },
    ],
  },
  artisan_marimba: {
    id: "artisan_marimba",
    textureKind: "wood",
    roughness: 0.28,
    metalness: 0.02,
    clearcoat: 0.72,
    clearcoatRoughness: 0.08,
    iridescence: 0.0,
    opacity: 1.0,
    ior: 1.52,
    bumpScale: 0.26,
    envMapIntensity: 1.48,
    hasDewdropCharm: false,
    hasEndFerrule: true,
    archRatio: 0,
    tones: [
      { id: "rosewood", baseHex: 0x8c4a2b, litHex: 0xf2b586, emissiveHex: 0xd98448, coreHex: 0xfff0dc, collarHex: 0xf0c264, css: "#9E5836", topCss: "#B56A46", midCss: "#8C4A2B", botCss: "#5E2F19", edgeCss: "#3B1C0E", rgb: "158, 88, 54" },
      { id: "honey_maple", baseHex: 0xb87638, litHex: 0xffd496, emissiveHex: 0xeba452, coreHex: 0xfff5e0, collarHex: 0xf0c264, css: "#C88644", topCss: "#DB9B58", midCss: "#B87638", botCss: "#825020", edgeCss: "#523112", rgb: "200, 134, 68" },
      { id: "smoked_walnut", baseHex: 0x764226, litHex: 0xe8af7e, emissiveHex: 0xc97d42, coreHex: 0xffeed8, collarHex: 0xf0c264, css: "#874E30", topCss: "#9E6040", midCss: "#764226", botCss: "#4F2A16", edgeCss: "#32190C", rgb: "135, 78, 48" },
      { id: "cherry_wood", baseHex: 0x9c5532, litHex: 0xf5be8e, emissiveHex: 0xde8e50, coreHex: 0xfff1de, collarHex: 0xf2ac82, css: "#AE643E", topCss: "#C47750", midCss: "#9C5532", botCss: "#6B381E", edgeCss: "#452211", rgb: "174, 100, 62" },
      { id: "hinoki", baseHex: 0xc48a4a, litHex: 0xffdfa2, emissiveHex: 0xf0b462, coreHex: 0xfff7e4, collarHex: 0xebd080, css: "#D49A58", topCss: "#E6AE6C", midCss: "#C48A4A", botCss: "#8C5E2D", edgeCss: "#593A1A", rgb: "212, 154, 88" },
      { id: "teak_amber", baseHex: 0xa6642e, litHex: 0xf8c88c, emissiveHex: 0xe39648, coreHex: 0xfff3de, collarHex: 0xf0c264, css: "#B8743A", topCss: "#CC884E", midCss: "#A6642E", botCss: "#73421B", edgeCss: "#4A290F", rgb: "184, 116, 58" },
    ],
  },
  celadon_porcelain: {
    id: "celadon_porcelain",
    textureKind: "porcelain",
    roughness: 0.06,
    metalness: 0.02,
    clearcoat: 1.0,
    clearcoatRoughness: 0.015,
    iridescence: 0.22,
    opacity: 1.0,
    ior: 1.62,
    bumpScale: 0.08,
    envMapIntensity: 1.92,
    hasDewdropCharm: false,
    hasEndFerrule: true,
    archRatio: 0,
    tones: [
      { id: "celadon", baseHex: 0x4ca88e, litHex: 0xb6f5e0, emissiveHex: 0x6cd6b8, coreHex: 0xeefff9, collarHex: 0xf0ca7c, css: "#5AB89D", topCss: "#74CCB2", midCss: "#4CA88E", botCss: "#307360", edgeCss: "#1D4A3D", rgb: "90, 184, 157" },
      { id: "jade_glaze", baseHex: 0x3b9980, litHex: 0xa8f0d8, emissiveHex: 0x58caa8, coreHex: 0xecfff8, collarHex: 0xf0ca7c, css: "#49A88F", topCss: "#62BEA5", midCss: "#3B9980", botCss: "#246654", edgeCss: "#154034", rgb: "73, 168, 143" },
      { id: "seafoam_kiln", baseHex: 0x5cb89e, litHex: 0xc2fae8, emissiveHex: 0x7ce2c4, coreHex: 0xf2fffa, collarHex: 0xf0ca7c, css: "#6AC6AC", topCss: "#84D9C0", midCss: "#5CB89E", botCss: "#3B806C", edgeCss: "#245245", rgb: "106, 198, 172" },
      { id: "mist_celadon", baseHex: 0x6cc2aa, litHex: 0xcefced, emissiveHex: 0x8ae8cc, coreHex: 0xf4fffc, collarHex: 0xf0ca7c, css: "#7ACFB7", topCss: "#96E0CB", midCss: "#6CC2AA", botCss: "#468A77", edgeCss: "#2B594C", rgb: "122, 207, 183" },
      { id: "deep_jade", baseHex: 0x328872, litHex: 0x9ce8d0, emissiveHex: 0x4ebe9e, coreHex: 0xeafff7, collarHex: 0xf0ca7c, css: "#3F9881", topCss: "#57B098", midCss: "#328872", botCss: "#1D594A", edgeCss: "#11382E", rgb: "63, 152, 129" },
      { id: "ivory_kiln", baseHex: 0x7ac8b4, litHex: 0xd6fff2, emissiveHex: 0x98edd6, coreHex: 0xf5fffc, collarHex: 0xf0ca7c, css: "#88D6C2", topCss: "#A2E6D4", midCss: "#7AC8B4", botCss: "#509180", edgeCss: "#325E53", rgb: "136, 214, 194" },
    ],
  },
  sculpted_brass: {
    id: "sculpted_brass",
    textureKind: "brushed_metal",
    roughness: 0.14,
    metalness: 1.0,
    clearcoat: 0.0,
    clearcoatRoughness: 0.12,
    iridescence: 0.0,
    opacity: 1.0,
    ior: 1.5,
    bumpScale: 0.12,
    envMapIntensity: 1.65,
    hasDewdropCharm: false,
    hasEndFerrule: true,
    archRatio: 0,
    tones: [
      { id: "champagne_gold", baseHex: 0xd9b05c, litHex: 0xffea9c, emissiveHex: 0xf0c868, coreHex: 0xfff8dc, collarHex: 0xdcb054, css: "#E2BA68", topCss: "#F0CC7E", midCss: "#D9B05C", botCss: "#9C7B38", edgeCss: "#634C1F", rgb: "226, 186, 104" },
      { id: "satin_brass", baseHex: 0xc89e4c, litHex: 0xffe28c, emissiveHex: 0xe6ba58, coreHex: 0xfff6d6, collarHex: 0xdcb054, css: "#D4AA58", topCss: "#E6BE6E", midCss: "#C89E4C", botCss: "#8C6C2D", edgeCss: "#594319", rgb: "212, 170, 88" },
      { id: "antique_bronze", baseHex: 0xb68642, litHex: 0xffd68a, emissiveHex: 0xdca650, coreHex: 0xfff3d4, collarHex: 0xbe883e, css: "#C4944E", topCss: "#D6A862", midCss: "#B68642", botCss: "#7D5925", edgeCss: "#4F3715", rgb: "196, 148, 78" },
      { id: "pale_electrum", baseHex: 0xe2c278, litHex: 0xfff2b4, emissiveHex: 0xf5d682, coreHex: 0xfffbe6, collarHex: 0xe6c47a, css: "#EBCC84", topCss: "#F7DC9A", midCss: "#E2C278", botCss: "#A68A4B", edgeCss: "#6B572D", rgb: "235, 204, 132" },
      { id: "rose_brass", baseHex: 0xca9258, litHex: 0xffdc9e, emissiveHex: 0xe8b268, coreHex: 0xfff5dc, collarHex: 0xd49658, css: "#D69E64", topCss: "#E8B27A", midCss: "#CA9258", botCss: "#8F6235", edgeCss: "#5C3D1E", rgb: "214, 158, 100" },
      { id: "burnished_gold", baseHex: 0xd0a64e, litHex: 0xffe692, emissiveHex: 0xedc25e, coreHex: 0xfff7d8, collarHex: 0xdcb054, css: "#DCB25A", topCss: "#EDC670", midCss: "#D0A64E", botCss: "#94722E", edgeCss: "#5E471A", rgb: "220, 178, 90" },
    ],
  },
  kintsugi_stone: {
    id: "kintsugi_stone",
    textureKind: "kintsugi",
    roughness: 0.22,
    metalness: 0.12,
    clearcoat: 0.88,
    clearcoatRoughness: 0.04,
    iridescence: 0.0,
    opacity: 1.0,
    ior: 1.56,
    bumpScale: 0.22,
    envMapIntensity: 1.82,
    hasDewdropCharm: false,
    hasEndFerrule: true,
    archRatio: 0,
    tones: [
      { id: "basalt_gold", baseHex: 0x262932, litHex: 0xffd86e, emissiveHex: 0xf5be38, coreHex: 0xfff5cc, collarHex: 0xf5ca62, css: "#2F333E", topCss: "#3E4352", midCss: "#262932", botCss: "#181A21", edgeCss: "#0E1014", rgb: "47, 51, 62" },
      { id: "charcoal_gold", baseHex: 0x2c2e36, litHex: 0xffe07c, emissiveHex: 0xfac846, coreHex: 0xfff6d2, collarHex: 0xf5ca62, css: "#363942", topCss: "#464954", midCss: "#2C2E36", botCss: "#1C1E24", edgeCss: "#111217", rgb: "54, 57, 66" },
      { id: "slate_gold", baseHex: 0x222730, litHex: 0xffd262, emissiveHex: 0xefb42c, coreHex: 0xfff3c6, collarHex: 0xf5ca62, css: "#2C323D", topCss: "#3A4250", midCss: "#222730", botCss: "#151920", edgeCss: "#0C0F14", rgb: "44, 50, 61" },
      { id: "obsidian_gold", baseHex: 0x1e2028, litHex: 0xffdc76, emissiveHex: 0xf7c23e, coreHex: 0xfff5ce, collarHex: 0xf5ca62, css: "#282A34", topCss: "#363946", midCss: "#1E2028", botCss: "#13141A", edgeCss: "#0A0B0F", rgb: "40, 42, 52" },
      { id: "ash_gold", baseHex: 0x32343c, litHex: 0xffe488, emissiveHex: 0xffcf52, coreHex: 0xfff8d8, collarHex: 0xf5ca62, css: "#3D404A", topCss: "#4E525E", midCss: "#32343C", botCss: "#212329", edgeCss: "#14151A", rgb: "61, 64, 74" },
      { id: "river_basalt", baseHex: 0x282d34, litHex: 0xffd668, emissiveHex: 0xf2ba34, coreHex: 0xfff4ca, collarHex: 0xf5ca62, css: "#323840", topCss: "#424954", midCss: "#282D34", botCss: "#1A1E24", edgeCss: "#0F1216", rgb: "50, 56, 64" },
    ],
  },
  aurora_ribbon: {
    id: "aurora_ribbon",
    textureKind: "crystal",
    roughness: 0.06,
    metalness: 0.05,
    clearcoat: 1.0,
    clearcoatRoughness: 0.018,
    iridescence: 1.0,
    opacity: 1.0,
    ior: 1.62,
    bumpScale: 0.04,
    envMapIntensity: 2.15,
    hasDewdropCharm: true,
    hasEndFerrule: false,
    archRatio: 0,
    tones: [
      { id: "opal_teal", baseHex: 0x1eb8a8, litHex: 0x9cfce8, emissiveHex: 0x3ce2ce, coreHex: 0xeffffc, collarHex: 0xe2eaf8, css: "#2AC6B6", topCss: "#4CDAC8", midCss: "#1EB8A8", botCss: "#10786E", edgeCss: "#084B45", rgb: "42, 198, 182" },
      { id: "opal_aqua", baseHex: 0x1aa8c8, litHex: 0x9ceeff, emissiveHex: 0x3cd4f2, coreHex: 0xf0fcff, collarHex: 0xe2eaf8, css: "#28B6D6", topCss: "#4CCCE8", midCss: "#1AA8C8", botCss: "#0E6D85", edgeCss: "#074354", rgb: "40, 182, 214" },
      { id: "opal_sky", baseHex: 0x2a94dc, litHex: 0xa4dcff, emissiveHex: 0x4cc0ff, coreHex: 0xf0f9ff, collarHex: 0xe2eaf8, css: "#3AA4EA", topCss: "#5CB8F5", midCss: "#2A94DC", botCss: "#185E91", edgeCss: "#0E3A5C", rgb: "58, 164, 234" },
      { id: "opal_mint", baseHex: 0x26c49c, litHex: 0xa4ffe4, emissiveHex: 0x46eab8, coreHex: 0xf0fff9, collarHex: 0xe2eaf8, css: "#34D2AA", topCss: "#58E4BE", midCss: "#26C49C", botCss: "#158065", edgeCss: "#0B503F", rgb: "52, 210, 170" },
      { id: "opal_ice", baseHex: 0x44a6d8, litHex: 0xb2e6ff, emissiveHex: 0x66ceff, coreHex: 0xf2fbff, collarHex: 0xe2eaf8, css: "#52B4E6", topCss: "#72C8F2", midCss: "#44A6D8", botCss: "#286C91", edgeCss: "#17435C", rgb: "82, 180, 230" },
      { id: "opal_pearl", baseHex: 0x3ab4c4, litHex: 0xacf2fa, emissiveHex: 0x5cdce8, coreHex: 0xf2fdff, collarHex: 0xe2eaf8, css: "#48C2D2", topCss: "#68D6E4", midCss: "#3AB4C4", botCss: "#227582", edgeCss: "#134952", rgb: "72, 194, 210" },
    ],
  },
};

export const HARDWARE_STYLE_SPECS: Record<HardwareStyleId, HardwareVisualSpec> = {
  kinetic_wire: {
    id: "kinetic_wire",
    textureKind: "brushed_metal",
    collarHex: 0xc8d0da,
    domeHex: 0xbec6d0,
    domeLitHex: 0xe8eef5,
    prismHex: 0xb4bcc6,
    prismLitHex: 0xf2f6fa,
    railPrimaryHex: 0xbcc4ce,
    railTrimHex: 0x8f98a6,
    emitterFaceHex: 0x565c66,
    accentCss: "#C8D0DC",
    metalness: 0.72,
    roughness: 0.36,
    clearcoat: 0.15,
  },
  twin_chrome: {
    id: "twin_chrome",
    textureKind: "brushed_metal",
    collarHex: 0xd8e1ec,
    domeHex: 0x262c3a,
    domeLitHex: 0x62f4ff,
    prismHex: 0x2a3142,
    prismLitHex: 0xffdf24,
    railPrimaryHex: 0xbcc8d8,
    railTrimHex: 0x62f4ff,
    emitterFaceHex: 0x181d28,
    accentCss: "#CBD7E6",
    metalness: 0.96,
    roughness: 0.16,
    clearcoat: 0.25,
  },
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

const STORAGE_KEY = "orbital_chime_instrument_style_v6";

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
