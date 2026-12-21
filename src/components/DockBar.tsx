import React from "react";
import type { MaterialType, ToolType } from "../engine/types.ts";
import type { Locale, Strings } from "../i18n.ts";

interface DockBarProps {
  t: Strings;
  locale: Locale;
  isMobile: boolean;
  mode: "songs" | "create";
  isPlaying: boolean;
  onTogglePlay: () => void;
  activeTool: ToolType;
  onSelectTool: (tool: ToolType) => void;
  hasSelection: boolean;
  onDeleteSelected: () => void;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onResetOrClear: () => void;
  onShareLink: () => void;
  shareCopied: boolean;
  showTip: boolean;
  followBall: boolean;
  followMode: "center" | "single";
  onSetFollowMode: (mode: "center" | "single") => void;
  canCycleMarble: boolean;
  onCycleMarble: () => void;
  loopSong: boolean;
  onToggleLoopSong: () => void;
  onOpenGallery: () => void;
  activeBgAccentHex: string;
  onOpenStyleModal: () => void;
  activeStyleAccentHex: string;
  mobileEditTools: boolean;
  onToggleMobileEditTools: () => void;
  hudHidden?: boolean;
  cinematicCam: boolean;
  onToggleCinematicCam: () => void;
}

const INSTRUMENT_TOOLS: MaterialType[] = ["marimba", "brass", "ceramic", "bass"];
const PHYSICS_TOOLS: ToolType[] = ["bumper", "splitter", "rail", "emitter"];

