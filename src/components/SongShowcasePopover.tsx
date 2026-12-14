import React, { useEffect, useRef, useState } from "react";
import type { MelodicInstrumentId } from "../audio/instruments/types.ts";
import { midiToFreq } from "../audio/scales.ts";
import { synthEngine } from "../audio/synthEngine.ts";
import {
  MARBLE_SONGS,
  type MarbleSongCategory,
  type MarbleSongDef,
} from "../data/marbleSongs.ts";
import {
  DEFAULT_BAR_SPACING_SCALE,
  DEFAULT_FALL_SPEED_SCALE,
  getSongMotionSettings,
  MAX_BAR_SPACING_SCALE,
  MAX_FALL_SPEED_SCALE,
  MIN_BAR_SPACING_SCALE,
  MIN_FALL_SPEED_SCALE,
  resetSongMotionSettings,
  setSongMotionSettings,
  subscribeSongMotion,
  type SongMotionSettings,
} from "../engine/physicsTuning.ts";
import type { WorldState } from "../engine/types.ts";
import type { Locale } from "../i18n.ts";
import { sculptMarbleSong } from "../music/MarbleSongSculptor.ts";
import {
  draftToMarbleSongDef,
  type CustomSongDraft,
} from "../music/customSongsStore.ts";

interface SongShowcasePopoverProps {
  locale: Locale;
  activeSongId: string | null;
  activeTimbre?: MelodicInstrumentId;
  customSongs: CustomSongDraft[];
  favoriteIds: string[];
  onToggleFavorite: (songId: string) => void;
  autoNext: boolean;
  onToggleAutoNext: () => void;
  align?: "center" | "right";
  onLoadSongWorld: (
    world: WorldState,
    songId: string,
    timbre?: MelodicInstrumentId
  ) => void;
  onOpenStudio: (draft?: CustomSongDraft | null) => void;
  onDeleteCustomSong: (id: string) => void;
  onClose: () => void;
}

type LeadVoiceChoice = "auto" | MelodicInstrumentId;
type SongCategoryFilter = "all" | "favorites" | MarbleSongCategory;

const TIMBRE_OPTIONS: {
  id: LeadVoiceChoice;
  labelEn: string;
  labelVi: string;
}[] = [
  { id: "auto", labelEn: "Auto (Mix)", labelVi: "Theo bài" },
  { id: "piano", labelEn: "Piano", labelVi: "Piano" },
  { id: "feltPiano", labelEn: "Felt Piano", labelVi: "Piano Dạ" },
  { id: "harp", labelEn: "Harp", labelVi: "Đàn Hạc" },
  { id: "kalimba", labelEn: "Kalimba", labelVi: "Kalimba" },
  { id: "guitar", labelEn: "Guitar", labelVi: "Guitar" },
  { id: "celesta", labelEn: "Celesta", labelVi: "Chuông Pha Lê" },
  { id: "electricPiano", labelEn: "E-Piano", labelVi: "E-Piano" },
  { id: "vibraphone", labelEn: "Vibraphone", labelVi: "Vibraphone" },
  { id: "strings", labelEn: "Strings", labelVi: "Đàn Dây" },
  { id: "koto", labelEn: "Koto", labelVi: "Koto" },
  { id: "marimba", labelEn: "Maple", labelVi: "Gỗ Maple" },
  { id: "ceramic", labelEn: "Ceramic", labelVi: "Men Gốm" },
  { id: "brass", labelEn: "Brass Bell", labelVi: "Chuông Đồng" },
  { id: "musicBox", labelEn: "Music Box", labelVi: "Hộp Nhạc" },
  { id: "synthLead", labelEn: "Synth Lead", labelVi: "Synth Lead" },
];

const CATEGORY_TABS: {
  id: SongCategoryFilter;
  labelEn: string;
  labelVi: string;
}[] = [
  { id: "all", labelEn: "All", labelVi: "Tất cả" },
  { id: "favorites", labelEn: "Favorites", labelVi: "Yêu thích" },
  { id: "piano", labelEn: "Piano Hits", labelVi: "Piano Nổi Tiếng" },
  { id: "western", labelEn: "Western", labelVi: "Âu Mỹ" },
  { id: "classical", labelEn: "Classical", labelVi: "Cổ Điển" },
];

