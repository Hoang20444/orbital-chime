import React, { useEffect, useMemo, useRef, useState } from "react";
import type { MelodicInstrumentId } from "../audio/instruments/types.ts";
import { MARBLE_SONGS } from "../data/marbleSongs.ts";
import { SANDBOX_PRESETS } from "../data/presets.ts";
import type { ScaleId, WorldState } from "../engine/types.ts";
import type { Locale, Strings } from "../i18n.ts";
import type { CustomSongDraft } from "../music/customSongsStore.ts";
import { rhythmEngine } from "../music/rhythm/rhythmSingleton.ts";
import { AudioBenchPopover } from "./AudioBenchPopover.tsx";
import { RhythmSequencerDrawer } from "./RhythmSequencerDrawer.tsx";
import {
  SongShowcasePopover,
  type PersonalAuthSummary,
} from "./SongShowcasePopover.tsx";

interface TopBarProps {
  t: Strings;
  locale: Locale;
  onToggleLocale: () => void;
  mode: "songs" | "create";
  onChangeMode: (mode: "songs" | "create") => void;
  presetId: string;
  onSelectPreset: (id: string) => void;
  scaleId: ScaleId;
  onChangeScale: (id: ScaleId) => void;
  bpm: number;
  onChangeBpm: (bpm: number) => void;
  muted: boolean;
  onToggleMute: () => void;
  activeSongId: string | null;
  activeSongTimbre?: MelodicInstrumentId;
  isPlaying: boolean;
  customSongs: CustomSongDraft[];
  authUser: PersonalAuthSummary | null;
  cloudSyncBusy: boolean;
  authError: string | null;
  onSignInGoogle: () => void;
  onSignOutGoogle: () => void;
  onImportCustomSongs: (drafts: CustomSongDraft[]) => void;
  onSelectRelativeSong: (delta: -1 | 1) => void;
  onLoadSongWorld: (
    world: WorldState,
    songId: string,
    timbre?: MelodicInstrumentId
  ) => void;
  onOpenStudio: (draft?: CustomSongDraft | null) => void;
  onDeleteCustomSong: (id: string) => void;
  galleryOpen: boolean;
  onOpenGallery: () => void;
  activeBgAccentHex: string;
  styleModalOpen: boolean;
  onOpenStyleModal: () => void;
  activeStyleAccentHex: string;
  isMobile: boolean;
  is3d: boolean;
  onToggle3d: () => void;
  simSpeed: number;
  onCycleSimSpeed: () => void;
  zoomPct: number;
  onResetZoom: () => void;
  motionPanelOpen: boolean;
  onToggleMotionPanel: () => void;
  hasCustomMotion: boolean;
  hudHidden?: boolean;
  favoriteIds: string[];
  onToggleFavorite: (songId: string) => void;
  autoNext: boolean;
  onToggleAutoNext: () => void;
  cinematicCam: boolean;
  onToggleCinematicCam: () => void;
  stemMixerOpen: boolean;
  hasActiveStemEdit: boolean;
  onOpenStemMixer: () => void;
  cinemaMode: boolean;
  onToggleCinemaMode: () => void;
  graphicsQuality: "low" | "high";
  onToggleGraphicsQuality: () => void;
  shareModalOpen: boolean;
  onOpenShareModal: () => void;
  compactDuet?: boolean;
}

const SCALE_OPTIONS: ScaleId[] = [
  "c_pentatonic",
  "f_lydian",
  "d_hirajoshi",
  "a_minor9",
  "g_dorian",
];