const MaterialSwatch: React.FC<{ material: MaterialType }> = ({ material }) => {
  if (material === "marimba") {
    return (
      <svg width="20" height="12" viewBox="0 0 20 12" style={{ display: "inline-block", verticalAlign: "middle" }}>
        <defs>
          <linearGradient id="sw-marimba" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#E6C39A" />
            <stop offset="48%" stopColor="#C4915C" />
            <stop offset="100%" stopColor="#865632" />
          </linearGradient>
        </defs>
        {/* Underside acoustic chassis shadow */}
        <rect x="2" y="8.2" width="16" height="2.4" rx="1" fill="#2A1D18" opacity="0.85" />
        {/* Figured hardwood bar */}
        <rect x="1" y="2.2" width="18" height="6.8" rx="1.6" fill="url(#sw-marimba)" stroke="#5A371E" strokeWidth="0.7" />
        {/* Wood grain fibers & top bevel catchlight */}
        <path d="M2.2 3.4 H17.8" stroke="#F8E2C6" strokeWidth="0.7" strokeLinecap="round" opacity="0.78" />
        <path d="M2.5 5.4 Q10 4.6 17.5 5.5" fill="none" stroke="#7A4B28" strokeWidth="0.55" opacity="0.55" />
        <path d="M2.8 7.0 Q11 7.6 17.2 6.8" fill="none" stroke="#6E4121" strokeWidth="0.5" opacity="0.48" />
        {/* Brass nodal fastener pins */}
        <circle cx="5.2" cy="5.6" r="1.05" fill="#E8C882" stroke="#53371B" strokeWidth="0.45" />
        <circle cx="14.8" cy="5.6" r="1.05" fill="#E8C882" stroke="#53371B" strokeWidth="0.45" />
      </svg>
    );
  }
  if (material === "brass") {
    return (
      <svg width="20" height="12" viewBox="0 0 20 12" style={{ display: "inline-block", verticalAlign: "middle" }}>
        <defs>
          <linearGradient id="sw-brass" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#FFF0C2" />
            <stop offset="32%" stopColor="#DFB468" />
            <stop offset="68%" stopColor="#B8873D" />
            <stop offset="100%" stopColor="#7A5622" />
          </linearGradient>
        </defs>
        <rect x="2" y="8.2" width="16" height="2.2" rx="1.1" fill="#241D17" opacity="0.85" />
        <rect x="1" y="2.4" width="18" height="6.4" rx="3.2" fill="url(#sw-brass)" stroke="#6D4E20" strokeWidth="0.7" />
        {/* Specular brushed metal ribbon */}
        <path d="M3.2 3.8 H16.8" stroke="#FFF9E3" strokeWidth="0.9" strokeLinecap="round" opacity="0.86" />
        <path d="M4.2 7.2 H15.8" stroke="#5B3F16" strokeWidth="0.55" strokeLinecap="round" opacity="0.45" />
        {/* Countersunk steel nodal pins */}
        <circle cx="5.5" cy="5.6" r="0.95" fill="#EDE7DC" stroke="#5F4319" strokeWidth="0.45" />
        <circle cx="14.5" cy="5.6" r="0.95" fill="#EDE7DC" stroke="#5F4319" strokeWidth="0.45" />
      </svg>
    );
  }
  if (material === "ceramic") {
    return (
      <svg width="20" height="12" viewBox="0 0 20 12" style={{ display: "inline-block", verticalAlign: "middle" }}>
        <defs>
          <linearGradient id="sw-ceramic" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#EEF8FA" />
            <stop offset="46%" stopColor="#A9D2DA" />
            <stop offset="100%" stopColor="#6395A3" />
          </linearGradient>
        </defs>
        {/* Dark machined underside chassis lip */}
        <rect x="1.8" y="8.1" width="16.4" height="2.4" rx="1" fill="#1D2630" opacity="0.9" />
        <rect x="1" y="2.1" width="18" height="6.8" rx="1.9" fill="url(#sw-ceramic)" stroke="#3D6774" strokeWidth="0.7" />
        {/* Glazed porcelain specular reflection */}
        <path d="M2.6 3.5 H13.8" stroke="#FFFFFF" strokeWidth="1.0" strokeLinecap="round" opacity="0.9" />
        <path d="M15.4 3.5 H17.3" stroke="#FFFFFF" strokeWidth="0.9" strokeLinecap="round" opacity="0.72" />
        {/* Brass grommeted pins */}
        <circle cx="5.2" cy="5.7" r="1.0" fill="#E3C48A" stroke="#365560" strokeWidth="0.45" />
        <circle cx="14.8" cy="5.7" r="1.0" fill="#E3C48A" stroke="#365560" strokeWidth="0.45" />
      </svg>
    );
  }
  return (
    <svg width="20" height="12" viewBox="0 0 20 12" style={{ display: "inline-block", verticalAlign: "middle" }}>
      <defs>
        <linearGradient id="sw-bass" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#7C6D8A" />
          <stop offset="45%" stopColor="#463C57" />
          <stop offset="100%" stopColor="#231E2E" />
        </linearGradient>
      </defs>
      {/* Heavy deep acoustic bass bar */}
      <rect x="0.8" y="1.4" width="18.4" height="8.8" rx="2.0" fill="url(#sw-bass)" stroke="#1B1624" strokeWidth="0.75" />
      {/* Machined brass end-cap sleeves */}
      <rect x="1.2" y="1.8" width="2.5" height="8.0" rx="1.2" fill="#C4A064" opacity="0.9" />
      <rect x="16.3" y="1.8" width="2.5" height="8.0" rx="1.2" fill="#C4A064" opacity="0.9" />
      {/* Chamfered specular ridge */}
      <path d="M4.6 3.1 H15.4" stroke="#BFAFD1" strokeWidth="0.85" strokeLinecap="round" opacity="0.75" />
      <circle cx="6.1" cy="5.8" r="0.95" fill="#D9B77B" stroke="#1E1828" strokeWidth="0.4" />
      <circle cx="13.9" cy="5.8" r="0.95" fill="#D9B77B" stroke="#1E1828" strokeWidth="0.4" />
    </svg>
  );
};

