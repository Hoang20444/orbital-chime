import React, { useEffect, useRef, useState } from "react";
import type { MelodicInstrumentId } from "../audio/instruments/types.ts";
import { midiToFreq } from "../audio/scales.ts";
import { synthEngine } from "../audio/synthEngine.ts";
import {
  MARBLE_SONGS,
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
import { sculptMarbleSongAsync } from "../music/sculptAsync.ts";
import {
  draftToMarbleSongDef,
  exportCustomSongsJson,
  parseImportedSongsJson,
  type CustomSongDraft,
} from "../music/customSongsStore.ts";

export interface PersonalAuthSummary {
  uid: string;
  displayName: string;
  isCreator: boolean;
}

interface SongShowcasePopoverProps {
  locale: Locale;
  activeSongId: string | null;
  activeTimbre?: MelodicInstrumentId;
  customSongs: CustomSongDraft[];
  authUser: PersonalAuthSummary | null;
  cloudSyncBusy: boolean;
  authError: string | null;
  onSignInGoogle: () => void;
  onSignOutGoogle: () => void;
  onImportCustomSongs: (drafts: CustomSongDraft[]) => void;
  favoriteIds: string[];
  onToggleFavorite: (songId: string) => void;
  autoNext: boolean;
  onToggleAutoNext: () => void;
  align?: "center" | "right";
  compactDuet?: boolean;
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
type SongCategoryFilter = "all" | "mine" | "favorites" | "classical";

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
  { id: "mine", labelEn: "My Created", labelVi: "Bản thân tạo" },
  { id: "classical", labelEn: "Copyright-Free", labelVi: "Không bản quyền" },
  { id: "favorites", labelEn: "Favorites", labelVi: "Yêu thích" },
];

export const SongShowcasePopover: React.FC<SongShowcasePopoverProps> = ({
  locale,
  activeSongId,
  activeTimbre,
  customSongs,
  authUser,
  cloudSyncBusy,
  authError,
  onSignInGoogle,
  onSignOutGoogle,
  onImportCustomSongs,
  favoriteIds,
  onToggleFavorite,
  autoNext,
  onToggleAutoNext,
  align = "center",
  compactDuet = false,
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
  const [backupNotice, setBackupNotice] = useState<string | null>(null);
  const [, setVoiceStatusTick] = useState(0);
  const auditionSerialRef = useRef(0);
  const importFileInputRef = useRef<HTMLInputElement | null>(null);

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
    const { immediate, promise } = sculptMarbleSongAsync(song, {
      timbreOverride: overrideVoice,
      compactDuet,
    });
    if (immediate) {
      onLoadSongWorld(immediate, song.id, overrideVoice);
      onClose();
      return;
    }
    onClose();
    void promise.then((world) => {
      if (world) {
        onLoadSongWorld(world, song.id, overrideVoice);
      }
    });
  };

  const handleSelectCustom = (draft: CustomSongDraft, nextTimbre?: MelodicInstrumentId) => {
    synthEngine.unlock();
    synthEngine.playUiTick();
    const chosenTimbre = nextTimbre ?? draft.leadVoice;
    void synthEngine.preloadVoice(chosenTimbre);
    const song = draftToMarbleSongDef(draft);
    const { immediate, promise } = sculptMarbleSongAsync(song, {
      timbreOverride: chosenTimbre,
      compactDuet,
    });
    if (immediate) {
      onLoadSongWorld(immediate, draft.id, chosenTimbre);
      onClose();
      return;
    }
    onClose();
    void promise.then((world) => {
      if (world) {
        onLoadSongWorld(world, draft.id, chosenTimbre);
      }
    });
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
        const { immediate, promise } = sculptMarbleSongAsync(builtIn, {
          timbreOverride: overrideVoice,
          compactDuet,
        });
        if (immediate) {
          onLoadSongWorld(immediate, builtIn.id, overrideVoice);
          return;
        }
        void promise.then((world) => {
          if (world) {
            onLoadSongWorld(world, builtIn.id, overrideVoice);
          }
        });
        return;
      }
      const custom = customSongs.find((c) => c.id === activeSongId);
      if (custom) {
        const chosen = overrideVoice ?? custom.leadVoice;
        const { immediate, promise } = sculptMarbleSongAsync(
          draftToMarbleSongDef(custom),
          {
            timbreOverride: chosen,
            compactDuet,
          }
        );
        if (immediate) {
          onLoadSongWorld(immediate, custom.id, chosen);
          return;
        }
        void promise.then((world) => {
          if (world) {
            onLoadSongWorld(world, custom.id, chosen);
          }
        });
      }
    }
  };

  const handleExportPersonalSongs = () => {
    if (customSongs.length === 0) return;
    const blob = new Blob([exportCustomSongsJson(customSongs)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "orbital-chime-my-songs.json";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    setBackupNotice(
      locale === "vi"
        ? `Đã xuất ${customSongs.length} bài cá nhân (.json)`
        : `Exported ${customSongs.length} personal songs (.json)`
    );
  };

  const handleImportPersonalFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const text = await file.text();
      const imported = parseImportedSongsJson(text);
      if (imported.length === 0) {
        setBackupNotice(
          locale === "vi" ? "Tệp JSON không có bài nhạc hợp lệ." : "No valid songs found in JSON."
        );
        return;
      }
      onImportCustomSongs(imported);
      setBackupNotice(
        locale === "vi"
          ? `Đã nhập ${imported.length} bài vào mục cá nhân.`
          : `Imported ${imported.length} songs into My Created Songs.`
      );
    } catch {
      setBackupNotice(
        locale === "vi" ? "Không đọc được tệp JSON." : "Could not read JSON file."
      );
    }
  };

  const favoriteSet = new Set(favoriteIds);
  const showPersonalSection = categoryFilter !== "classical";
  const showPublicSection = categoryFilter !== "mine";
  const filteredCustomSongs =
    categoryFilter === "favorites"
      ? customSongs.filter((cs) => favoriteSet.has(cs.id))
      : customSongs;
  const filteredSongs =
    categoryFilter === "favorites"
      ? MARBLE_SONGS.filter((s) => favoriteSet.has(s.id))
      : MARBLE_SONGS;

  return (
    <div
      style={{
        position: "fixed",
        top: "calc(var(--topbar-height, 56px) + 8px)",
        ...(align === "center"
          ? { left: "50%", transform: "translateX(-50%)" }
          : { right: 12 }),
        width: "min(380px, calc(100vw - 16px))",
        maxHeight: "min(72dvh, calc(100dvh - var(--topbar-height, 56px) - 96px))",
        overflowY: "auto",
        backgroundColor: "#151518",
        border: "1px solid var(--border-strong)",
        borderRadius: 10,
        boxShadow: "0 16px 40px rgba(0, 0, 0, 0.62)",
        padding: 12,
        zIndex: 45,
        display: "flex",
        flexDirection: "column",
        gap: 10,
        pointerEvents: "auto",
      }}
    >
      {/* Header + Compact Studio Trigger */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 8,
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", gap: 1, minWidth: 0 }}>
          <span style={{ fontSize: 13.5, fontWeight: 700, color: "var(--ink)" }}>
            {locale === "vi" ? "Máy Nhạc Bi Lăn" : "Marble Song Machines"}
          </span>
          <span style={{ fontSize: 10.5, color: "var(--slate)" }}>
            {locale === "vi"
              ? "100% giai điệu phát từ va chạm vật lý thật"
              : "Every note triggers on real physics impact"}
          </span>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 6, flexShrink: 0 }}>
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenStudio(null);
            }}
            className="hw-btn"
            style={{
              padding: "4px 9px",
              fontSize: 11.5,
              fontWeight: 600,
              borderColor: "rgba(213, 190, 151, 0.36)",
              color: "#E5D2B0",
              whiteSpace: "nowrap",
            }}
          >
            {locale === "vi" ? "+ Soạn / MP3" : "+ Studio / MP3"}
          </button>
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
      </div>

      {/* Compact Studio Strip: 1-row Lead Voice Select + 1-row 2-column Fall/Spacing */}
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          gap: 7,
          padding: "8px 9px",
          borderRadius: 8,
          border: "1px solid var(--border)",
          backgroundColor: "#19191D",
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
              fontSize: 11,
              fontWeight: 600,
              color: "var(--slate)",
              whiteSpace: "nowrap",
              display: "inline-flex",
              alignItems: "center",
              gap: 5,
            }}
          >
            {locale === "vi" ? "Âm sắc chính" : "Lead Voice"}
            {timbre !== "auto" && synthEngine.getVoiceStatus(timbre) === "loading" && (
              <span
                aria-hidden="true"
                style={{
                  width: 6,
                  height: 6,
                  borderRadius: "50%",
                  backgroundColor: "#E5B96F",
                }}
              />
            )}
          </span>
          <select
            aria-label={locale === "vi" ? "Âm sắc giai điệu chính" : "Lead Voice"}
            value={timbre}
            onChange={(e) => handleSelectTimbre(e.target.value as LeadVoiceChoice)}
            style={{
              flex: 1,
              minWidth: 0,
              padding: "4px 8px",
              borderRadius: 6,
              backgroundColor: "#121215",
              border: "1px solid var(--border-strong)",
              color: "var(--ink)",
              fontSize: 12,
              fontWeight: 600,
              fontFamily: "inherit",
            }}
          >
            {TIMBRE_OPTIONS.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {locale === "vi" ? opt.labelVi : opt.labelEn}
              </option>
            ))}
          </select>
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr 1fr auto",
            gap: 8,
            alignItems: "end",
            borderTop: "1px solid rgba(255, 255, 255, 0.05)",
            paddingTop: 6,
          }}
        >
          <label style={{ display: "flex", flexDirection: "column", gap: 2, minWidth: 0 }}>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 10.5 }}>
              <span style={{ color: "var(--slate)", fontWeight: 500 }}>
                {locale === "vi" ? "Tốc độ rơi" : "Fall Speed"}
              </span>
              <span style={{ fontFamily: "var(--font-mono)", color: "#D5BE97", fontWeight: 600 }}>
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
              style={{ width: "100%", accentColor: "#D5BE97", cursor: "pointer", margin: 0 }}
            />
          </label>

          <label style={{ display: "flex", flexDirection: "column", gap: 2, minWidth: 0 }}>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 10.5 }}>
              <span style={{ color: "var(--slate)", fontWeight: 500 }}>
                {locale === "vi" ? "Khoảng cách" : "Spacing"}
              </span>
              <span style={{ fontFamily: "var(--font-mono)", color: "#D5BE97", fontWeight: 600 }}>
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
              style={{ width: "100%", accentColor: "#D5BE97", cursor: "pointer", margin: 0 }}
            />
          </label>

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
              title={locale === "vi" ? "Đặt lại mặc định" : "Reset motion"}
              style={{ padding: "2px 6px", fontSize: 10.5, fontWeight: 600 }}
            >
              ↺
            </button>
          )}
        </div>
      </div>

      {/* Category Filter Bar */}
      <div
        className="no-scrollbar"
        style={{
          display: "flex",
          gap: 2,
          padding: 2,
          borderRadius: 7,
          backgroundColor: "#101013",
          border: "1px solid var(--border)",
          overflowX: "auto",
        }}
      >
        {CATEGORY_TABS.map((cat) => {
          const active = categoryFilter === cat.id;
          const count =
            cat.id === "all"
              ? customSongs.length + MARBLE_SONGS.length
              : cat.id === "mine"
                ? customSongs.length
                : cat.id === "favorites"
                  ? MARBLE_SONGS.filter((s) => favoriteSet.has(s.id)).length +
                    customSongs.filter((cs) => favoriteSet.has(cs.id)).length
                  : MARBLE_SONGS.length;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => {
                synthEngine.unlock();
                synthEngine.playUiTick();
                setCategoryFilter(cat.id);
              }}
              style={{
                border: active ? "1px solid rgba(213, 190, 151, 0.42)" : "1px solid transparent",
                backgroundColor: active ? "#242320" : "transparent",
                color: active ? "#F7F3EB" : "var(--slate)",
                borderRadius: 5,
                padding: "4px 7px",
                fontSize: 11,
                fontWeight: 600,
                whiteSpace: "nowrap",
                cursor: "pointer",
              }}
            >
              {locale === "vi" ? cat.labelVi : cat.labelEn} ({count})
            </button>
          );
        })}
      </div>

      {/* Private Personal Songs section ("Bản nhạc bản thân tạo") */}
      {showPersonalSection && (
        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 6,
            }}
          >
            <div style={{ display: "flex", flexDirection: "column", gap: 1 }}>
              <span
                style={{
                  fontSize: 11,
                  fontWeight: 700,
                  color: "#E8CFA4",
                  letterSpacing: "0.01em",
                }}
              >
                {locale === "vi" ? "Bản nhạc bản thân tạo" : "My Created Songs"}
                {` (${filteredCustomSongs.length})`}
              </span>
              <span style={{ fontSize: 10, color: "var(--slate)" }}>
                {locale === "vi"
                  ? "Dữ liệu riêng tư của cá nhân bạn"
                  : "Private library — visible only to you"}
              </span>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
              <input
                ref={importFileInputRef}
                type="file"
                accept=".json,application/json"
                onChange={handleImportPersonalFile}
                style={{ display: "none" }}
              />
              <button
                type="button"
                onClick={() => importFileInputRef.current?.click()}
                className="hw-btn"
                title={locale === "vi" ? "Nhập tệp sao lưu JSON cá nhân" : "Import personal JSON backup"}
                style={{ padding: "3px 6px", fontSize: 10.5 }}
              >
                {locale === "vi" ? "Nhập" : "Import"}
              </button>
              {customSongs.length > 0 && (
                <button
                  type="button"
                  onClick={handleExportPersonalSongs}
                  className="hw-btn"
                  title={locale === "vi" ? "Xuất tệp sao lưu JSON cá nhân" : "Export personal JSON backup"}
                  style={{ padding: "3px 6px", fontSize: 10.5 }}
                >
                  {locale === "vi" ? "Xuất" : "Export"}
                </button>
              )}
            </div>
          </div>

          {/* Per-User Private Cloud Account Strip */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 8,
              padding: "6px 8px",
              borderRadius: 7,
              border: "1px solid var(--border)",
              backgroundColor: "#18181D",
              fontSize: 11,
            }}
          >
            {authUser ? (
              <>
                <div style={{ display: "flex", flexDirection: "column", gap: 1, minWidth: 0 }}>
                  <span
                    style={{
                      fontWeight: 600,
                      color: "var(--ink)",
                      whiteSpace: "nowrap",
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                    }}
                  >
                    {authUser.displayName || (locale === "vi" ? "Tài khoản cá nhân" : "Personal Account")}
                  </span>
                  <span style={{ fontSize: 10, color: "#9CC9A8" }}>
                    {cloudSyncBusy
                      ? locale === "vi"
                        ? "Đang đồng bộ đám mây..."
                        : "Syncing private library..."
                      : authUser.isCreator
                        ? locale === "vi"
                          ? "Kho cá nhân người tạo · Đã đồng bộ"
                          : "Creator Private Vault · Synced"
                        : locale === "vi"
                          ? "Riêng tư · Đã đồng bộ đám mây"
                          : "Private · Cloud Synced"}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={onSignOutGoogle}
                  className="hw-btn"
                  style={{ padding: "3px 8px", fontSize: 10.5, whiteSpace: "nowrap" }}
                >
                  {locale === "vi" ? "Đăng xuất" : "Sign out"}
                </button>
              </>
            ) : (
              <>
                <span style={{ color: "var(--slate)", fontSize: 10.5, lineHeight: 1.35 }}>
                  {locale === "vi"
                    ? "Đang lưu riêng trên máy này. Đăng nhập để đồng bộ kho nhạc cá nhân."
                    : "Saved locally on this device. Sign in to sync your personal songs."}
                </span>
                <button
                  type="button"
                  onClick={onSignInGoogle}
                  disabled={cloudSyncBusy}
                  className="hw-btn"
                  style={{
                    padding: "4px 8px",
                    fontSize: 11,
                    fontWeight: 600,
                    borderColor: "rgba(213, 190, 151, 0.4)",
                    color: "#E8CFA4",
                    whiteSpace: "nowrap",
                    flexShrink: 0,
                  }}
                >
                  {locale === "vi" ? "Đăng nhập" : "Sign in"}
                </button>
              </>
            )}
          </div>

          {(authError || backupNotice) && (
            <div
              style={{
                padding: "5px 8px",
                borderRadius: 6,
                backgroundColor: authError
                  ? "rgba(220, 96, 96, 0.14)"
                  : "rgba(213, 190, 151, 0.12)",
                color: authError ? "#F0A8A8" : "#E5D2B0",
                fontSize: 10.5,
                lineHeight: 1.35,
              }}
            >
              {authError ?? backupNotice}
            </div>
          )}

          {filteredCustomSongs.length === 0 ? (
            <div
              style={{
                padding: "8px 10px",
                borderRadius: 7,
                border: "1px dashed var(--border-strong)",
                backgroundColor: "#18181C",
                fontSize: 11.5,
                color: "var(--slate)",
                lineHeight: 1.45,
              }}
            >
              {categoryFilter === "favorites"
                ? locale === "vi"
                  ? "Chưa có bản nhạc tự tạo nào được thả tim."
                  : "No favorited personal songs yet."
                : locale === "vi"
                  ? "Chưa có bản nhạc cá nhân nào. Bấm “+ Soạn / MP3” để tự sáng tác hoặc đăng nhập tài khoản cá nhân của bạn."
                  : "No personal songs yet. Click “+ Studio / MP3” to compose your own track or sign in to access your private vault."}
            </div>
          ) : (
            filteredCustomSongs.map((cs) => {
              const isSelected = activeSongId === cs.id;
              const isFav = favoriteSet.has(cs.id);
              const total =
                (cs.vocalNotes?.length ?? 0) +
                cs.melodyNotes.length +
                (cs.harmonyNotes?.length ?? 0) +
                cs.bassNotes.length +
                cs.drumNotes.length;
              return (
                <div
                  key={cs.id}
                  style={{
                    padding: "7px 9px",
                    borderRadius: 7,
                    border: `1px solid ${
                      isSelected ? "rgba(213, 190, 151, 0.55)" : "var(--border)"
                    }`,
                    backgroundColor: isSelected ? "rgba(213, 193, 141, 0.11)" : "#19191D",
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
                      minWidth: 0,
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
                    <span
                      style={{
                        fontSize: 12.5,
                        fontWeight: 700,
                        color: "var(--ink)",
                        whiteSpace: "nowrap",
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                      }}
                    >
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
      )}

      {/* Public Community Copyright-Free Songs */}
      {showPublicSection && (
        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 6,
            }}
          >
            <div style={{ display: "flex", flexDirection: "column", gap: 1 }}>
              <span
                style={{
                  fontSize: 11,
                  fontWeight: 600,
                  color: "var(--slate)",
                }}
              >
                {locale === "vi"
                  ? "Thư viện cộng đồng · Không bản quyền"
                  : "Community Library · Copyright-Free"}{" "}
                ({filteredSongs.length})
              </span>
            </div>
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
              {locale === "vi" ? "Tự chuyển bài" : "Auto-Next"}:{" "}
              {autoNext ? (locale === "vi" ? "Bật" : "On") : (locale === "vi" ? "Tắt" : "Off")}
            </button>
          </div>

        {filteredSongs.length === 0 && categoryFilter === "favorites" ? (
          <div
            style={{
              padding: "10px",
              borderRadius: 7,
              border: "1px dashed var(--border-strong)",
              backgroundColor: "#18181C",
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
                  padding: "8px 10px",
                  borderRadius: 7,
                  border: `1px solid ${
                    isSelected ? "rgba(213, 190, 151, 0.55)" : "var(--border)"
                  }`,
                  backgroundColor: isSelected ? "rgba(213, 190, 151, 0.11)" : "#19191D",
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
                      whiteSpace: "nowrap",
                      overflow: "hidden",
                      textOverflow: "ellipsis",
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
      )}
    </div>
  );
};
