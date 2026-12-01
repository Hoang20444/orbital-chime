export type Locale = "en" | "vi";

export type Strings = {
  appName: string;
  puzzleMode: string;
  sandboxMode: string;
  trackLabel: string;
  presetLabel: string;
  play: string;
  pause: string;
  hint: string;
  hideHint: string;
  shareLink: string;
  copied: string;
  undo: string;
  redo: string;
  clear: string;
  reset: string;
  mute: string;
  unmute: string;
  deleteSelected: string;
  nextTrack: string;
  keepListening: string;
  trackComplete: string;
  dragTip: string;
  groups: {
    instruments: string;
    physics: string;
    studio: string;
  };
  tools: {
    marimba: string;
    brass: string;
    ceramic: string;
    bass: string;
    bumper: string;
    splitter: string;
    emitter: string;
    rail: string;
  };
  tooltips: {
    play: string;
    marimba: string;
    brass: string;
    ceramic: string;
    bass: string;
    bumper: string;
    splitter: string;
    emitter: string;
    rail: string;
    undo: string;
    redo: string;
    hint: string;
    share: string;
    reset: string;
    clear: string;
    remove: string;
  };
  scales: {
    c_pentatonic: string;
    f_lydian: string;
    d_hirajoshi: string;
    a_minor9: string;
    g_dorian: string;
  };
  themesBtn: string;
  galleryTitle: string;
  gallerySubtitle: string;
  galleryPreviewBadge: string;
  galleryActiveBadge: string;
  galleryApply: string;
  galleryApplied: string;
  galleryClose: string;
  galleryLiveHint: string;
  galleryRestoreHint: string;
  galleryQualityLabel: string;
  galleryQualityHigh: string;
  galleryQualityLite: string;
  galleryBackdropLabel: string;
  galleryBackdropFocus: string;
  galleryBackdropScenic: string;
  galleryInteractiveBadge: string;
  galleryMechanicEnv: string;
  galleryMechanicMusic: string;
  galleryMechanicPhysics: string;
  galleryCategories: {
    all: string;
    signature: string;
    nature: string;
    fantasy: string;
    retro: string;
    architecture: string;
    abstract: string;
    celestial: string;
  };
  styleBtn: string;
  styleStudioTitle: string;
  styleStudioSubtitle: string;
  styleApply: string;
  styleApplied: string;
  styleReset: string;
  styleRestoreHint: string;
  styleTabs: {
    collections: string;
    barShapes: string;
    bars: string;
    balls: string;
    trails: string;
    impacts: string;
    hardware: string;
  };
};