const PhysicsGlyph: React.FC<{ tool: ToolType }> = ({ tool }) => {
  if (tool === "bumper") {
    return (
      <svg width="15" height="15" viewBox="0 0 15 15" style={{ display: "inline-block", verticalAlign: "middle" }}>
        <defs>
          <radialGradient id="pg-bumper-dome" cx="38%" cy="34%" r="65%">
            <stop offset="0%" stopColor="#D7D1EC" />
            <stop offset="48%" stopColor="#857BA8" />
            <stop offset="100%" stopColor="#3B3552" />
          </radialGradient>
        </defs>
        {/* Outer machined gunmetal flange & brass trim */}
        <circle cx="7.5" cy="7.5" r="6.7" fill="#272A36" stroke="#C7A56B" strokeWidth="1.05" />
        {/* Matte rubber shock gasket */}
        <circle cx="7.5" cy="7.5" r="5.1" fill="#181A22" />
        {/* Glossy cushion dome */}
        <circle cx="7.5" cy="7.5" r="4.1" fill="url(#pg-bumper-dome)" stroke="#E3CC9F" strokeWidth="0.55" />
        {/* Specular catchlight */}
        <ellipse cx="6.2" cy="5.9" rx="1.35" ry="0.85" transform="rotate(-25 6.2 5.9)" fill="#FFFFFF" opacity="0.78" />
        {/* 4 precision perimeter rivets */}
        <circle cx="7.5" cy="1.8" r="0.55" fill="#E8D1A3" />
        <circle cx="13.2" cy="7.5" r="0.55" fill="#E8D1A3" />
        <circle cx="7.5" cy="13.2" r="0.55" fill="#E8D1A3" />
        <circle cx="1.8" cy="7.5" r="0.55" fill="#E8D1A3" />
      </svg>
    );
  }
  if (tool === "splitter") {
    return (
      <svg width="15" height="15" viewBox="0 0 15 15" style={{ display: "inline-block", verticalAlign: "middle" }}>
        {/* Gimbal pivot caps */}
        <rect x="6.2" y="0.6" width="2.6" height="1.5" rx="0.6" fill="#C9A86C" />
        <rect x="6.2" y="12.9" width="2.6" height="1.5" rx="0.6" fill="#C9A86C" />
        {/* Faceted optical crystal diamond */}
        <polygon points="7.5,1.8 13.0,7.5 7.5,7.5" fill="#7FBAD4" />
        <polygon points="7.5,1.8 2.0,7.5 7.5,7.5" fill="#DCF4FC" />
        <polygon points="7.5,13.2 2.0,7.5 7.5,7.5" fill="#5D92AF" />
        <polygon points="7.5,13.2 13.0,7.5 7.5,7.5" fill="#355B75" />
        {/* Crisp prism facet edges */}
        <polygon points="7.5,1.8 13.0,7.5 7.5,13.2 2.0,7.5" fill="none" stroke="#CBEBF7" strokeWidth="0.75" strokeLinejoin="round" />
        <line x1="7.5" y1="1.8" x2="7.5" y2="13.2" stroke="#FFFFFF" strokeWidth="0.55" opacity="0.75" />
        <line x1="2.0" y1="7.5" x2="13.0" y2="7.5" stroke="#1E394D" strokeWidth="0.5" opacity="0.55" />
      </svg>
    );
  }
  if (tool === "rail") {
    return (
      <svg
        width="18"
        height="15"
        viewBox="0 0 18 15"
        style={{ display: "inline-block", verticalAlign: "middle" }}
      >
        <defs>
          <radialGradient id="pg-rail-ball" cx="35%" cy="32%" r="65%">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="35%" stopColor="#B8C0D6" />
            <stop offset="75%" stopColor="#4F5573" />
            <stop offset="100%" stopColor="#232638" />
          </radialGradient>
        </defs>
        {/* Brass clamping cross-ties */}
        <line x1="4.8" y1="7.0" x2="4.8" y2="11.2" stroke="#D3B175" strokeWidth="1.7" strokeLinecap="round" />
        <line x1="13.2" y1="7.0" x2="13.2" y2="11.2" stroke="#D3B175" strokeWidth="1.7" strokeLinecap="round" />
        {/* Back brushed steel rail */}
        <path
          d="M1.4 6.2 Q9.0 11.8 16.6 6.2"
          fill="none"
          stroke="#7E91A8"
          strokeWidth="2.1"
          strokeLinecap="round"
        />
        {/* Front gunmetal rail */}
        <path
          d="M1.4 8.5 Q9.0 14.0 16.6 8.5"
          fill="none"
          stroke="#363B4F"
          strokeWidth="2.3"
          strokeLinecap="round"
        />
        {/* Specular brushed wear ridge */}
        <path
          d="M1.8 7.9 Q9.0 13.3 16.2 7.9"
          fill="none"
          stroke="#E4E9F2"
          strokeWidth="0.7"
          strokeLinecap="round"
        />
        {/* Brass end finials */}
        <circle cx="1.6" cy="8.4" r="1.05" fill="#C9A66B" />
        <circle cx="16.4" cy="8.4" r="1.05" fill="#C9A66B" />
        {/* Studio-lit chrome marble seated on top */}
        <circle cx="9.0" cy="4.4" r="2.85" fill="url(#pg-rail-ball)" stroke="#1E2130" strokeWidth="0.55" />
      </svg>
    );
  }
  return (
    <svg width="15" height="15" viewBox="0 0 15 15" style={{ display: "inline-block", verticalAlign: "middle" }}>
      <defs>
        <linearGradient id="pg-emit-brass" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#F5DC9F" />
          <stop offset="50%" stopColor="#B88E49" />
          <stop offset="100%" stopColor="#6D4E21" />
        </linearGradient>
        <radialGradient id="pg-emit-bore" cx="50%" cy="50%" r="55%">
          <stop offset="0%" stopColor="#090B12" />
          <stop offset="72%" stopColor="#1B1F2C" />
          <stop offset="100%" stopColor="#3B384A" />
        </radialGradient>
      </defs>
      {/* Turned brass aperture nozzle */}
      <circle cx="7.5" cy="7.5" r="6.5" fill="url(#pg-emit-brass)" stroke="#4C3515" strokeWidth="0.8" />
      {/* Recessed matte black inner bore */}
      <circle cx="7.5" cy="7.5" r="4.1" fill="url(#pg-emit-bore)" stroke="#EED6A3" strokeWidth="0.55" />
      {/* 4 machined indexing studs */}
      <circle cx="7.5" cy="2.1" r="0.55" fill="#FFF1C9" />
      <circle cx="12.9" cy="7.5" r="0.55" fill="#FFF1C9" />
      <circle cx="7.5" cy="12.9" r="0.55" fill="#FFF1C9" />
      <circle cx="2.1" cy="7.5" r="0.55" fill="#FFF1C9" />
      {/* Optical sensor amber jewel center */}
      <circle cx="7.5" cy="7.5" r="1.45" fill="#F2B86B" opacity="0.92" />
      <circle cx="7.0" cy="7.0" r="0.5" fill="#FFF8E2" />
    </svg>
  );
};

