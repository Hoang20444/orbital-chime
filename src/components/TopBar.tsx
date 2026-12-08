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
import { SongShowcasePopover } from "./SongShowcasePopover.tsx";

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
}) => {
  const [benchOpen, setBenchOpen] = useState(false);
  const [rhythmOpen, setRhythmOpen] = useState(false);
  const [songOpen, setSongOpen] = useState(false);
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
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setSongOpen(false);
        setBenchOpen(false);
        setRhythmOpen(false);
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
      const bottomPx = Math.max(48, Math.ceil(rect.bottom));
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
  }, []);

  const switchPill = (active: boolean): React.CSSProperties => ({
    border: active ? "1px solid rgba(197, 167, 124, 0.52)" : "1px solid transparent",
    backgroundColor: active ? "#292F47" : "transparent",
    color: active ? "#EAE6EC" : "var(--slate)",
    fontWeight: active ? 600 : 500,
    fontSize: 12.5,
    padding: "4px 12px",
    borderRadius: 8,
    whiteSpace: "nowrap",
    boxShadow: active ? "0 2px 8px rgba(10, 12, 22, 0.36)" : "none",
  });

  const songPlaying = Boolean(activeSongId && isPlaying);

  return (
    <header ref={headerRef} className="topbar-shell">
      {/* Left: Brand & Mode Switch (Songs | Create) */}
      <div className="topbar-group">
        <div
          className="hud-surface"
          style={{
            display: "flex",
            alignItems: "center",
            gap: 8,
            padding: "5px 11px",
            whiteSpace: "nowrap",
          }}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
            <circle cx="12" cy="12" r="9" stroke="#89819F" strokeWidth="2.1" />
            <circle cx="12" cy="12" r="4" fill="#C5A77C" />
          </svg>
          <span style={{ fontWeight: 700, fontSize: 13.5, letterSpacing: "-0.01em" }}>
            {t.appName}
          </span>
        </div>

        <div
          className="hud-surface"
          style={{
            display: "flex",
            padding: 3,
            gap: 2,
          }}
        >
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

      {/* Center: Song Navigator (Songs mode) OR Creative Canvas Preset Selector (Create mode) */}
      <div
        style={{
          position: "relative",
          pointerEvents: "auto",
          display: "flex",
          alignItems: "center",
          gap: 8,
        }}
      >
        {mode === "songs" ? (
          <>
            <div
              className="hud-surface"
              style={{
                display: "flex",
                alignItems: "center",
                padding: 3,
                gap: 3,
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
                  borderRadius: 7,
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
                    ? "1px solid rgba(197, 167, 124, 0.68)"
                    : "1px solid var(--border)",
                  background: songOpen ? "rgba(137, 129, 159, 0.24)" : "#21263B",
                  color: "var(--ink)",
                  padding: "4px 12px",
                  borderRadius: 8,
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
                    color: songPlaying ? "#C5A77C" : "var(--slate)",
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
                  borderRadius: 7,
                  fontWeight: 700,
                }}
              >
                ›
              </button>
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
              padding: "4px 8px 4px 11px",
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
                backgroundColor: "#21263B",
                borderRadius: 8,
                padding: "4px 9px",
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

      {/* Right: Create Song CTA, Scale + BPM, Language, Sound, Beat, Worlds, Style, Audio Bench */}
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
            fontWeight: 700,
            display: "flex",
            alignItems: "center",
            gap: 4,
            whiteSpace: "nowrap",
          }}
          title={locale === "vi" ? "Tự soạn bài nhạc & nhập MP3" : "Compose & Import MP3"}
        >
          <span>{t.createSongBtn}</span>
        </button>

        <div
          className="hud-surface"
          style={{
            display: "flex",
            alignItems: "center",
            gap: 6,
            padding: "3px 8px",
          }}
        >
          <select
            aria-label="Musical scale"
            value={scaleId}
            onChange={(e) => onChangeScale(e.target.value as ScaleId)}
            style={{
              border: "1px solid var(--border)",
              background: "#21263B",
              borderRadius: 7,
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
              gap: 3,
              backgroundColor: "var(--paper)",
              border: "1px solid var(--border)",
              borderRadius: 7,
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

        <button
          type="button"
          onClick={onToggleLocale}
          className="hw-btn mono"
          style={{
            padding: "5px 9px",
            fontSize: 11.5,
            fontWeight: 700,
          }}
        >
          {locale === "en" ? "EN" : "VI"}
        </button>

        <button
          type="button"
          onClick={onToggleMute}
          className="hw-btn"
          style={{
            backgroundColor: muted ? "var(--accent-tint)" : "rgba(34, 40, 62, 0.82)",
            borderColor: muted ? "var(--accent)" : "var(--border-strong)",
            color: muted ? "var(--accent)" : "var(--ink)",
            padding: "5px 10px",
            fontSize: 12,
            fontWeight: 600,
            display: "flex",
            alignItems: "center",
            gap: 5,
            whiteSpace: "nowrap",
          }}
        >
          {muted ? (
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
              <path d="M11 5L6 9H2v6h4l5 4V5z" />
              <line x1="22" y1="9" x2="16" y2="15" />
              <line x1="16" y1="9" x2="22" y2="15" />
            </svg>
          ) : (
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
              <path d="M11 5L6 9H2v6h4l5 4V5z" />
              <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
              <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
            </svg>
          )}
          <span>{muted ? t.mute : t.unmute}</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setBenchOpen(false);
            setSongOpen(false);
            setRhythmOpen((v) => !v);
          }}
          className={`hw-btn ${rhythmOpen ? "is-selected" : ""}`}
          style={{
            padding: "5px 10px",
            fontSize: 12,
            fontWeight: 600,
            display: "flex",
            alignItems: "center",
            gap: 5,
            whiteSpace: "nowrap",
            color: rhythmPlaying ? "#EAE6EC" : undefined,
            borderColor: rhythmPlaying ? "rgba(197, 167, 124, 0.56)" : undefined,
          }}
        >
          <span>{locale === "vi" ? "Nhịp" : "Beat"}</span>
        </button>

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
            padding: "5px 10px",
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
              width: 8,
              height: 8,
              borderRadius: 999,
              backgroundColor: activeBgAccentHex,
              border: "1px solid rgba(255,255,255,0.3)",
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
            padding: "5px 10px",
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
              width: 8,
              height: 8,
              borderRadius: 999,
              backgroundColor: activeStyleAccentHex,
              border: "1px solid rgba(255,255,255,0.34)",
              display: "inline-block",
            }}
          />
          <span>{t.styleBtn}</span>
        </button>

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
            padding: "5px 8px",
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