export const SongShowcasePopover: React.FC<SongShowcasePopoverProps> = ({
  locale,
  activeSongId,
  activeTimbre,
  customSongs,
  favoriteIds,
  onToggleFavorite,
  autoNext,
  onToggleAutoNext,
  align = "center",
  onLoadSongWorld,
  onOpenStudio,
  onDeleteCustomSong,
  onClose,
}) => {
  const [timbre, setTimbre] = useState<LeadVoiceChoice>(
    () => activeTimbre ?? "auto"
  );
  const [categoryFilter, setCategoryFilter] = useState<SongCategoryFilter>("all");
  const [motion, setMotion] = useState<SongMotionSettings>(() =>
    getSongMotionSettings()
  );
  const [, setVoiceStatusTick] = useState(0);
  const auditionSerialRef = useRef(0);

  useEffect(() => {
    setTimbre(activeTimbre ?? "auto");
  }, [activeTimbre]);

  useEffect(() => {
    return subscribeSongMotion((next) => setMotion(next));
  }, []);

  useEffect(() => {
    return synthEngine.subscribeVoiceStatus(() => {
      setVoiceStatusTick((v) => v + 1);
    });
  }, []);

  const playVoiceAudition = (voice: MelodicInstrumentId) => {
    const t0 = synthEngine.manager.getCurrentTime();
    const auditionMidis =
      voice === "strings"
        ? [60, 67, 72]
        : voice === "musicBox" || voice === "celesta"
          ? [72, 76, 79]
          : [60, 67, 76];
    const spacing = voice === "strings" ? 0.025 : 0.085;
    auditionMidis.forEach((midi, idx) => {
      synthEngine.manager.playNote(voice, {
        freq: midiToFreq(midi),
        velocity: 0.62 + idx * 0.08,
        when: t0 + idx * spacing,
        duration: 1.55,
        pan: (idx - 1) * 0.22,
      });
    });
  };

  const handleSelectSong = (song: MarbleSongDef, choice: LeadVoiceChoice) => {
    synthEngine.unlock();
    synthEngine.playUiTick();
    const overrideVoice = choice === "auto" ? undefined : choice;
    if (overrideVoice) {
      void synthEngine.preloadVoice(overrideVoice);
    }
    const world = sculptMarbleSong(song, overrideVoice);
    onLoadSongWorld(world, song.id, overrideVoice);
    onClose();
  };

  const handleSelectCustom = (draft: CustomSongDraft, nextTimbre?: MelodicInstrumentId) => {
    synthEngine.unlock();
    synthEngine.playUiTick();
    const chosenTimbre = nextTimbre ?? draft.leadVoice;
    void synthEngine.preloadVoice(chosenTimbre);
    const song = draftToMarbleSongDef(draft);
    const world = sculptMarbleSong(song, chosenTimbre);
    onLoadSongWorld(world, draft.id, chosenTimbre);
    onClose();
  };

  const handleSelectTimbre = (nextChoice: LeadVoiceChoice) => {
    synthEngine.unlock();
    const serial = ++auditionSerialRef.current;
    if (nextChoice === "auto") {
      synthEngine.playUiTick();
    } else {
      const status = synthEngine.getVoiceStatus(nextChoice);
      if (status === "ready" || status === "dsp" || status === "error") {
        playVoiceAudition(nextChoice);
      } else {
        // Fetch studio sample bank and audition the real studio timbre as soon as ready
        void synthEngine.preloadVoice(nextChoice).then(() => {
          if (auditionSerialRef.current === serial) {
            playVoiceAudition(nextChoice);
          }
        });
      }
    }
    setTimbre(nextChoice);
    const overrideVoice = nextChoice === "auto" ? undefined : nextChoice;
    if (activeSongId) {
      const builtIn = MARBLE_SONGS.find((s) => s.id === activeSongId);
      if (builtIn) {
        onLoadSongWorld(
          sculptMarbleSong(builtIn, overrideVoice),
          builtIn.id,
          overrideVoice
        );
        return;
      }
      const custom = customSongs.find((c) => c.id === activeSongId);
      if (custom) {
        const chosen = overrideVoice ?? custom.leadVoice;
        onLoadSongWorld(
          sculptMarbleSong(draftToMarbleSongDef(custom), chosen),
          custom.id,
          chosen
        );
      }
    }
  };

  const favoriteSet = new Set(favoriteIds);
  const filteredCustomSongs =
    categoryFilter === "favorites"
      ? customSongs.filter((cs) => favoriteSet.has(cs.id))
      : customSongs;
  const filteredSongs =
    categoryFilter === "all"
      ? MARBLE_SONGS
      : categoryFilter === "favorites"
        ? MARBLE_SONGS.filter((s) => favoriteSet.has(s.id))
        : MARBLE_SONGS.filter((s) => s.category === categoryFilter);

  return (
    <div
      style={{
        position: "fixed",
        top: "calc(var(--topbar-height, 56px) + 8px)",
        ...(align === "center"
          ? { left: "50%", transform: "translateX(-50%)" }
          : { right: 12 }),
        width: "min(392px, calc(100vw - 16px))",
        maxHeight: "calc(100dvh - var(--topbar-height, 56px) - 24px)",
        overflowY: "auto",
        backgroundColor: "#191E30",
        border: "1px solid var(--border-strong)",
        borderRadius: 16,
        boxShadow: "0 16px 40px rgba(10, 12, 22, 0.58)",
        padding: 14,
        zIndex: 45,
        display: "flex",
        flexDirection: "column",
        gap: 11,
        pointerEvents: "auto",
      }}
    >
      {/* Header */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", gap: 1 }}>
          <span style={{ fontSize: 13.5, fontWeight: 700, color: "var(--ink)" }}>
            {locale === "vi" ? "Máy Nhạc Bi Lăn" : "Marble Song Machines"}
          </span>
          <span style={{ fontSize: 11, color: "var(--slate)" }}>
            {locale === "vi"
              ? "100% giai điệu phát từ va chạm vật lý thật"
              : "Every note triggers directly on real physics impact"}
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          style={{
            border: "none",
            background: "transparent",
            color: "var(--slate)",
            cursor: "pointer",
            fontSize: 15,
            lineHeight: 1,
            padding: "2px 4px",
          }}
          aria-label="Close"
        >
          ✕
        </button>
      </div>

      {/* Primary Studio / MP3 CTA */}
      <button
        type="button"
        onClick={() => {
          onClose();
          onOpenStudio(null);
        }}
        className="hw-btn is-accent"
        style={{
          width: "100%",
          padding: "8px 12px",
          fontSize: 12.5,
          fontWeight: 700,
          textAlign: "center",
        }}
      >
        {locale === "vi"
          ? "+ Tự soạn bài / Nhập nhạc MP3"
          : "+ Create Song / Import MP3"}
      </button>

      {/* Melody Voice Selector */}
      <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
        <span
          style={{
            fontSize: 10.5,
            fontWeight: 600,
            color: "var(--slate)",
            textTransform: "uppercase",
            letterSpacing: "0.04em",
          }}
        >
          {locale === "vi" ? "Âm sắc giai điệu chính" : "Lead Voice"}
        </span>
        <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
          {TIMBRE_OPTIONS.map((opt) => {
            const active = timbre === opt.id;
            const isLoading =
              opt.id !== "auto" && synthEngine.getVoiceStatus(opt.id) === "loading";
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => handleSelectTimbre(opt.id)}
                className={`hw-btn ${active ? "is-selected" : ""}`}
                style={{
                  padding: "4px 9px",
                  fontSize: 11.5,
                  fontWeight: 600,
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 5,
                }}
              >
                {isLoading && (
                  <span
                    aria-hidden="true"
                    style={{
                      width: 6,
                      height: 6,
                      borderRadius: "50%",
                      backgroundColor: "#E5B96F",
                      boxShadow: "0 0 6px rgba(229,185,111,0.85)",
                    }}
                  />
                )}
                {locale === "vi" ? opt.labelVi : opt.labelEn}
              </button>
            );
          })}
        </div>
      </div>

      {/* Marble Fall Speed & Bar Spacing Tuning */}
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          gap: 7,
          padding: "9px 10px",
          borderRadius: 11,
          border: "1px solid var(--border)",
          backgroundColor: "#21263B",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <span
            style={{
              fontSize: 10.5,
              fontWeight: 600,
              color: "var(--slate)",
              textTransform: "uppercase",
              letterSpacing: "0.04em",
            }}
          >
            {locale === "vi" ? "Quỹ đạo & Khoảng cách" : "Fall & Bar Spacing"}
          </span>
          {(Math.abs(motion.fallSpeedScale - DEFAULT_FALL_SPEED_SCALE) > 0.01 ||
            Math.abs(motion.barSpacingScale - DEFAULT_BAR_SPACING_SCALE) > 0.01) && (
            <button
              type="button"
              onClick={() => {
                synthEngine.unlock();
                synthEngine.playUiTick();
                resetSongMotionSettings();
              }}
              className="hw-btn"
              style={{ padding: "2px 6px", fontSize: 10, fontWeight: 600 }}
            >
              {locale === "vi" ? "Mặc định" : "Reset"}
            </button>
          )}
        </div>

        <label style={{ display: "flex", flexDirection: "column", gap: 3 }}>
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11 }}>
            <span style={{ color: "var(--ink)", fontWeight: 600 }}>
              {locale === "vi" ? "Tốc độ rơi bóng" : "Ball Fall Speed"}
            </span>
            <span style={{ fontFamily: "var(--font-mono)", color: "#C5A77C", fontWeight: 600 }}>
              {Math.round(motion.fallSpeedScale * 100)}%
            </span>
          </div>
          <input
            type="range"
            min={MIN_FALL_SPEED_SCALE}
            max={MAX_FALL_SPEED_SCALE}
            step={0.05}
            value={motion.fallSpeedScale}
            onChange={(e) =>
              setSongMotionSettings({ fallSpeedScale: Number(e.target.value) })
            }
            style={{ width: "100%", accentColor: "#C5A77C", cursor: "pointer" }}
          />
          <span style={{ fontSize: 10, color: "var(--slate)" }}>
            {locale === "vi"
              ? "Tốc độ nhạc (BPM) luôn giữ nguyên"
              : "Music tempo (BPM) stays unchanged"}
          </span>
        </label>

        <label style={{ display: "flex", flexDirection: "column", gap: 3 }}>
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11 }}>
            <span style={{ color: "var(--ink)", fontWeight: 600 }}>
              {locale === "vi" ? "Khoảng cách thanh nhạc" : "Bar Spacing"}
            </span>
            <span style={{ fontFamily: "var(--font-mono)", color: "#C5A77C", fontWeight: 600 }}>
              {Math.round(motion.barSpacingScale * 100)}%
            </span>
          </div>
          <input
            type="range"
            min={MIN_BAR_SPACING_SCALE}
            max={MAX_BAR_SPACING_SCALE}
            step={0.05}
            value={motion.barSpacingScale}
            onChange={(e) =>
              setSongMotionSettings({ barSpacingScale: Number(e.target.value) })
            }
            style={{ width: "100%", accentColor: "#C5A77C", cursor: "pointer" }}
          />
        </label>
      </div>

      {/* My Songs section */}
      <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
        <span
          style={{
            fontSize: 10.5,
            fontWeight: 600,
            color: "var(--slate)",
            letterSpacing: "0.02em",
          }}
        >
          {locale === "vi" ? "Bài của tôi" : "My Songs"}
          {customSongs.length > 0 ? ` (${customSongs.length})` : ""}
        </span>
        {customSongs.length === 0 ? (
          <div
            style={{
              padding: "9px 11px",
              borderRadius: 10,
              border: "1px dashed var(--border-strong)",
              backgroundColor: "rgba(33, 38, 59, 0.55)",
              fontSize: 11.5,
              color: "var(--slate)",
              lineHeight: 1.45,
            }}
          >
            {locale === "vi"
              ? "Chưa có bài tự soạn nào. Bấm “+ Tự soạn bài / Nhập nhạc MP3” ở trên để sáng tác giai điệu riêng hoặc chuyển tệp MP3 thành cỗ máy bi lăn."
              : "No custom songs yet. Click “+ Create Song / Import MP3” above to compose your own melody or turn an MP3 into a marble machine."}
          </div>
        ) : (
          filteredCustomSongs.map((cs) => {
            const isSelected = activeSongId === cs.id;
            const isFav = favoriteSet.has(cs.id);
            const total = cs.melodyNotes.length + cs.bassNotes.length + cs.drumNotes.length;
            return (
              <div
                key={cs.id}
                style={{
                  padding: "8px 10px",
                  borderRadius: 11,
                  border: `1px solid ${
                    isSelected ? "rgba(197, 167, 124, 0.72)" : "var(--border)"
                  }`,
                  backgroundColor: isSelected ? "rgba(197, 167, 124, 0.12)" : "#21263B",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 6,
                }}
              >
                <button
                  type="button"
                  onClick={() => handleSelectCustom(cs)}
                  style={{
                    flex: 1,
                    border: "none",
                    background: "transparent",
                    textAlign: "left",
                    padding: 0,
                    cursor: "pointer",
                    display: "flex",
                    flexDirection: "column",
                    gap: 2,
                  }}
                >
                  <span style={{ fontSize: 12.5, fontWeight: 700, color: "var(--ink)" }}>
                    {cs.title}
                  </span>
                  <span
                    style={{
                      fontSize: 10.5,
                      fontFamily: "var(--font-mono)",
                      color: isSelected ? "#C5A77C" : "var(--slate)",
                    }}
                  >
                    {cs.bpm} BPM · {total} {locale === "vi" ? "nốt" : "notes"}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => onToggleFavorite(cs.id)}
                  className="hw-btn"
                  aria-label={isFav ? "Remove favorite" : "Add favorite"}
                  style={{
                    padding: "3px 6px",
                    fontSize: 12,
                    color: isFav ? "#E88B8B" : "var(--slate)",
                    borderColor: isFav ? "rgba(232, 139, 139, 0.5)" : undefined,
                  }}
                >
                  {isFav ? "♥" : "♡"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenStudio(cs);
                  }}
                  className="hw-btn"
                  style={{ padding: "3px 7px", fontSize: 11 }}
                >
                  {locale === "vi" ? "Sửa" : "Edit"}
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteCustomSong(cs.id)}
                  className="hw-btn"
                  style={{ padding: "3px 7px", fontSize: 11, color: "#C5A77C" }}
                  aria-label="Delete"
                >
                  ✕
                </button>
              </div>
            );
          })
        )}
      </div>

      {/* Featured Songs */}
      <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 6,
          }}
        >
          <span
            style={{
              fontSize: 11,
              fontWeight: 600,
              color: "var(--slate)",
            }}
          >
            {locale === "vi" ? "Thư viện bài hát" : "Song Collection"} ({filteredSongs.length})
          </span>
          <button
            type="button"
            onClick={() => {
              synthEngine.unlock();
              synthEngine.playUiTick();
              onToggleAutoNext();
            }}
            className={`hw-btn ${autoNext ? "is-selected" : ""}`}
            style={{
              padding: "3px 9px",
              fontSize: 11,
              fontWeight: 600,
              color: autoNext ? "#E8CFA4" : "var(--slate)",
            }}
            title={
              locale === "vi"
                ? "Tự động chuyển sang bài kế tiếp khi hết vòng nhạc"
                : "Automatically play the next track when a song finishes"
            }
          >
            {locale === "vi" ? "Tự chuyển bài" : "Auto-Next"}: {autoNext ? (locale === "vi" ? "Bật" : "On") : (locale === "vi" ? "Tắt" : "Off")}
          </button>
        </div>

        <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
          {CATEGORY_TABS.map((cat) => {
            const active = categoryFilter === cat.id;
            const count =
              cat.id === "all"
                ? MARBLE_SONGS.length
                : cat.id === "favorites"
                  ? MARBLE_SONGS.filter((s) => favoriteSet.has(s.id)).length +
                    customSongs.filter((cs) => favoriteSet.has(cs.id)).length
                  : MARBLE_SONGS.filter((s) => s.category === cat.id).length;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  synthEngine.unlock();
                  synthEngine.playUiTick();
                  setCategoryFilter(cat.id);
                }}
                className={`hw-btn ${active ? "is-selected" : ""}`}
                style={{
                  padding: "3px 8px",
                  fontSize: 11,
                  fontWeight: 600,
                }}
              >
                {locale === "vi" ? cat.labelVi : cat.labelEn} ({count})
              </button>
            );
          })}
        </div>

        {filteredSongs.length === 0 && categoryFilter === "favorites" ? (
          <div
            style={{
              padding: "12px 10px",
              borderRadius: 10,
              border: "1px dashed var(--border-strong)",
              backgroundColor: "rgba(33, 38, 59, 0.55)",
              fontSize: 11.5,
              color: "var(--slate)",
              textAlign: "center",
              lineHeight: 1.45,
            }}
          >
            {locale === "vi"
              ? "Chưa có bài yêu thích nào. Nhấn ♡ ở bài bạn thích để tạo danh sách phát riêng."
              : "No favorite songs yet. Tap ♡ on any track to build your personal playlist."}
          </div>
        ) : (
          filteredSongs.map((song) => {
            const isSelected = activeSongId === song.id;
            const isFav = favoriteSet.has(song.id);
            const totalNotes = song.chains.reduce((acc, c) => acc + c.notes.length, 0);
            return (
              <div
                key={song.id}
                style={{
                  padding: "9px 11px",
                  borderRadius: 11,
                  border: `1px solid ${
                    isSelected ? "rgba(197, 167, 124, 0.72)" : "var(--border)"
                  }`,
                  backgroundColor: isSelected ? "rgba(197, 167, 124, 0.12)" : "#21263B",
                  display: "flex",
                  alignItems: "flex-start",
                  gap: 8,
                }}
              >
                <button
                  type="button"
                  onClick={() => handleSelectSong(song, timbre)}
                  style={{
                    flex: 1,
                    minWidth: 0,
                    border: "none",
                    background: "transparent",
                    textAlign: "left",
                    padding: 0,
                    cursor: "pointer",
                    display: "flex",
                    flexDirection: "column",
                    gap: 3,
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: 8,
                    }}
                  >
                    <span
                      style={{
                        fontSize: 13,
                        fontWeight: 700,
                        color: "var(--ink)",
                      }}
                    >
                      {locale === "vi" ? song.titleVi : song.titleEn}
                    </span>
                    <span
                      style={{
                        fontSize: 10.5,
                        fontFamily: "var(--font-mono)",
                        fontWeight: 600,
                        color: isSelected ? "#C5A77C" : "var(--slate)",
                        flexShrink: 0,
                      }}
                    >
                      {song.bpm} BPM · {totalNotes} {locale === "vi" ? "thanh" : "bars"}
                    </span>
                  </div>
                  <span
                    style={{
                      fontSize: 10.5,
                      color: "#C5A77C",
                      fontWeight: 600,
                      opacity: 0.9,
                    }}
                  >
                    {song.composer}
                  </span>
                  <span
                    style={{
                      fontSize: 11,
                      color: "var(--slate)",
                      lineHeight: 1.35,
                    }}
                  >
                    {locale === "vi" ? song.subtitleVi : song.subtitleEn}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => onToggleFavorite(song.id)}
                  aria-label={isFav ? "Remove favorite" : "Add favorite"}
                  style={{
                    border: "none",
                    background: "transparent",
                    color: isFav ? "#E88B8B" : "var(--slate)",
                    fontSize: 15,
                    lineHeight: 1,
                    padding: "2px 4px",
                    cursor: "pointer",
                    flexShrink: 0,
                  }}
                >
                  {isFav ? "♥" : "♡"}
                </button>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