export const DockBar: React.FC<DockBarProps> = ({
  t,
  locale,
  isMobile,
  mode,
  isPlaying,
  onTogglePlay,
  activeTool,
  onSelectTool,
  hasSelection,
  onDeleteSelected,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  onResetOrClear,
  onShareLink,
  shareCopied,
  showTip,
  followBall,
  followMode,
  onSetFollowMode,
  canCycleMarble,
  onCycleMarble,
  loopSong,
  onToggleLoopSong,
  onOpenGallery,
  activeBgAccentHex,
  onOpenStyleModal,
  activeStyleAccentHex,
  mobileEditTools,
  onToggleMobileEditTools,
  hudHidden = false,
  cinematicCam,
  onToggleCinematicCam,
}) => {
  const groupLabelStyle: React.CSSProperties = {
    fontSize: 9.5,
    fontWeight: 600,
    color: "#8B8B94",
    letterSpacing: "0.06em",
    textTransform: "uppercase",
    lineHeight: 1,
    paddingLeft: 3,
  };

  if (isMobile) {
    const showToolStrip = mode === "create" || mobileEditTools;
    return (
      <div className={`dock-shell hud-auto-bottom ${hudHidden ? "is-hud-hidden" : ""}`}>
        {!showToolStrip ? (
          <div className="mobile-dock-bar">
            <button
              type="button"
              onClick={onTogglePlay}
              className={`hw-btn ${isPlaying ? "is-playing" : "is-accent"}`}
              style={{
                padding: "0 11px",
                height: 40,
                fontSize: 12,
                fontWeight: 700,
                display: "flex",
                alignItems: "center",
                gap: 5,
                flexShrink: 0,
                whiteSpace: "nowrap",
              }}
            >
              <span style={{ fontSize: 10 }}>{isPlaying ? "❚❚" : "▶"}</span>
              <span>{isPlaying ? t.pause : t.play}</span>
            </button>

            <div className="mobile-dock-scroll" style={{ justifyContent: "flex-end", gap: 4 }}>
              <button
                type="button"
                onClick={() => onSetFollowMode("center")}
                className={`hw-btn ${followBall && followMode === "center" ? "is-selected" : ""}`}
                style={{
                  padding: "0 8px",
                  height: 40,
                  fontSize: 11.5,
                  fontWeight: 600,
                  whiteSpace: "nowrap",
                  color: followBall && followMode === "center" ? "#E8CFA4" : undefined,
                }}
              >
                {locale === "vi" ? "Căn giữa" : "Center"}
              </button>

              <button
                type="button"
                onClick={() => onSetFollowMode("single")}
                className={`hw-btn ${followBall && followMode === "single" ? "is-selected" : ""}`}
                style={{
                  padding: "0 8px",
                  height: 40,
                  fontSize: 11.5,
                  fontWeight: 600,
                  whiteSpace: "nowrap",
                  color: followBall && followMode === "single" ? "#E8CFA4" : undefined,
                }}
              >
                {locale === "vi" ? "1 Bóng" : "1 Ball"}
              </button>

              {followBall && followMode === "single" && canCycleMarble && (
                <button
                  type="button"
                  onClick={onCycleMarble}
                  className="hw-btn"
                  aria-label={locale === "vi" ? "Đổi bóng theo dõi" : "Switch tracked marble"}
                  style={{
                    width: 34,
                    height: 40,
                    padding: 0,
                    fontSize: 14,
                    fontWeight: 700,
                    flexShrink: 0,
                  }}
                >
                  ↻
                </button>
              )}

              {mode === "songs" && (
                <button
                  type="button"
                  onClick={onToggleLoopSong}
                  className={`hw-btn ${loopSong ? "is-selected" : ""}`}
                  style={{
                    padding: "0 8px",
                    height: 40,
                    fontSize: 11.5,
                    fontWeight: 600,
                    whiteSpace: "nowrap",
                    color: loopSong ? "#E8CFA4" : "#A1A1AA",
                  }}
                >
                  {locale === "vi"
                    ? loopSong
                      ? "Lặp: Bật"
                      : "Lặp: Tắt"
                    : loopSong
                      ? "Replay: On"
                      : "Replay: Off"}
                </button>
              )}

              <button
                type="button"
                onClick={onToggleCinematicCam}
                className={`hw-btn ${cinematicCam ? "is-selected" : ""}`}
                style={{
                  padding: "0 8px",
                  height: 40,
                  fontSize: 11.5,
                  fontWeight: 600,
                  whiteSpace: "nowrap",
                  color: cinematicCam ? "#E8CFA4" : undefined,
                }}
              >
                {locale === "vi" ? "Điện ảnh" : "Cine"}
              </button>

              <button
                type="button"
                onClick={onOpenGallery}
                className="hw-btn"
                style={{
                  padding: "0 8px",
                  height: 40,
                  fontSize: 11.5,
                  fontWeight: 600,
                  display: "flex",
                  alignItems: "center",
                  gap: 4,
                  whiteSpace: "nowrap",
                }}
              >
                <span
                  style={{
                    width: 7,
                    height: 7,
                    borderRadius: "50%",
                    backgroundColor: activeBgAccentHex,
                  }}
                />
                <span>{t.themesBtn}</span>
              </button>

              <button
                type="button"
                onClick={onOpenStyleModal}
                className="hw-btn"
                style={{
                  padding: "0 8px",
                  height: 40,
                  fontSize: 11.5,
                  fontWeight: 600,
                  display: "flex",
                  alignItems: "center",
                  gap: 4,
                  whiteSpace: "nowrap",
                }}
              >
                <span
                  style={{
                    width: 7,
                    height: 7,
                    borderRadius: "50%",
                    backgroundColor: activeStyleAccentHex,
                  }}
                />
                <span>{t.styleBtn}</span>
              </button>

              <button
                type="button"
                onClick={onToggleMobileEditTools}
                className="hw-btn"
                aria-label={locale === "vi" ? "Mở công cụ chỉnh sửa" : "Open edit tools"}
                style={{
                  width: 34,
                  height: 40,
                  padding: 0,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  flexShrink: 0,
                }}
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1">
                  <path d="M12 20h9" />
                  <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
                </svg>
              </button>
            </div>
          </div>
        ) : (
          <div className="mobile-dock-bar" style={{ maxWidth: "100%" }}>
            <button
              type="button"
              onClick={onTogglePlay}
              className={`hw-btn ${isPlaying ? "is-playing" : "is-accent"}`}
              aria-label={isPlaying ? t.pause : t.play}
              style={{
                width: 40,
                height: 40,
                padding: 0,
                fontSize: 12,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                flexShrink: 0,
              }}
            >
              {isPlaying ? "❚❚" : "▶"}
            </button>

            <div className="mobile-dock-scroll">
              {INSTRUMENT_TOOLS.map((mat) => (
                <button
                  key={mat}
                  type="button"
                  onClick={() => onSelectTool(mat)}
                  className={`hw-btn ${activeTool === mat ? "is-selected" : ""}`}
                  style={{
                    height: 38,
                    padding: "0 9px",
                    fontSize: 11.5,
                    display: "flex",
                    alignItems: "center",
                    gap: 6,
                    whiteSpace: "nowrap",
                  }}
                >
                  <MaterialSwatch material={mat} />
                  <span>{t.tools[mat]}</span>
                </button>
              ))}
              {PHYSICS_TOOLS.map((tool) => (
                <button
                  key={tool}
                  type="button"
                  onClick={() => onSelectTool(tool)}
                  className={`hw-btn ${activeTool === tool ? "is-selected" : ""}`}
                  style={{
                    height: 38,
                    padding: "0 9px",
                    fontSize: 11.5,
                    display: "flex",
                    alignItems: "center",
                    gap: 5,
                    whiteSpace: "nowrap",
                  }}
                >
                  <PhysicsGlyph tool={tool} />
                  <span>{t.tools[tool]}</span>
                </button>
              ))}
              {hasSelection && (
                <button
                  type="button"
                  onClick={onDeleteSelected}
                  className="hw-btn"
                  style={{
                    height: 38,
                    padding: "0 9px",
                    fontSize: 11.5,
                    fontWeight: 600,
                    borderColor: "var(--accent)",
                    backgroundColor: "var(--accent-tint)",
                    color: "var(--accent)",
                    whiteSpace: "nowrap",
                  }}
                >
                  {t.deleteSelected}
                </button>
              )}
              <button
                type="button"
                disabled={!canUndo}
                onClick={onUndo}
                className="hw-btn"
                style={{ height: 38, padding: "0 9px", fontSize: 11.5, opacity: canUndo ? 1 : 0.42 }}
              >
                {t.undo}
              </button>
              <button
                type="button"
                disabled={!canRedo}
                onClick={onRedo}
                className="hw-btn"
                style={{ height: 38, padding: "0 9px", fontSize: 11.5, opacity: canRedo ? 1 : 0.42 }}
              >
                {t.redo}
              </button>
              <button
                type="button"
                onClick={onResetOrClear}
                className="hw-btn"
                style={{ height: 38, padding: "0 9px", fontSize: 11.5 }}
              >
                {mode === "songs" ? t.reset : t.clear}
              </button>
            </div>

            {mode === "songs" && (
              <button
                type="button"
                onClick={onToggleMobileEditTools}
                aria-label={locale === "vi" ? "Đóng công cụ" : "Close tools"}
                className="hw-btn"
                style={{
                  width: 36,
                  height: 38,
                  padding: 0,
                  fontSize: 14,
                  fontWeight: 700,
                  flexShrink: 0,
                }}
              >
                ✕
              </button>
            )}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className={`dock-shell hud-auto-bottom ${hudHidden ? "is-hud-hidden" : ""}`}>
      {showTip && (
        <div
          className="hud-surface"
          style={{
            borderRadius: 7,
            padding: "4px 12px",
            fontSize: 12,
            color: "var(--ink-soft)",
            fontWeight: 500,
          }}
        >
          {t.dragTip}
        </div>
      )}

      <div className="dock-tray">
        {/* Play / Pause */}
        <div className="hw-tip-wrap" style={{ alignSelf: "center" }}>
          <button
            type="button"
            onClick={onTogglePlay}
            className={`hw-btn ${isPlaying ? "is-playing" : "is-accent"}`}
            style={{
              padding: "8px 16px",
              borderRadius: 7,
              fontSize: 13,
              display: "flex",
              alignItems: "center",
              gap: 6,
            }}
          >
            <span style={{ fontSize: 11 }}>{isPlaying ? "❚❚" : "▶"}</span>
            <span>{isPlaying ? t.pause : t.play}</span>
          </button>
          <span className="hw-tip">{t.tooltips.play}</span>
        </div>

        <div
          style={{
            width: 1,
            height: 28,
            backgroundColor: "rgba(255, 255, 255, 0.08)",
            alignSelf: "center",
          }}
        />

        {/* Group 1: Instrument Materials */}
        <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
          <span style={groupLabelStyle}>{t.groups.instruments}</span>
          <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
            {INSTRUMENT_TOOLS.map((mat) => {
              const isActive = activeTool === mat;
              return (
                <div key={mat} className="hw-tip-wrap">
                  <button
                    type="button"
                    onClick={() => onSelectTool(mat)}
                    className={`hw-btn ${isActive ? "is-selected" : ""}`}
                    style={{
                      padding: "5px 10px",
                      fontSize: 12.5,
                      display: "flex",
                      alignItems: "center",
                      gap: 7,
                    }}
                  >
                    <MaterialSwatch material={mat} />
                    <span>{t.tools[mat]}</span>
                  </button>
                  <span className="hw-tip">{t.tooltips[mat]}</span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Group 2: Physics Tools */}
        <div
          style={{
            width: 1,
            height: 28,
            backgroundColor: "rgba(255, 255, 255, 0.08)",
            alignSelf: "center",
          }}
        />
        <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
          <span style={groupLabelStyle}>{t.groups.physics}</span>
          <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
            {PHYSICS_TOOLS.map((tool) => {
              const isActive = activeTool === tool;
              return (
                <div key={tool} className="hw-tip-wrap">
                  <button
                    type="button"
                    onClick={() => onSelectTool(tool)}
                    className={`hw-btn ${isActive ? "is-selected" : ""}`}
                    style={{
                      padding: "5px 10px",
                      fontSize: 12.5,
                      display: "flex",
                      alignItems: "center",
                      gap: 6,
                    }}
                  >
                    <PhysicsGlyph tool={tool} />
                    <span>{t.tools[tool]}</span>
                  </button>
                  <span className="hw-tip">{t.tooltips[tool]}</span>
                </div>
              );
            })}
          </div>
        </div>

        <div
          style={{
            width: 1,
            height: 28,
            backgroundColor: "rgba(255, 255, 255, 0.08)",
            alignSelf: "center",
          }}
        />

        {/* Group 3: Studio Controls */}
        <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
          <span style={groupLabelStyle}>{t.groups.studio}</span>
          <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
            {hasSelection && (
              <div className="hw-tip-wrap">
                <button
                  type="button"
                  onClick={onDeleteSelected}
                  className="hw-btn"
                  style={{
                    borderColor: "var(--accent)",
                    backgroundColor: "var(--accent-tint)",
                    color: "var(--accent)",
                    padding: "5px 9px",
                    fontSize: 12.5,
                    fontWeight: 600,
                  }}
                >
                  {t.deleteSelected}
                </button>
                <span className="hw-tip">{t.tooltips.remove}</span>
              </div>
            )}

            <div className="hw-tip-wrap">
              <button
                type="button"
                disabled={!canUndo}
                onClick={onUndo}
                className="hw-btn"
                style={{
                  opacity: canUndo ? 1 : 0.42,
                  padding: "5px 9px",
                  fontSize: 12.5,
                }}
              >
                {t.undo}
              </button>
              <span className="hw-tip">{t.tooltips.undo}</span>
            </div>

            <div className="hw-tip-wrap">
              <button
                type="button"
                disabled={!canRedo}
                onClick={onRedo}
                className="hw-btn"
                style={{
                  opacity: canRedo ? 1 : 0.42,
                  padding: "5px 9px",
                  fontSize: 12.5,
                }}
              >
                {t.redo}
              </button>
              <span className="hw-tip">{t.tooltips.redo}</span>
            </div>

            <div className="hw-tip-wrap">
              <button
                type="button"
                onClick={onShareLink}
                className="hw-btn"
                style={{
                  backgroundColor: shareCopied ? "rgba(223, 193, 141, 0.18)" : undefined,
                  borderColor: shareCopied ? "#DFC18D" : undefined,
                  color: shareCopied ? "#FAF6EE" : "var(--ink)",
                  padding: "5px 9px",
                  fontSize: 12.5,
                  fontWeight: 600,
                }}
              >
                {shareCopied ? t.copied : t.shareLink}
              </button>
              <span className="hw-tip">{t.tooltips.share}</span>
            </div>

            <div className="hw-tip-wrap">
              <button
                type="button"
                onClick={onResetOrClear}
                className="hw-btn"
                style={{
                  padding: "5px 9px",
                  fontSize: 12.5,
                }}
              >
                {mode === "songs" ? t.reset : t.clear}
              </button>
              <span className="hw-tip">
                {mode === "songs" ? t.tooltips.reset : t.tooltips.clear}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