export const TopBar: React.FC<TopBarProps> = ({
  t,
  locale,
  onToggleLocale,
  mode,
  onChangeMode,
  presetId,
  onSelectPreset,
  scaleId,
  onChangeScale,
  bpm,
  onChangeBpm,
  muted,
  onToggleMute,
  activeSongId,
  activeSongTimbre,
  isPlaying,
  customSongs,
  authUser,
  cloudSyncBusy,
  authError,
  onSignInGoogle,
  onSignOutGoogle,
  onImportCustomSongs,
  onSelectRelativeSong,
  onLoadSongWorld,
  onOpenStudio,
  onDeleteCustomSong,
  galleryOpen,
  onOpenGallery,
  activeBgAccentHex,
  styleModalOpen,
  onOpenStyleModal,
  activeStyleAccentHex,
  isMobile,
  is3d,
  onToggle3d,
  simSpeed,
  onCycleSimSpeed,
  zoomPct,
  onResetZoom,
  motionPanelOpen,
  onToggleMotionPanel,
  hasCustomMotion,
  hudHidden = false,
  favoriteIds,
  onToggleFavorite,
  autoNext,
  onToggleAutoNext,
  cinematicCam,
  onToggleCinematicCam,
  stemMixerOpen,
  hasActiveStemEdit,
  onOpenStemMixer,
  cinemaMode,
  onToggleCinemaMode,
  graphicsQuality,
  onToggleGraphicsQuality,
  shareModalOpen,
  onOpenShareModal,
  compactDuet = false,
}) => {
  const [benchOpen, setBenchOpen] = useState(false);
  const [rhythmOpen, setRhythmOpen] = useState(false);
  const [songOpen, setSongOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [rhythmPlaying, setRhythmPlaying] = useState(
    () => rhythmEngine.transport.getStatus() === "playing"
  );
  const headerRef = useRef<HTMLElement | null>(null);

  const activeSongMeta = useMemo(() => {
    const totalCount = customSongs.length + MARBLE_SONGS.length;
    const customIdx = customSongs.findIndex((c) => c.id === activeSongId);
    if (customIdx >= 0) {
      return {
        index: customIdx + 1,
        total: totalCount,
        title: customSongs[customIdx].title,
        isCustom: true,
        customDraft: customSongs[customIdx],
      };
    }
    const builtInIdx = MARBLE_SONGS.findIndex((s) => s.id === activeSongId);
    const resolvedIdx = builtInIdx >= 0 ? builtInIdx : 0;
    const song = MARBLE_SONGS[resolvedIdx];
    return {
      index: customSongs.length + resolvedIdx + 1,
      total: totalCount,
      title: locale === "vi" ? song.titleVi : song.titleEn,
      isCustom: false,
      customDraft: null,
    };
  }, [activeSongId, customSongs, locale]);

  useEffect(() => {
    const u1 = rhythmEngine.transport.subscribe((snap, reason) => {
      if (reason !== "tick") {
        setRhythmPlaying(snap.status === "playing");
      }
    });
    return () => {
      u1();
    };
  }, []);

  useEffect(() => {
    if (!isMobile) setMobileMenuOpen(false);
  }, [isMobile]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setSongOpen(false);
        setBenchOpen(false);
        setRhythmOpen(false);
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    const el = headerRef.current;
    if (!el) return;
    const syncHeight = () => {
      const rect = el.getBoundingClientRect();
      const bottomPx = Math.max(46, Math.ceil(rect.bottom));
      document.documentElement.style.setProperty("--topbar-height", `${bottomPx}px`);
    };
    syncHeight();
    const ro = new ResizeObserver(syncHeight);
    ro.observe(el);
    window.addEventListener("resize", syncHeight);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", syncHeight);
    };
  }, [isMobile]);

  const switchPill = (active: boolean, compact = false): React.CSSProperties => ({
    border: active ? "1px solid rgba(213, 190, 151, 0.42)" : "1px solid transparent",
    backgroundColor: active ? "#242320" : "transparent",
    color: active ? "#F7F3EB" : "var(--slate)",
    fontWeight: active ? 600 : 500,
    fontSize: compact ? 11.5 : 12.5,
    padding: compact ? "4px 8px" : "4px 11px",
    borderRadius: 5,
    whiteSpace: "nowrap",
    boxShadow: "none",
  });

  const songPlaying = Boolean(activeSongId && isPlaying);
  const activeIsFavorite = Boolean(activeSongId && favoriteIds.includes(activeSongId));

  if (isMobile) {
    return (
      <header
        ref={headerRef}
        className={`topbar-mobile-shell hud-auto-top ${hudHidden && !songOpen && !mobileMenuOpen && !benchOpen && !rhythmOpen ? "is-hud-hidden" : ""}`}
      >
        {/* Compact Mode Switch */}
        <div
          className="hud-surface"
          style={{
            display: "flex",
            padding: 2,
            gap: 2,
            flexShrink: 0,
            pointerEvents: "auto",
          }}
        >
          <button
            type="button"
            style={switchPill(mode === "songs", true)}
            onClick={() => {
              setBenchOpen(false);
              setRhythmOpen(false);
              setMobileMenuOpen(false);
              onChangeMode("songs");
            }}
          >
            {t.songsMode}
          </button>
          <button
            type="button"
            style={switchPill(mode === "create", true)}
            onClick={() => {
              setSongOpen(false);
              setBenchOpen(false);
              setRhythmOpen(false);
              setMobileMenuOpen(false);
              onChangeMode("create");
            }}
          >
            {t.createMode}
          </button>
        </div>

        {/* Center Flexible Song / Preset Selector */}
        <div
          style={{
            flex: 1,
            minWidth: 0,
            display: "flex",
            alignItems: "center",
            pointerEvents: "auto",
          }}
        >
          {mode === "songs" ? (
            <div
              className="hud-surface"
              style={{
                display: "flex",
                alignItems: "center",
                padding: 2,
                gap: 1,
                width: "100%",
                minWidth: 0,
              }}
            >
              <button
                type="button"
                aria-label={locale === "vi" ? "Bài trước" : "Previous song"}
                onClick={() => {
                  setSongOpen(false);
                  onSelectRelativeSong(-1);
                }}
                style={{
                  border: "none",
                  background: "transparent",
                  padding: "4px 6px",
                  borderRadius: 7,
                  fontWeight: 700,
                  fontSize: 15,
                  flexShrink: 0,
                  minWidth: 26,
                  minHeight: 32,
                }}
              >
                ‹
              </button>
              <button
                type="button"
                onClick={() => {
                  setBenchOpen(false);
                  setRhythmOpen(false);
                  setMobileMenuOpen(false);
                  setSongOpen((v) => !v);
                }}
                style={{
                  flex: 1,
                  minWidth: 0,
                  border: songOpen
                    ? "1px solid rgba(213, 190, 151, 0.48)"
                    : "1px solid transparent",
                  background: songOpen ? "rgba(213, 190, 151, 0.13)" : "transparent",
                  color: "var(--ink)",
                  padding: "5px 8px",
                  borderRadius: 6,
                  fontSize: 12,
                  fontWeight: 600,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 5,
                  whiteSpace: "nowrap",
                  minHeight: 32,
                }}
              >
                <span
                  style={{
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap",
                    minWidth: 0,
                  }}
                >
                  {activeSongMeta.title}
                </span>
                <span style={{ fontSize: 9, color: "var(--slate)", flexShrink: 0 }}>
                  ▾
                </span>
              </button>
              <button
                type="button"
                aria-label={locale === "vi" ? "Bài tiếp" : "Next song"}
                onClick={() => {
                  setSongOpen(false);
                  onSelectRelativeSong(1);
                }}
                style={{
                  border: "none",
                  background: "transparent",
                  padding: "4px 6px",
                  borderRadius: 7,
                  fontWeight: 700,
                  fontSize: 15,
                  flexShrink: 0,
                  minWidth: 26,
                  minHeight: 32,
                }}
              >
                ›
              </button>
            </div>
          ) : (
            <div
              className="hud-surface"
              style={{
                display: "flex",
                alignItems: "center",
                padding: 3,
                width: "100%",
                minWidth: 0,
              }}
            >
              <select
                aria-label="Creative canvas preset"
                value={presetId}
                onChange={(e) => onSelectPreset(e.target.value)}
                style={{
                  width: "100%",
                  minWidth: 0,
                  border: "1px solid var(--border)",
                  backgroundColor: "#1B1B1F",
                  borderRadius: 6,
                  padding: "5px 8px",
                  fontSize: 12,
                  fontWeight: 600,
                  fontFamily: "inherit",
                  color: "var(--ink)",
                }}
              >
                {SANDBOX_PRESETS.map((p) => (
                  <option key={p.id} value={p.id}>
                    {locale === "vi" ? p.nameVi : p.nameEn}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {/* Right: Sound Icon + Studio Drawer Trigger */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 4,
            flexShrink: 0,
            pointerEvents: "auto",
          }}
        >
          <button
            type="button"
            aria-label={muted ? t.mute : t.unmute}
            onClick={onToggleMute}
            className="hw-btn"
            style={{
              backgroundColor: muted ? "var(--accent-tint)" : "var(--hud-bg)",
              borderColor: muted ? "var(--accent)" : "var(--border-strong)",
              color: muted ? "var(--accent)" : "var(--ink)",
              width: 36,
              height: 36,
              padding: 0,
              borderRadius: 7,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            {muted ? (
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                <path d="M11 5L6 9H2v6h4l5 4V5z" />
                <line x1="22" y1="9" x2="16" y2="15" />
                <line x1="16" y1="9" x2="22" y2="15" />
              </svg>
            ) : (
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                <path d="M11 5L6 9H2v6h4l5 4V5z" />
                <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
                <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
              </svg>
            )}
          </button>

          <button
            type="button"
            aria-label={locale === "vi" ? "Tùy chỉnh phòng nhạc" : "Studio controls"}
            onClick={() => {
              setSongOpen(false);
              setBenchOpen(false);
              setRhythmOpen(false);
              setMobileMenuOpen((v) => !v);
            }}
            className={`hw-btn ${mobileMenuOpen ? "is-selected" : ""}`}
            style={{
              width: 36,
              height: 36,
              padding: 0,
              borderRadius: 7,
              backgroundColor: mobileMenuOpen ? undefined : "var(--hud-bg)",
              borderColor: mobileMenuOpen ? undefined : "var(--border-strong)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
              <line x1="4" y1="21" x2="4" y2="14" />
              <line x1="4" y1="10" x2="4" y2="3" />
              <line x1="12" y1="21" x2="12" y2="12" />
              <line x1="12" y1="8" x2="12" y2="3" />
              <line x1="20" y1="21" x2="20" y2="16" />
              <line x1="20" y1="12" x2="20" y2="3" />
              <line x1="1" y1="14" x2="7" y2="14" />
              <line x1="9" y1="8" x2="15" y2="8" />
              <line x1="17" y1="16" x2="23" y2="16" />
            </svg>
          </button>
        </div>

        {/* Mobile Floating Studio Controls Sheet */}
        {mobileMenuOpen && (
          <>
            <div
              onClick={() => setMobileMenuOpen(false)}
              style={{
                position: "fixed",
                inset: 0,
                backgroundColor: "rgba(0, 0, 0, 0.48)",
                zIndex: 40,
                pointerEvents: "auto",
              }}
            />
            <div className="mobile-controls-sheet">
              {/* Primary Create / Edit Song Row */}
              <div style={{ display: "flex", gap: 8 }}>
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onOpenStudio(null);
                  }}
                  className="hw-btn is-accent"
                  style={{
                    flex: 1,
                    padding: "9px 12px",
                    fontSize: 12.5,
                    fontWeight: 700,
                    minHeight: 40,
                  }}
                >
                  {t.createSongBtn}
                </button>
                {mode === "songs" && activeSongMeta.isCustom && activeSongMeta.customDraft && (
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      onOpenStudio(activeSongMeta.customDraft);
                    }}
                    className="hw-btn"
                    style={{
                      padding: "9px 12px",
                      fontSize: 12.5,
                      fontWeight: 600,
                      minHeight: 40,
                    }}
                  >
                    {locale === "vi" ? "Sửa bài" : "Edit Song"}
                  </button>
                )}
              </div>

              {/* Scale & BPM Row */}
              <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                <select
                  aria-label="Musical scale"
                  value={scaleId}
                  onChange={(e) => onChangeScale(e.target.value as ScaleId)}
                  style={{
                    flex: 1,
                    minWidth: 0,
                    border: "1px solid var(--border-strong)",
                    background: "#1B1B1F",
                    borderRadius: 9,
                    padding: "8px 10px",
                    fontSize: 12.5,
                    fontWeight: 600,
                    color: "var(--ink)",
                    minHeight: 40,
                  }}
                >
                  {SCALE_OPTIONS.map((id) => (
                    <option key={id} value={id}>
                      {t.scales[id]}
                    </option>
                  ))}
                </select>

                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 2,
                    backgroundColor: "var(--paper)",
                    border: "1px solid var(--border-strong)",
                    borderRadius: 9,
                    padding: "2px 4px",
                    minHeight: 40,
                  }}
                >
                  <button
                    type="button"
                    aria-label="Decrease BPM"
                    onClick={() => onChangeBpm(Math.max(60, bpm - 4))}
                    style={{
                      border: "none",
                      background: "transparent",
                      padding: "6px 10px",
                      fontWeight: 700,
                      fontSize: 15,
                    }}
                  >
                    −
                  </button>
                  <span
                    className="mono"
                    style={{ fontSize: 12, fontWeight: 600, minWidth: 54, textAlign: "center" }}
                  >
                    {bpm} BPM
                  </span>
                  <button
                    type="button"
                    aria-label="Increase BPM"
                    onClick={() => onChangeBpm(Math.min(180, bpm + 4))}
                    style={{
                      border: "none",
                      background: "transparent",
                      padding: "6px 10px",
                      fontWeight: 700,
                      fontSize: 15,
                    }}
                  >
                    +
                  </button>
                </div>
              </div>

              {/* Creator & Cinema Quick Actions Row */}
              <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 6 }}>
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onOpenStemMixer();
                  }}
                  className={`hw-btn ${stemMixerOpen || hasActiveStemEdit ? "is-selected" : ""}`}
                  style={{ padding: "8px 4px", fontSize: 11.5, fontWeight: 600, minHeight: 38 }}
                >
                  {locale === "vi" ? "Bè & Vang" : "Stems"}
                </button>
                <button
                  type="button"
                  disabled={!is3d}
                  onClick={onToggleCinematicCam}
                  className={`hw-btn ${cinematicCam ? "is-selected" : ""}`}
                  style={{
                    padding: "8px 4px",
                    fontSize: 11.5,
                    fontWeight: 600,
                    opacity: is3d ? 1 : 0.45,
                    minHeight: 38,
                    color: cinematicCam ? "#E8CFA4" : undefined,
                  }}
                >
                  {locale === "vi" ? "Điện ảnh" : "CineCam"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onToggleCinemaMode();
                  }}
                  className={`hw-btn ${cinemaMode ? "is-selected" : ""}`}
                  style={{ padding: "8px 4px", fontSize: 11.5, fontWeight: 600, minHeight: 38 }}
                >
                  {locale === "vi" ? "Ẩn HUD" : "Cinema"}
                </button>
              </div>

              {/* Favorite + Auto-Next Playlist Row */}
              {mode === "songs" && activeSongId && (
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 }}>
                  <button
                    type="button"
                    onClick={() => onToggleFavorite(activeSongId)}
                    className={`hw-btn ${activeIsFavorite ? "is-selected" : ""}`}
                    style={{
                      padding: "7px 8px",
                      fontSize: 12,
                      fontWeight: 600,
                      color: activeIsFavorite ? "#E88B8B" : undefined,
                      minHeight: 36,
                    }}
                  >
                    {activeIsFavorite ? "♥ " : "♡ "}
                    {locale === "vi" ? "Yêu thích" : "Favorite"}
                  </button>
                  <button
                    type="button"
                    onClick={onToggleAutoNext}
                    className={`hw-btn ${autoNext ? "is-selected" : ""}`}
                    style={{
                      padding: "7px 8px",
                      fontSize: 12,
                      fontWeight: 600,
                      color: autoNext ? "#E8CFA4" : undefined,
                      minHeight: 36,
                    }}
                  >
                    {locale === "vi" ? "Tự chuyển bài" : "Auto-Next"}: {autoNext ? (locale === "vi" ? "Bật" : "On") : (locale === "vi" ? "Tắt" : "Off")}
                  </button>
                </div>
              )}

              {/* Camera & Performance Controls */}
              <div style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))", gap: 6 }}>
                <button
                  type="button"
                  onClick={onToggle3d}
                  className={`hw-btn mono ${is3d ? "is-selected" : ""}`}
                  style={{ padding: "8px 4px", fontSize: 12, fontWeight: 700, minHeight: 38 }}
                >
                  {is3d ? "3D" : "2D"}
                </button>
                <button
                  type="button"
                  disabled={!is3d}
                  onClick={onToggleGraphicsQuality}
                  className={`hw-btn ${graphicsQuality === "low" ? "is-selected" : ""}`}
                  style={{
                    padding: "8px 4px",
                    fontSize: 11.5,
                    fontWeight: 700,
                    color: graphicsQuality === "low" ? "#8CE5B8" : undefined,
                    opacity: is3d ? 1 : 0.45,
                    minHeight: 38,
                  }}
                >
                  {graphicsQuality === "low"
                    ? locale === "vi"
                      ? "Mượt"
                      : "Lite"
                    : locale === "vi"
                      ? "Cao"
                      : "High"}
                </button>
                <button
                  type="button"
                  onClick={onCycleSimSpeed}
                  className="hw-btn mono"
                  style={{
                    padding: "8px 4px",
                    fontSize: 12,
                    fontWeight: 600,
                    color: simSpeed < 1 ? "#C5A77C" : "var(--ink)",
                    minHeight: 38,
                  }}
                >
                  {simSpeed === 1 ? "1.0x" : `${simSpeed}x`}
                </button>
                <button
                  type="button"
                  onClick={onResetZoom}
                  className="hw-btn mono"
                  style={{
                    padding: "8px 4px",
                    fontSize: 12,
                    fontWeight: 600,
                    color: zoomPct !== 66 ? "#C5A77C" : "var(--ink)",
                    minHeight: 38,
                  }}
                >
                  {zoomPct}%
                </button>
              </div>

              {/* Studio Panels & Language */}
              <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 6 }}>
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onOpenGallery();
                  }}
                  className={`hw-btn ${galleryOpen ? "is-selected" : ""}`}
                  style={{
                    padding: "8px 6px",
                    fontSize: 12,
                    fontWeight: 600,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: 6,
                    minHeight: 38,
                  }}
                >
                  <span
                    style={{
                      width: 8,
                      height: 8,
                      borderRadius: "50%",
                      backgroundColor: activeBgAccentHex,
                      flexShrink: 0,
                    }}
                  />
                  <span>{t.themesBtn}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onOpenStyleModal();
                  }}
                  className={`hw-btn ${styleModalOpen ? "is-selected" : ""}`}
                  style={{
                    padding: "8px 6px",
                    fontSize: 12,
                    fontWeight: 600,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: 6,
                    minHeight: 38,
                  }}
                >
                  <span
                    style={{
                      width: 8,
                      height: 8,
                      borderRadius: "50%",
                      backgroundColor: activeStyleAccentHex,
                      flexShrink: 0,
                    }}
                  />
                  <span>{t.styleBtn}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    setRhythmOpen(true);
                  }}
                  className={`hw-btn ${rhythmOpen || rhythmPlaying ? "is-selected" : ""}`}
                  style={{ padding: "8px 6px", fontSize: 12, fontWeight: 600, minHeight: 38 }}
                >
                  {locale === "vi" ? "Nhịp" : "Beat"}
                </button>

                {activeSongId !== null && (
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      onToggleMotionPanel();
                    }}
                    className={`hw-btn ${motionPanelOpen ? "is-selected" : ""}`}
                    style={{
                      padding: "8px 6px",
                      fontSize: 12,
                      fontWeight: 600,
                      color: hasCustomMotion ? "#C5A77C" : undefined,
                      minHeight: 38,
                    }}
                  >
                    {locale === "vi" ? "Quỹ đạo" : "Arc"}
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    setBenchOpen(true);
                  }}
                  className={`hw-btn ${benchOpen ? "is-selected" : ""}`}
                  style={{ padding: "8px 6px", fontSize: 12, fontWeight: 600, minHeight: 38 }}
                >
                  {locale === "vi" ? "Âm thanh" : "Mixer"}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onOpenShareModal();
                  }}
                  className={`hw-btn ${shareModalOpen ? "is-selected" : ""}`}
                  style={{
                    padding: "8px 6px",
                    fontSize: 12,
                    fontWeight: 600,
                    color: shareModalOpen ? "#E8CFA4" : undefined,
                    minHeight: 38,
                  }}
                >
                  {locale === "vi" ? "Chia sẻ" : "Share"}
                </button>

                <button
                  type="button"
                  onClick={onToggleLocale}
                  className="hw-btn mono"
                  style={{ padding: "8px 6px", fontSize: 12, fontWeight: 700, minHeight: 38 }}
                >
                  {locale === "en" ? "EN → VI" : "VI → EN"}
                </button>
              </div>
            </div>
          </>
        )}

        {songOpen && (
          <SongShowcasePopover
            locale={locale}
            align="center"
            activeSongId={activeSongId}
            activeTimbre={activeSongTimbre}
            customSongs={customSongs}
            authUser={authUser}
            cloudSyncBusy={cloudSyncBusy}
            authError={authError}
            onSignInGoogle={onSignInGoogle}
            onSignOutGoogle={onSignOutGoogle}
            onImportCustomSongs={onImportCustomSongs}
            favoriteIds={favoriteIds}
            onToggleFavorite={onToggleFavorite}
            autoNext={autoNext}
            onToggleAutoNext={onToggleAutoNext}
            compactDuet={compactDuet}
            onLoadSongWorld={onLoadSongWorld}
            onOpenStudio={onOpenStudio}
            onDeleteCustomSong={onDeleteCustomSong}
            onClose={() => setSongOpen(false)}
          />
        )}
        {benchOpen && (
          <AudioBenchPopover locale={locale} onClose={() => setBenchOpen(false)} />
        )}
        {rhythmOpen && (
          <RhythmSequencerDrawer locale={locale} onClose={() => setRhythmOpen(false)} />
        )}
      </header>
    );
  }

  return (
    <header
      ref={headerRef}
      className={`topbar-shell hud-auto-top ${hudHidden && !songOpen && !benchOpen && !rhythmOpen ? "is-hud-hidden" : ""}`}
    >
      {/* Left: Unified Brand + Mode Switch Module */}
      <div className="topbar-group">
        <div
          className="hud-surface"
          style={{
            display: "flex",
            alignItems: "center",
            padding: "3px 3px 3px 11px",
            gap: 9,
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 7,
              whiteSpace: "nowrap",
            }}
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none">
              <circle cx="12" cy="12" r="9" stroke="#A1A1AA" strokeWidth="2.1" />
              <circle cx="12" cy="12" r="4" fill="#D5BE97" />
            </svg>
            <span style={{ fontWeight: 700, fontSize: 13, letterSpacing: "-0.01em" }}>
              {t.appName}
            </span>
          </div>

          <span
            aria-hidden="true"
            style={{
              width: 1,
              height: 16,
              backgroundColor: "rgba(255, 255, 255, 0.09)",
              flexShrink: 0,
            }}
          />

          <div style={{ display: "flex", gap: 2 }}>
            <button
              type="button"
              style={switchPill(mode === "songs")}
              onClick={() => {
                setBenchOpen(false);
                setRhythmOpen(false);
                onChangeMode("songs");
              }}
            >
              {t.songsMode}
            </button>
            <button
              type="button"
              style={switchPill(mode === "create")}
              onClick={() => {
                setSongOpen(false);
                setBenchOpen(false);
                setRhythmOpen(false);
                onChangeMode("create");
              }}
            >
              {t.createMode}
            </button>
          </div>
        </div>
      </div>

      {/* Center: Song Navigator (Songs mode) OR Creative Canvas Preset Selector (Create mode) */}
      <div
        style={{
          position: "relative",
          pointerEvents: "auto",
          display: "flex",
          alignItems: "center",
          gap: 6,
        }}
      >
        {mode === "songs" ? (
          <>
            <div
              className="hud-surface"
              style={{
                display: "flex",
                alignItems: "center",
                padding: 2,
                gap: 2,
              }}
            >
              <button
                type="button"
                aria-label={locale === "vi" ? "Bài trước" : "Previous song"}
                onClick={() => {
                  setSongOpen(false);
                  onSelectRelativeSong(-1);
                }}
                style={{
                  border: "none",
                  background: "transparent",
                  padding: "3px 8px",
                  borderRadius: 5,
                  fontWeight: 700,
                }}
              >
                ‹
              </button>
              <button
                type="button"
                onClick={() => {
                  setBenchOpen(false);
                  setRhythmOpen(false);
                  setSongOpen((v) => !v);
                }}
                style={{
                  border: songOpen
                    ? "1px solid rgba(213, 190, 151, 0.48)"
                    : "1px solid transparent",
                  background: songOpen ? "rgba(213, 190, 151, 0.13)" : "transparent",
                  color: "var(--ink)",
                  padding: "4px 10px",
                  borderRadius: 5,
                  fontSize: 12.5,
                  fontWeight: 600,
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  maxWidth: 260,
                  whiteSpace: "nowrap",
                }}
              >
                <span
                  className="mono"
                  style={{
                    color: songPlaying ? "#D5BE97" : "var(--slate)",
                    fontSize: 11.5,
                    flexShrink: 0,
                  }}
                >
                  {String(activeSongMeta.index).padStart(2, "0")}/
                  {String(activeSongMeta.total).padStart(2, "0")}
                </span>
                <span
                  style={{
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap",
                  }}
                >
                  {activeSongMeta.title}
                </span>
                <span style={{ fontSize: 10, color: "var(--slate)", flexShrink: 0 }}>
                  ▾
                </span>
              </button>
              <button
                type="button"
                aria-label={locale === "vi" ? "Bài tiếp" : "Next song"}
                onClick={() => {
                  setSongOpen(false);
                  onSelectRelativeSong(1);
                }}
                style={{
                  border: "none",
                  background: "transparent",
                  padding: "3px 8px",
                  borderRadius: 5,
                  fontWeight: 700,
                }}
              >
                ›
              </button>
              {activeSongId && (
                <>
                  <span
                    aria-hidden="true"
                    style={{
                      width: 1,
                      height: 14,
                      backgroundColor: "rgba(255, 255, 255, 0.08)",
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => onToggleFavorite(activeSongId)}
                    aria-label={activeIsFavorite ? "Remove favorite" : "Add favorite"}
                    title={
                      locale === "vi"
                        ? activeIsFavorite
                          ? "Bỏ khỏi danh sách yêu thích"
                          : "Lưu vào danh sách yêu thích"
                        : activeIsFavorite
                          ? "Remove from favorites"
                          : "Add to favorites"
                    }
                    style={{
                      border: "none",
                      background: "transparent",
                      padding: "3px 7px",
                      borderRadius: 5,
                      fontSize: 13.5,
                      lineHeight: 1,
                      color: activeIsFavorite ? "#E88B8B" : "var(--slate)",
                    }}
                  >
                    {activeIsFavorite ? "♥" : "♡"}
                  </button>
                </>
              )}
            </div>

            {activeSongMeta.isCustom && activeSongMeta.customDraft && (
              <button
                type="button"
                onClick={() => {
                  setSongOpen(false);
                  onOpenStudio(activeSongMeta.customDraft);
                }}
                className="hw-btn"
                style={{
                  padding: "5px 10px",
                  fontSize: 12,
                  fontWeight: 600,
                  whiteSpace: "nowrap",
                }}
              >
                {locale === "vi" ? "Sửa bài" : "Edit Song"}
              </button>
            )}

            {songOpen && (
              <SongShowcasePopover
                locale={locale}
                align="center"
                activeSongId={activeSongId}
                activeTimbre={activeSongTimbre}
                customSongs={customSongs}
                authUser={authUser}
                cloudSyncBusy={cloudSyncBusy}
                authError={authError}
                onSignInGoogle={onSignInGoogle}
                onSignOutGoogle={onSignOutGoogle}
                onImportCustomSongs={onImportCustomSongs}
                favoriteIds={favoriteIds}
                onToggleFavorite={onToggleFavorite}
                autoNext={autoNext}
                onToggleAutoNext={onToggleAutoNext}
                compactDuet={compactDuet}
                onLoadSongWorld={onLoadSongWorld}
                onOpenStudio={onOpenStudio}
                onDeleteCustomSong={onDeleteCustomSong}
                onClose={() => setSongOpen(false)}
              />
            )}
          </>
        ) : (
          <div
            className="hud-surface"
            style={{
              display: "flex",
              alignItems: "center",
              gap: 7,
              padding: "3px 5px 3px 10px",
            }}
          >
            <span
              style={{
                fontSize: 12,
                color: "var(--slate)",
                fontWeight: 600,
                whiteSpace: "nowrap",
              }}
            >
              {t.presetLabel}
            </span>
            <select
              aria-label="Creative canvas preset"
              value={presetId}
              onChange={(e) => onSelectPreset(e.target.value)}
              style={{
                border: "1px solid var(--border)",
                backgroundColor: "#1B1B1F",
                borderRadius: 5,
                padding: "4px 8px",
                fontSize: 12.5,
                fontWeight: 600,
                fontFamily: "inherit",
                color: "var(--ink)",
              }}
            >
              {SANDBOX_PRESETS.map((p) => (
                <option key={p.id} value={p.id}>
                  {locale === "vi" ? p.nameVi : p.nameEn}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Right: Create Song CTA + Unified Studio Utilities Toolbar */}
      <div className="topbar-group" style={{ position: "relative" }}>
        <button
          type="button"
          onClick={() => {
            setBenchOpen(false);
            setRhythmOpen(false);
            setSongOpen(false);
            onOpenStudio(null);
          }}
          className="hw-btn is-accent"
          style={{
            padding: "5px 11px",
            fontSize: 12,
            fontWeight: 600,
            borderRadius: 6,
            display: "flex",
            alignItems: "center",
            gap: 4,
            whiteSpace: "nowrap",
          }}
          title={locale === "vi" ? "Tự soạn bài nhạc & nhập MP3" : "Compose & Import MP3"}
        >
          <span>{t.createSongBtn}</span>
        </button>

        {mode === "create" && (
          <div
            className="hud-surface"
            style={{
              display: "flex",
              alignItems: "center",
              gap: 5,
              padding: "3px 6px",
            }}
          >
            <select
              aria-label="Musical scale"
              value={scaleId}
              onChange={(e) => onChangeScale(e.target.value as ScaleId)}
              style={{
                border: "1px solid var(--border)",
                background: "#1B1B1F",
                borderRadius: 5,
                padding: "3px 8px",
                fontSize: 12,
                fontWeight: 600,
                fontFamily: "inherit",
                color: "var(--ink)",
              }}
            >
              {SCALE_OPTIONS.map((id) => (
                <option key={id} value={id}>
                  {t.scales[id]}
                </option>
              ))}
            </select>

            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 2,
                backgroundColor: "var(--paper)",
                border: "1px solid var(--border)",
                borderRadius: 5,
                padding: "2px 4px",
              }}
            >
              <button
                type="button"
                aria-label="Decrease BPM"
                onClick={() => onChangeBpm(Math.max(60, bpm - 4))}
                style={{
                  border: "none",
                  background: "transparent",
                  padding: "1px 6px",
                  fontWeight: 700,
                  fontSize: 13.5,
                }}
              >
                −
              </button>
              <span
                className="mono"
                style={{ fontSize: 12, fontWeight: 600, minWidth: 52, textAlign: "center" }}
              >
                {bpm} BPM
              </span>
              <button
                type="button"
                aria-label="Increase BPM"
                onClick={() => onChangeBpm(Math.min(180, bpm + 4))}
                style={{
                  border: "none",
                  background: "transparent",
                  padding: "1px 6px",
                  fontWeight: 700,
                  fontSize: 13.5,
                }}
              >
                +
              </button>
            </div>
          </div>
        )}

        <div
          className="hud-surface hud-toolbar-cluster"
          style={{
            display: "flex",
            alignItems: "center",
            padding: 3,
            gap: 2,
          }}
        >
          <button
            type="button"
            onClick={() => {
              setBenchOpen(false);
              setRhythmOpen(false);
              setSongOpen(false);
              onOpenGallery();
            }}
            className={`hw-btn ${galleryOpen ? "is-selected" : ""}`}
            style={{
              padding: "4px 9px",
              fontSize: 12,
              fontWeight: 600,
              display: "flex",
              alignItems: "center",
              gap: 6,
              whiteSpace: "nowrap",
            }}
            title={t.galleryTitle}
          >
            <span
              style={{
                width: 7,
                height: 7,
                borderRadius: "50%",
                backgroundColor: activeBgAccentHex,
                border: "1px solid rgba(255,255,255,0.28)",
                display: "inline-block",
              }}
            />
            <span>{t.themesBtn}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setBenchOpen(false);
              setRhythmOpen(false);
              setSongOpen(false);
              onOpenStyleModal();
            }}
            className={`hw-btn ${styleModalOpen ? "is-selected" : ""}`}
            style={{
              padding: "4px 9px",
              fontSize: 12,
              fontWeight: 600,
              display: "flex",
              alignItems: "center",
              gap: 6,
              whiteSpace: "nowrap",
            }}
            title={t.styleStudioTitle}
          >
            <span
              style={{
                width: 7,
                height: 7,
                borderRadius: "50%",
                backgroundColor: activeStyleAccentHex,
                border: "1px solid rgba(255,255,255,0.3)",
                display: "inline-block",
              }}
            />
            <span>{t.styleBtn}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setBenchOpen(false);
              setRhythmOpen(false);
              setSongOpen(false);
              onOpenStemMixer();
            }}
            className={`hw-btn ${stemMixerOpen || hasActiveStemEdit ? "is-selected" : ""}`}
            style={{
              padding: "4px 9px",
              fontSize: 12,
              fontWeight: 600,
              whiteSpace: "nowrap",
            }}
            title={locale === "vi" ? "Trộn từng bè bóng & chỉnh độ vang/vọng" : "Stem Mixer & Reverb/Delay"}
          >
            {locale === "vi" ? "Bè & Vang" : "Stems"}
          </button>

          <button
            type="button"
            onClick={() => {
              setBenchOpen(false);
              setRhythmOpen(false);
              setSongOpen(false);
              onOpenShareModal();
            }}
            className={`hw-btn ${shareModalOpen ? "is-selected" : ""}`}
            style={{
              padding: "4px 9px",
              fontSize: 12,
              fontWeight: 600,
              display: "flex",
              alignItems: "center",
              gap: 5,
              whiteSpace: "nowrap",
              color: shareModalOpen ? "#E8CFA4" : undefined,
            }}
            title={
              locale === "vi"
                ? "Chia sẻ liên kết trò chơi & ủng hộ tác giả"
                : "Share game link & support creator"
            }
          >
            <svg width="12.5" height="12.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1">
              <circle cx="18" cy="5" r="3" />
              <circle cx="6" cy="12" r="3" />
              <circle cx="18" cy="19" r="3" />
              <line x1="8.59" y1="13.51" x2="15.42" y2="17.49" />
              <line x1="15.41" y1="6.51" x2="8.59" y2="10.49" />
            </svg>
            <span>{locale === "vi" ? "Chia sẻ" : "Share"}</span>
          </button>

          {mode === "create" && (
            <button
              type="button"
              onClick={() => {
                setBenchOpen(false);
                setSongOpen(false);
                setRhythmOpen((v) => !v);
              }}
              className={`hw-btn ${rhythmOpen || rhythmPlaying ? "is-selected" : ""}`}
              style={{
                padding: "4px 9px",
                fontSize: 12,
                fontWeight: 600,
                display: "flex",
                alignItems: "center",
                gap: 5,
                whiteSpace: "nowrap",
              }}
            >
              <span>{locale === "vi" ? "Nhịp" : "Beat"}</span>
            </button>
          )}

          {mode === "create" && (
            <button
              type="button"
              aria-label="Audio Bench"
              title={locale === "vi" ? "Phòng thử âm thanh" : "Audio Bench"}
              onClick={() => {
                setRhythmOpen(false);
                setSongOpen(false);
                setBenchOpen((v) => !v);
              }}
              className={`hw-btn ${benchOpen ? "is-selected" : ""}`}
              style={{
                padding: "4px 7px",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                <line x1="4" y1="21" x2="4" y2="14" />
                <line x1="4" y1="10" x2="4" y2="3" />
                <line x1="12" y1="21" x2="12" y2="12" />
                <line x1="12" y1="8" x2="12" y2="3" />
                <line x1="20" y1="21" x2="20" y2="16" />
                <line x1="20" y1="12" x2="20" y2="3" />
                <line x1="1" y1="14" x2="7" y2="14" />
                <line x1="9" y1="8" x2="15" y2="8" />
                <line x1="17" y1="16" x2="23" y2="16" />
              </svg>
            </button>
          )}

          <span
            aria-hidden="true"
            style={{
              width: 1,
              height: 15,
              backgroundColor: "rgba(255, 255, 255, 0.09)",
              margin: "0 2px",
              flexShrink: 0,
            }}
          />

          <button
            type="button"
            onClick={onToggleMute}
            className={`hw-btn ${muted ? "is-selected" : ""}`}
            style={{
              color: muted ? "var(--accent)" : "var(--ink)",
              padding: "4px 9px",
              fontSize: 12,
              fontWeight: 600,
              display: "flex",
              alignItems: "center",
              gap: 5,
              whiteSpace: "nowrap",
            }}
          >
            {muted ? (
              <svg width="13.5" height="13.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                <path d="M11 5L6 9H2v6h4l5 4V5z" />
                <line x1="22" y1="9" x2="16" y2="15" />
                <line x1="16" y1="9" x2="22" y2="15" />
              </svg>
            ) : (
              <svg width="13.5" height="13.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                <path d="M11 5L6 9H2v6h4l5 4V5z" />
                <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
                <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
              </svg>
            )}
            <span>{muted ? t.mute : t.unmute}</span>
          </button>

          <button
            type="button"
            onClick={onToggleLocale}
            className="hw-btn mono"
            style={{
              padding: "4px 8px",
              fontSize: 11.5,
              fontWeight: 700,
              color: "var(--slate)",
            }}
          >
            {locale === "en" ? "EN" : "VI"}
          </button>
        </div>

        {benchOpen && (
          <AudioBenchPopover locale={locale} onClose={() => setBenchOpen(false)} />
        )}
        {rhythmOpen && (
          <RhythmSequencerDrawer
            locale={locale}
            onClose={() => setRhythmOpen(false)}
          />
        )}
      </div>
    </header>
  );
};