export const I18N: Record<Locale, Strings> = {
  en: {
    appName: "Orbital Chime",
    puzzleMode: "Puzzle Album",
    sandboxMode: "Sandbox",
    trackLabel: "Track",
    presetLabel: "Preset",
    play: "Play",
    pause: "Pause",
    hint: "Hint",
    hideHint: "Hide",
    shareLink: "Share",
    copied: "Copied!",
    undo: "Undo",
    redo: "Redo",
    clear: "Clear",
    reset: "Reset",
    mute: "Muted",
    unmute: "Sound",
    deleteSelected: "Remove",
    nextTrack: "Next track",
    keepListening: "Keep listening",
    trackComplete: "Harmony complete",
    dragTip:
      "Drag on canvas to draw a bar · Drag ends to tune & aim · Right-click removes",
    groups: {
      instruments: "Instruments",
      physics: "Physics",
      studio: "Studio",
    },
    tools: {
      marimba: "Maple",
      brass: "Brass Bell",
      ceramic: "Ceramic",
      bass: "Bass",
      bumper: "Bumper",
      splitter: "Prism",
      emitter: "Emitter",
      rail: "Dual Rail",
    },
    tooltips: {
      play: "Start or pause simulation [Space]",
      marimba: "Maple wood bar · Warm tone [1]",
      brass: "Brass bell bar · Resonant bronze chime [2]",
      ceramic: "Celadon bell · Clear chime [3]",
      bass: "Slate metal slab · Deep bass [4]",
      bumper: "Elastic bumper · Lifts marbles upward",
      splitter: "Prism splitter · Divides 1 marble into 2",
      emitter: "Beat emitter · Drops marbles on rhythm",
      rail: "Curved Dual-Support Rail · Front/back parallel rods supporting marbles rolling on top",
      undo: "Undo last change [Ctrl+Z]",
      redo: "Redo undone change [Ctrl+Y]",
      hint: "Show dashed placement guide [H]",
      share: "Copy shareable studio link",
      reset: "Reset track pieces [R]",
      clear: "Clear studio workspace [R]",
      remove: "Remove selected piece [Del]",
    },
    scales: {
      c_pentatonic: "C Penta",
      f_lydian: "F Lydian",
      d_hirajoshi: "D Hirajoshi",
      a_minor9: "A Min 9",
      g_dorian: "G Dorian",
    },
    themesBtn: "Worlds",
    galleryTitle: "World Exhibition",
    gallerySubtitle:
      "Explore 22 musical universes — including 6 signature interactive worlds with unique physics & sound.",
    galleryPreviewBadge: "Preview",
    galleryActiveBadge: "Applied",
    galleryApply: "Apply World",
    galleryApplied: "Applied",
    galleryClose: "Close",
    galleryLiveHint: "Live preview active on canvas",
    galleryRestoreHint: "Close without applying to restore your saved world",
    galleryQualityLabel: "Quality",
    galleryQualityHigh: "High",
    galleryQualityLite: "Lite (Weak PC)",
    galleryBackdropLabel: "Stage",
    galleryBackdropFocus: "Focus",
    galleryBackdropScenic: "Scenic",
    galleryInteractiveBadge: "Interactive",
    galleryMechanicEnv: "Environment",
    galleryMechanicMusic: "Musical Voice",
    galleryMechanicPhysics: "Physics FX",
    galleryCategories: {
      all: "All (22)",
      signature: "Signature (6)",
      nature: "Nature",
      fantasy: "Fantasy",
      retro: "Retro",
      architecture: "Architecture",
      abstract: "Abstract",
      celestial: "Celestial",
    },
    styleBtn: "Style",
    styleStudioTitle: "Craft & Instrument Studio",
    styleStudioSubtitle:
      "Customize smooth physical craft for bars, bouncing balls, motion trails, collision ripples & stage hardware.",
    styleApply: "Apply Style",
    styleApplied: "Applied",
    styleReset: "Default",
    styleRestoreHint: "Close without applying to restore your saved style",
    styleTabs: {
      collections: "Collections",
      barShapes: "Bar Shapes",
      bars: "Materials",
      balls: "Balls",
      trails: "Trails",
      impacts: "Impacts",
      hardware: "Hardware",
    },
  },
  vi: {
    appName: "Orbital Chime",
    puzzleMode: "Album 12 Màn",
    sandboxMode: "Tự do",
    trackLabel: "Màn",
    presetLabel: "Mẫu",
    play: "Chạy",
    pause: "Dừng",
    hint: "Gợi ý",
    hideHint: "Ẩn",
    shareLink: "Chia sẻ",
    copied: "Đã chép!",
    undo: "Hoàn tác",
    redo: "Làm lại",
    clear: "Xóa hết",
    reset: "Đặt lại",
    mute: "Tắt tiếng",
    unmute: "Âm thanh",
    deleteSelected: "Xóa",
    nextTrack: "Màn tiếp",
    keepListening: "Nghe tiếp",
    trackComplete: "Cộng hưởng hoàn hảo",
    dragTip:
      "Kéo trên giấy để vẽ thanh nhạc · Kéo hai đầu để chỉnh nốt & góc · Chuột phải để xóa",
    groups: {
      instruments: "Nhạc cụ",
      physics: "Vật lý",
      studio: "Điều khiển",
    },
    tools: {
      marimba: "Gỗ",
      brass: "Chuông Đồng",
      ceramic: "Gốm",
      bass: "Trầm",
      bumper: "Đệm nảy",
      splitter: "Chia tia",
      emitter: "Nguồn bi",
      rail: "Ray đỡ kép",
    },
    tooltips: {
      play: "Chạy hoặc dừng mô phỏng [Space]",
      marimba: "Thanh gỗ phong · Âm mộc ấm áp [1]",
      brass: "Thanh chuông đồng · Âm chuông vang, nảy xa [2]",
      ceramic: "Thanh gốm men · Âm chuông trong trẻo [3]",
      bass: "Thanh kim loại trầm · Giữ nhịp nền [4]",
      bumper: "Đệm đàn hồi · Bật bi vọt lên cao",
      splitter: "Lăng kính · Tách 1 bi thành 2 nhánh",
      emitter: "Nguồn thả bi theo nhịp BPM",
      rail: "Ray đỡ kép 3D · Hai thanh song song nâng đỡ bi lăn bên trên",
      undo: "Hoàn tác bước vừa làm [Ctrl+Z]",
      redo: "Khôi phục bước vừa hoàn tác [Ctrl+Y]",
      hint: "Hiện khung gợi ý đặt thanh [H]",
      share: "Chép liên kết chia sẻ cỗ máy",
      reset: "Đặt lại màn chơi [R]",
      clear: "Dọn trống bàn chơi [R]",
      remove: "Xóa vật thể đang chọn [Del]",
    },
    scales: {
      c_pentatonic: "Đô Ngũ cung",
      f_lydian: "Fa Lydian",
      d_hirajoshi: "Rê Hirajoshi",
      a_minor9: "La Thứ 9",
      g_dorian: "Sol Dorian",
    },
    themesBtn: "Thế giới",
    galleryTitle: "Triển lãm 22 Thế giới",
    gallerySubtitle:
      "Khám phá 22 thế giới âm nhạc — gồm 6 thế giới tương tác độc bản với vật lý & âm sắc riêng.",
    galleryPreviewBadge: "Xem trước",
    galleryActiveBadge: "Đang dùng",
    galleryApply: "Áp dụng thế giới",
    galleryApplied: "Đã áp dụng",
    galleryClose: "Đóng",
    galleryLiveHint: "Đang xem trước trực tiếp trên màn chơi",
    galleryRestoreHint: "Đóng mà không áp dụng để giữ nguyên thế giới đã lưu",
    galleryQualityLabel: "Đồ họa",
    galleryQualityHigh: "Cao",
    galleryQualityLite: "Nhẹ (Máy yếu)",
    galleryBackdropLabel: "Nền",
    galleryBackdropFocus: "Tập trung",
    galleryBackdropScenic: "Phong cảnh",
    galleryInteractiveBadge: "Tương tác",
    galleryMechanicEnv: "Môi trường",
    galleryMechanicMusic: "Âm sắc riêng",
    galleryMechanicPhysics: "Vật lý FX",
    galleryCategories: {
      all: "Tất cả (22)",
      signature: "Độc bản (6)",
      nature: "Thiên nhiên",
      fantasy: "Kỳ ảo",
      retro: "Hoài cổ",
      architecture: "Kiến trúc",
      abstract: "Trừu tượng",
      celestial: "Thiên văn",
    },
    styleBtn: "Kiểu dáng",
    styleStudioTitle: "Xưởng Kiểu Dáng Nhạc Cụ",
    styleStudioSubtitle:
      "Tùy biến chất liệu mượt mà cho thanh nhạc, bóng nảy, vệt chuyển động, hiệu ứng va chạm & phụ kiện sân khấu.",
    styleApply: "Áp dụng kiểu dáng",
    styleApplied: "Đã áp dụng",
    styleReset: "Mặc định",
    styleRestoreHint: "Đóng mà không áp dụng để giữ nguyên kiểu dáng đã lưu",
    styleTabs: {
      collections: "Bộ sưu tập",
      barShapes: "Hình dáng",
      bars: "Chất liệu",
      balls: "Bóng",
      trails: "Vệt bay",
      impacts: "Va chạm",
      hardware: "Phụ kiện",
    },
  },
};
