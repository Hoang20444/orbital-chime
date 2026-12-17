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
      { id: "ac_lime", baseHex: 0x38d648, litHex: 0x7eff88, emissiveHex: 0x16e82e, coreHex: 0xeaffec, collarHex: 0xc8d0da, css: "#38D648", topCss: "#50E85E", midCss: "#38D648", botCss: "#1E942A", edgeCss: "#105C18", rgb: "56, 214, 72" },
      { id: "ac_crimson", baseHex: 0xe62e42, litHex: 0xff7888, emissiveHex: 0xf22840, coreHex: 0xffe6e9, collarHex: 0xc8d0da, css: "#E62E42", topCss: "#F7485B", midCss: "#E62E42", botCss: "#9C1626", edgeCss: "#620A14", rgb: "230, 46, 66" },
      { id: "ac_amber", baseHex: 0xf5b818, litHex: 0xffe474, emissiveHex: 0xffba12, coreHex: 0xfff8dc, collarHex: 0xc8d0da, css: "#F5B818", topCss: "#FFCA38", midCss: "#F5B818", botCss: "#AD7C06", edgeCss: "#6E4D02", rgb: "245, 184, 24" },
      { id: "ac_cobalt", baseHex: 0x1e84f0, litHex: 0x78beff, emissiveHex: 0x1a82ff, coreHex: 0xe6f3ff, collarHex: 0xc8d0da, css: "#1E84F0", topCss: "#3E9BFF", midCss: "#1E84F0", botCss: "#0E52A0", edgeCss: "#073266", rgb: "30, 132, 240" },
      { id: "ac_magenta", baseHex: 0xe4329c, litHex: 0xff82cc, emissiveHex: 0xf22ca4, coreHex: 0xffe6f5, collarHex: 0xc8d0da, css: "#E4329C", topCss: "#F54EB2", midCss: "#E4329C", botCss: "#981664", edgeCss: "#5E0A3D", rgb: "228, 50, 156" },
      { id: "ac_violet", baseHex: 0x8a3ef0, litHex: 0xc494ff, emissiveHex: 0x8e3aff, coreHex: 0xf2e8ff, collarHex: 0xc8d0da, css: "#8A3EF0", topCss: "#A05EFF", midCss: "#8A3EF0", botCss: "#541DA6", edgeCss: "#320E68", rgb: "138, 62, 240" },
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
      { id: "obs_solar", baseHex: 0x1c1f29, litHex: 0xfff058, emissiveHex: 0xffdf24, coreHex: 0xfffce0, collarHex: 0xcfd9e6, css: "#FFE436", topCss: "#292D3C", midCss: "#1C1F29", botCss: "#12151D", edgeCss: "#0B0D13", rgb: "255, 228, 54" },
      { id: "obs_mint", baseHex: 0x19202a, litHex: 0x5effb2, emissiveHex: 0x22f08e, coreHex: 0xe4fff2, collarHex: 0xcfd9e6, css: "#30F59A", topCss: "#252E3C", midCss: "#19202A", botCss: "#10151D", edgeCss: "#090C12", rgb: "48, 245, 154" },
      { id: "obs_violet", baseHex: 0x1d1d2b, litHex: 0xd07aff, emissiveHex: 0xb23cff, coreHex: 0xf7e8ff, collarHex: 0xcfd9e6, css: "#BC4DFF", topCss: "#2B2B3F", midCss: "#1D1D2B", botCss: "#13131F", edgeCss: "#0B0B14", rgb: "188, 77, 255" },
      { id: "obs_magenta", baseHex: 0x1f1c29, litHex: 0xff78d4, emissiveHex: 0xff3ab8, coreHex: 0xffe8f7, collarHex: 0xcfd9e6, css: "#FF4BC4", topCss: "#2E293C", midCss: "#1F1C29", botCss: "#14121C", edgeCss: "#0C0A12", rgb: "255, 75, 196" },
      { id: "obs_cobalt", baseHex: 0x181f2c, litHex: 0x6ec2ff, emissiveHex: 0x369eff, coreHex: 0xe6f4ff, collarHex: 0xcfd9e6, css: "#48A8FF", topCss: "#242D40", midCss: "#181F2C", botCss: "#10141F", edgeCss: "#090C14", rgb: "72, 168, 255" },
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
      { id: "amethyst", baseHex: 0x4c0eff, litHex: 0xb88cff, emissiveHex: 0x7628ff, coreHex: 0xf4e8ff, collarHex: 0xf0c264, css: "#6024FF", topCss: "#7B44FF", midCss: "#4C0EFF", botCss: "#2F06A3", edgeCss: "#1B0266", rgb: "96, 36, 255" },
      { id: "amber", baseHex: 0xf56800, litHex: 0xffd270, emissiveHex: 0xff8c0a, coreHex: 0xfff3c2, collarHex: 0xf0c264, css: "#FF7808", topCss: "#FF9626", midCss: "#F56800", botCss: "#B04200", edgeCss: "#6E2600", rgb: "255, 120, 8" },
      { id: "sapphire", baseHex: 0x005eff, litHex: 0x78c4ff, emissiveHex: 0x1080ff, coreHex: 0xdff4ff, collarHex: 0xebd080, css: "#0C70FF", topCss: "#3090FF", midCss: "#005EFF", botCss: "#0037A6", edgeCss: "#001F63", rgb: "12, 112, 255" },
      { id: "rose", baseHex: 0xe80854, litHex: 0xff8eb6, emissiveHex: 0xff1e6c, coreHex: 0xffe4ef, collarHex: 0xf2ac82, css: "#F51864", topCss: "#FF3E80", midCss: "#E80854", botCss: "#9C0436", edgeCss: "#5E0120", rgb: "245, 24, 100" },
      { id: "emerald", baseHex: 0x00d846, litHex: 0x80ffb0, emissiveHex: 0x0cf05c, coreHex: 0xe0ffec, collarHex: 0xf0c264, css: "#08E050", topCss: "#2CF06E", midCss: "#00D846", botCss: "#00882A", edgeCss: "#005218", rgb: "8, 224, 80" },
      { id: "moon_ice", baseHex: 0x00a8d8, litHex: 0x84ebff, emissiveHex: 0x10c8ff, coreHex: 0xe6fbff, collarHex: 0xe2ecfa, css: "#08B8EB", topCss: "#30D2FF", midCss: "#00A8D8", botCss: "#00668A", edgeCss: "#003E57", rgb: "8, 184, 235" },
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
      { id: "rosewood", baseHex: 0xe03216, litHex: 0xff9476, emissiveHex: 0xff4e24, coreHex: 0xffe2cc, collarHex: 0xf0c264, css: "#F24424", topCss: "#FA5838", midCss: "#E03216", botCss: "#941A08", edgeCss: "#5C0D03", rgb: "242, 68, 36" },
      { id: "honey_maple", baseHex: 0xff9c00, litHex: 0xffe27a, emissiveHex: 0xffb414, coreHex: 0xfff4c4, collarHex: 0xf0c264, css: "#FFAA14", topCss: "#FFBC38", midCss: "#FF9C00", botCss: "#B56400", edgeCss: "#733D00", rgb: "255, 170, 20" },
      { id: "smoked_walnut", baseHex: 0xc94a10, litHex: 0xffa66e, emissiveHex: 0xf5661c, coreHex: 0xffe4c4, collarHex: 0xf0c264, css: "#E86020", topCss: "#F07032", midCss: "#C94A10", botCss: "#822A05", edgeCss: "#521802", rgb: "232, 96, 32" },
      { id: "cherry_wood", baseHex: 0xf53d20, litHex: 0xff9c86, emissiveHex: 0xff5434, coreHex: 0xffe6dc, collarHex: 0xf2ac82, css: "#FF5234", topCss: "#FF684C", midCss: "#F53D20", botCss: "#A81E0A", edgeCss: "#6B0F04", rgb: "255, 82, 52" },
      { id: "hinoki", baseHex: 0xffbc0a, litHex: 0xfff08c, emissiveHex: 0xffcf24, coreHex: 0xfff8d0, collarHex: 0xebd080, css: "#FFC820", topCss: "#FFD446", midCss: "#FFBC0A", botCss: "#B87E00", edgeCss: "#754F00", rgb: "255, 200, 32" },
      { id: "teak_amber", baseHex: 0xf06e00, litHex: 0xffc468, emissiveHex: 0xff8814, coreHex: 0xffeecc, collarHex: 0xf0c264, css: "#FF8010", topCss: "#FF9430", midCss: "#F06E00", botCss: "#A34400", edgeCss: "#662800", rgb: "255, 128, 16" },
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
      { id: "celadon", baseHex: 0x00d684, litHex: 0x8cffd4, emissiveHex: 0x10f09c, coreHex: 0xe2fff4, collarHex: 0xf0ca7c, css: "#0CE694", topCss: "#34F2AA", midCss: "#00D684", botCss: "#008A52", edgeCss: "#005432", rgb: "12, 230, 148" },
      { id: "sakura_glaze", baseHex: 0xff2e78, litHex: 0xffa8c8, emissiveHex: 0xff488e, coreHex: 0xffe8f2, collarHex: 0xf2ac82, css: "#FF448A", topCss: "#FF649E", midCss: "#FF2E78", botCss: "#B5104C", edgeCss: "#73062E", rgb: "255, 68, 138" },
      { id: "cobalt_mist", baseHex: 0x007cff, litHex: 0x8cc8ff, emissiveHex: 0x249aff, coreHex: 0xe4f4ff, collarHex: 0xf0ca7c, css: "#1C92FF", topCss: "#44A8FF", midCss: "#007CFF", botCss: "#0048B0", edgeCss: "#002B6E", rgb: "28, 146, 255" },
      { id: "tea_ochre", baseHex: 0xff9808, litHex: 0xffe088, emissiveHex: 0xffb220, coreHex: 0xfff5d0, collarHex: 0xf0ca7c, css: "#FFA81C", topCss: "#FFBC42", midCss: "#FF9808", botCss: "#B86000", edgeCss: "#753B00", rgb: "255, 168, 28" },
      { id: "wisteria_clay", baseHex: 0x8236ff, litHex: 0xd0aaff, emissiveHex: 0x9c54ff, coreHex: 0xf4ebff, collarHex: 0xf0ca7c, css: "#944CFF", topCss: "#AB70FF", midCss: "#8236FF", botCss: "#4E12B8", edgeCss: "#2F0775", rgb: "148, 76, 255" },
      { id: "ivory_kiln", baseHex: 0x00d8c8, litHex: 0x94fff6, emissiveHex: 0x1cf2e2, coreHex: 0xe6fffd, collarHex: 0xf0ca7c, css: "#14E8D8", topCss: "#42F5E8", midCss: "#00D8C8", botCss: "#008A80", edgeCss: "#00544E", rgb: "20, 232, 216" },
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
      { id: "champagne_gold", baseHex: 0xffb800, litHex: 0xffea84, emissiveHex: 0xffcc1c, coreHex: 0xfff7cc, collarHex: 0xdcb054, css: "#FFC414", topCss: "#FFD446", midCss: "#FFB800", botCss: "#B87800", edgeCss: "#754B00", rgb: "255, 196, 20" },
      { id: "rose_copper", baseHex: 0xff5628, litHex: 0xffb292, emissiveHex: 0xff7042, coreHex: 0xffe8dc, collarHex: 0xd47654, css: "#FF6A3E", topCss: "#FF845E", midCss: "#FF5628", botCss: "#B52808", edgeCss: "#731602", rgb: "255, 106, 62" },
      { id: "titanium_blue", baseHex: 0x009cff, litHex: 0x96d8ff, emissiveHex: 0x24b4ff, coreHex: 0xe6f7ff, collarHex: 0xe6c47a, css: "#1EB0FF", topCss: "#4AC2FF", midCss: "#009CFF", botCss: "#005EB0", edgeCss: "#003970", rgb: "30, 176, 255" },
      { id: "antique_bronze", baseHex: 0xff8c08, litHex: 0xffd67c, emissiveHex: 0xffa624, coreHex: 0xfff2c6, collarHex: 0xbe883e, css: "#FF9E20", topCss: "#FFB446", midCss: "#FF8C08", botCss: "#B05400", edgeCss: "#703400", rgb: "255, 158, 32" },
      { id: "brushed_platinum", baseHex: 0x38ccff, litHex: 0xc2f0ff, emissiveHex: 0x5cdbff, coreHex: 0xf0fbff, collarHex: 0xe6c47a, css: "#52D6FF", topCss: "#7CE2FF", midCss: "#38CCFF", botCss: "#1082B5", edgeCss: "#074F73", rgb: "82, 214, 255" },
      { id: "verdigris_brass", baseHex: 0x00d8a4, litHex: 0x8effe4, emissiveHex: 0x18f2bc, coreHex: 0xe4fff8, collarHex: 0xebd080, css: "#10E8B4", topCss: "#3EF5C8", midCss: "#00D8A4", botCss: "#008A68", edgeCss: "#00543F", rgb: "16, 232, 180" },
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
      { id: "basalt_gold", baseHex: 0x1a64ff, litHex: 0xffd258, emissiveHex: 0xffbe1c, coreHex: 0xfff2be, collarHex: 0xf5ca62, css: "#2E74FF", topCss: "#4A88FF", midCss: "#1A64FF", botCss: "#0A36A8", edgeCss: "#041E69", rgb: "46, 116, 255" },
      { id: "river_jade", baseHex: 0x00c978, litHex: 0x8effca, emissiveHex: 0x18ea94, coreHex: 0xe6fff2, collarHex: 0xf5ca62, css: "#10DE8A", topCss: "#36EB9E", midCss: "#00C978", botCss: "#007E4A", edgeCss: "#004D2C", rgb: "16, 222, 138" },
      { id: "lapis_stone", baseHex: 0x0074ff, litHex: 0x8cc8ff, emissiveHex: 0x2494ff, coreHex: 0xe8f5ff, collarHex: 0xf5ca62, css: "#1C8CFF", topCss: "#42A2FF", midCss: "#0074FF", botCss: "#0044AD", edgeCss: "#00286B", rgb: "28, 140, 255" },
      { id: "plum_slate", baseHex: 0x9824ec, litHex: 0xe4a8ff, emissiveHex: 0xb648ff, coreHex: 0xf8ebff, collarHex: 0xf5ca62, css: "#AE3EFF", topCss: "#C264FF", midCss: "#9824EC", botCss: "#5E0C9E", edgeCss: "#3A0563", rgb: "174, 62, 255" },
      { id: "terracotta_gold", baseHex: 0xf5481c, litHex: 0xffb288, emissiveHex: 0xff6630, coreHex: 0xffead4, collarHex: 0xf5ca62, css: "#FF5E2E", topCss: "#FF7A50", midCss: "#F5481C", botCss: "#A82406", edgeCss: "#691402", rgb: "255, 94, 46" },
      { id: "alabaster_gold", baseHex: 0xffba08, litHex: 0xffee8c, emissiveHex: 0xffcf24, coreHex: 0xfff8d4, collarHex: 0xf5ca62, css: "#FFC820", topCss: "#FFD64A", midCss: "#FFBA08", botCss: "#B57A00", edgeCss: "#734B00", rgb: "255, 200, 32" },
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
      { id: "opal_lavender", baseHex: 0x9628ff, litHex: 0xdcaeff, emissiveHex: 0xb24aff, coreHex: 0xffffff, collarHex: 0xe2eaf8, css: "#AA42FF", topCss: "#C068FF", midCss: "#9628FF", botCss: "#5A0CB5", edgeCss: "#370573", rgb: "170, 66, 255" },
      { id: "opal_peach", baseHex: 0xff5a28, litHex: 0xffbe9e, emissiveHex: 0xff7846, coreHex: 0xffffff, collarHex: 0xf0dcc0, css: "#FF7040", topCss: "#FF8C64", midCss: "#FF5A28", botCss: "#B82C08", edgeCss: "#751802", rgb: "255, 112, 64" },
      { id: "opal_sky", baseHex: 0x00b4ff, litHex: 0x9ce2ff, emissiveHex: 0x24c8ff, coreHex: 0xffffff, collarHex: 0xe2eaf8, css: "#1CC2FF", topCss: "#48D2FF", midCss: "#00B4FF", botCss: "#006CB5", edgeCss: "#004273", rgb: "28, 194, 255" },
      { id: "opal_rose", baseHex: 0xff2496, litHex: 0xffa4d4, emissiveHex: 0xff46aa, coreHex: 0xffffff, collarHex: 0xf0d8e4, css: "#FF3EA2", topCss: "#FF66B6", midCss: "#FF2496", botCss: "#B50862", edgeCss: "#73023C", rgb: "255, 62, 162" },
      { id: "opal_mint", baseHex: 0x00e09e, litHex: 0x94ffe0, emissiveHex: 0x1cf5b6, coreHex: 0xffffff, collarHex: 0xe2eaf8, css: "#10F0B0", topCss: "#42FAC6", midCss: "#00E09E", botCss: "#008E64", edgeCss: "#00593E", rgb: "16, 240, 176" },
      { id: "opal_pearl", baseHex: 0x00ccff, litHex: 0xa8ecff, emissiveHex: 0x2cdbff, coreHex: 0xffffff, collarHex: 0xeee0c6, css: "#24D6FF", topCss: "#54E2FF", midCss: "#00CCFF", botCss: "#007EA8", edgeCss: "#004E6B", rgb: "36, 214, 255" },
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
