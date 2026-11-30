import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { Locale, Strings } from "../i18n.ts";
import { synthEngine } from "../audio/synthEngine.ts";
import { backgroundThemeManager } from "../theme/BackgroundThemeManager.ts";
import type {
  BackdropDensityMode,
  BackgroundThemeConfig,
  BackgroundThemeId,
  GraphicsQuality,
  WorldCategory,
} from "../theme/backgroundThemes.ts";
import { drawWorldAnimated2D } from "../theme/worlds/worldPainters2d.ts";
import { drawWorldFocusWash2D } from "../theme/worlds/worldComposition.ts";
import { getWorldMechanic } from "../theme/worldMechanics.ts";

interface BackgroundGalleryModalProps {
  open: boolean;
  onClose: () => void;
  t: Strings;
  locale: Locale;
}

type CategoryFilter = "all" | "signature" | WorldCategory;

const CATEGORY_ORDER: CategoryFilter[] = [
  "all",
  "signature",
  "nature",
  "fantasy",
  "retro",
  "architecture",
  "abstract",
  "celestial",
];

export const BackgroundGalleryModal: React.FC<BackgroundGalleryModalProps> = ({
  open,
  onClose,
  t,
  locale,
}) => {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const themes = useMemo(() => backgroundThemeManager.getAllThemes(), []);

  const [appliedId, setAppliedId] = useState<BackgroundThemeId>(() =>
    backgroundThemeManager.getAppliedId()
  );
  const [previewId, setPreviewId] = useState<BackgroundThemeId | null>(() =>
    backgroundThemeManager.getPreviewId()
  );
  const [quality, setQuality] = useState<GraphicsQuality>(() =>
    backgroundThemeManager.getQuality()
  );
  const [backdropMode, setBackdropMode] = useState<BackdropDensityMode>(() =>
    backgroundThemeManager.getBackdropMode()
  );
  const [category, setCategory] = useState<CategoryFilter>("all");

  const selectedId = previewId ?? appliedId;
  const selectedTheme: BackgroundThemeConfig = useMemo(
    () => themes.find((item) => item.id === selectedId) ?? themes[0],
    [themes, selectedId]
  );

  const visibleThemes = useMemo(
    () =>
      category === "all"
        ? themes
        : category === "signature"
          ? themes.filter((item) => item.isSignature)
          : themes.filter((item) => item.category === category),
    [themes, category]
  );
  const selectedMechanic = useMemo(
    () => getWorldMechanic(selectedTheme.id),
    [selectedTheme.id]
  );

  useEffect(() => {
    return backgroundThemeManager.subscribe(() => {
      setAppliedId(backgroundThemeManager.getAppliedId());
      setPreviewId(backgroundThemeManager.getPreviewId());
      setQuality(backgroundThemeManager.getQuality());
      setBackdropMode(backgroundThemeManager.getBackdropMode());
    });
  }, []);

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open) {
      setAppliedId(backgroundThemeManager.getAppliedId());
      setPreviewId(backgroundThemeManager.getPreviewId());
      setQuality(backgroundThemeManager.getQuality());
      setBackdropMode(backgroundThemeManager.getBackdropMode());
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close("sync");
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const canvas = previewCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let rafId = 0;
    const drawPreview = (now: number) => {
      const w = canvas.width;
      const h = canvas.height;
      const backdrop = backgroundThemeManager.getBackdropCanvas2D(selectedTheme.id);
      ctx.clearRect(0, 0, w, h);
      ctx.drawImage(backdrop, 0, 0, w, h);
      drawWorldAnimated2D(ctx, w, h, selectedTheme.id, now, quality === "low");
      drawWorldFocusWash2D(ctx, w, h, selectedTheme.id, selectedTheme.id, 1, backdropMode);
      rafId = requestAnimationFrame(drawPreview);
    };

    rafId = requestAnimationFrame(drawPreview);
    return () => cancelAnimationFrame(rafId);
  }, [open, selectedTheme, quality, backdropMode]);

  const handleSelectCard = (id: BackgroundThemeId) => {
    synthEngine.unlock();
    synthEngine.playUiTick();
    backgroundThemeManager.previewTheme(id);
  };

  const handleToggleQuality = (next: GraphicsQuality) => {
    synthEngine.unlock();
    synthEngine.playUiTick();
    backgroundThemeManager.setQuality(next);
  };

  const handleToggleBackdropMode = (next: BackdropDensityMode) => {
    synthEngine.unlock();
    synthEngine.playUiTick();
    backgroundThemeManager.setBackdropMode(next);
  };

  const handleApply = () => {
    synthEngine.unlock();
    synthEngine.playUiTick();
    backgroundThemeManager.applyTheme(selectedId);
    if (dialogRef.current?.open) {
      dialogRef.current.close("apply");
    } else {
      onClose();
    }
  };

  const handleDismiss = () => {
    synthEngine.unlock();
    synthEngine.playUiTick();
    backgroundThemeManager.cancelPreview();
    if (dialogRef.current?.open) {
      dialogRef.current.close("cancel");
    } else {
      onClose();
    }
  };

  const handleDialogClose = () => {
    const dialog = dialogRef.current;
    const reason = dialog?.returnValue ?? "";
    if (dialog) dialog.returnValue = "";
    if (reason !== "apply" && reason !== "sync") {
      backgroundThemeManager.cancelPreview();
    }
    if (reason !== "sync") {
      onClose();
    }
  };

  const handleBackdropClick = (event: React.MouseEvent<HTMLDialogElement>) => {
    if ("closedBy" in HTMLDialogElement.prototype) return;
    const dialog = dialogRef.current;
    if (!dialog || event.target !== dialog) return;
    const rect = dialog.getBoundingClientRect();
    const isInDialog =
      rect.top <= event.clientY &&
      event.clientY <= rect.top + rect.height &&
      rect.left <= event.clientX &&
      event.clientX <= rect.left + rect.width;
    if (!isInDialog) {
      dialog.close("dismiss");
    }
  };

  const selectedName = locale === "vi" ? selectedTheme.nameVi : selectedTheme.nameEn;
  const selectedDesc =
    locale === "vi" ? selectedTheme.descriptionVi : selectedTheme.descriptionEn;
  const selectedMood = locale === "vi" ? selectedTheme.moodVi : selectedTheme.moodEn;
  const isSelectedApplied = selectedId === appliedId && previewId === null;

  return (
    <dialog
      ref={dialogRef}
      closedby="any"
      className="bg-gallery-dialog"
      aria-labelledby="bg-gallery-title"
      onClose={handleDialogClose}
      onClick={handleBackdropClick}
    >
      <div className="bg-gallery-shell">
        {/* Header + Hardware Quality Switch */}
        <div
          style={{
            display: "flex",
            alignItems: "flex-start",
            justifyContent: "space-between",
            gap: 12,
            padding: "14px 18px 10px",
            borderBottom: "1px solid rgba(181, 176, 189, 0.12)",
          }}
        >
          <div style={{ minWidth: 0 }}>
            <h1
              id="bg-gallery-title"
              style={{
                margin: 0,
                fontSize: 16,
                fontWeight: 600,
                letterSpacing: "0.01em",
                color: "#EAE6EE",
              }}
            >
              {t.galleryTitle}
            </h1>
            <p
              style={{
                margin: "3px 0 0",
                fontSize: 11.5,
                lineHeight: 1.4,
                color: "#9A93B0",
              }}
            >
              {t.gallerySubtitle}
            </p>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 6, flexShrink: 0, flexWrap: "wrap", justifyContent: "flex-end" }}>
            {/* Quick Focus (default) vs Scenic stage detail switch */}
            <div
              role="group"
              aria-label={t.galleryBackdropLabel}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 2,
                padding: 2,
                borderRadius: 8,
                background: "rgba(15, 18, 30, 0.72)",
                border: "1px solid rgba(181, 176, 189, 0.16)",
              }}
            >
              {(["focus", "scenic"] as BackdropDensityMode[]).map((mode) => {
                const active = backdropMode === mode;
                return (
                  <button
                    key={mode}
                    type="button"
                    aria-pressed={active}
                    onClick={() => handleToggleBackdropMode(mode)}
                    style={{
                      border: "none",
                      borderRadius: 6,
                      padding: "4px 8px",
                      fontSize: 10.5,
                      fontWeight: 600,
                      cursor: "pointer",
                      background: active ? "rgba(197, 167, 124, 0.24)" : "transparent",
                      color: active ? "#F3E4CA" : "#89819F",
                    }}
                  >
                    {mode === "focus" ? t.galleryBackdropFocus : t.galleryBackdropScenic}
                  </button>
                );
              })}
            </div>

            {/* Quality tier switch for weaker computers */}
            <div
              role="group"
              aria-label={t.galleryQualityLabel}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 2,
                padding: 2,
                borderRadius: 8,
                background: "rgba(15, 18, 30, 0.72)",
                border: "1px solid rgba(181, 176, 189, 0.16)",
              }}
            >
              {(["high", "low"] as GraphicsQuality[]).map((q) => {
                const active = quality === q;
                return (
                  <button
                    key={q}
                    type="button"
                    aria-pressed={active}
                    onClick={() => handleToggleQuality(q)}
                    style={{
                      border: "none",
                      borderRadius: 6,
                      padding: "4px 8px",
                      fontSize: 10.5,
                      fontWeight: 600,
                      cursor: "pointer",
                      background: active ? "rgba(197, 167, 124, 0.24)" : "transparent",
                      color: active ? "#F3E4CA" : "#89819F",
                    }}
                  >
                    {q === "high" ? t.galleryQualityHigh : t.galleryQualityLite}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={handleDismiss}
              aria-label={t.galleryClose}
              className="hw-btn"
              style={{
                width: 30,
                height: 30,
                padding: 0,
                display: "grid",
                placeItems: "center",
                fontSize: 14,
              }}
            >
              ✕
            </button>
          </div>
        </div>

        {/* Category Exhibition Tabs */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 5,
            padding: "9px 18px",
            borderBottom: "1px solid rgba(181, 176, 189, 0.1)",
            overflowX: "auto",
            flexShrink: 0,
          }}
        >
          {CATEGORY_ORDER.map((cat) => {
            const active = category === cat;
            return (
              <button
                key={cat}
                type="button"
                aria-pressed={active}
                onClick={() => setCategory(cat)}
                style={{
                  borderRadius: 999,
                  padding: "4px 10px",
                  fontSize: 11,
                  fontWeight: 600,
                  cursor: "pointer",
                  whiteSpace: "nowrap",
                  background: active
                    ? "rgba(212, 206, 209, 0.16)"
                    : "rgba(25, 30, 48, 0.55)",
                  border: active
                    ? `1px solid ${selectedTheme.accentHex}AA`
                    : "1px solid rgba(181, 176, 189, 0.14)",
                  color: active ? "#F2EEF6" : "#9A93B0",
                }}
              >
                {t.galleryCategories[cat]}
              </button>
            );
          })}
        </div>

        {/* Body */}
        <div
          style={{
            flex: 1,
            minHeight: 0,
            overflowY: "auto",
            padding: "12px 18px",
            display: "flex",
            flexDirection: "column",
            gap: 12,
          }}
        >
          {/* Large Live Exhibition Hero Preview */}
          <div
            style={{
              borderRadius: 12,
              overflow: "hidden",
              border: "1px solid rgba(181, 176, 189, 0.22)",
              background: "#111522",
              flexShrink: 0,
            }}
          >
            <div style={{ position: "relative", height: 152 }}>
              <canvas
                ref={previewCanvasRef}
                width={500}
                height={152}
                style={{
                  width: "100%",
                  height: "100%",
                  display: "block",
                }}
              />
              <div
                style={{
                  position: "absolute",
                  inset: 0,
                  background:
                    "linear-gradient(180deg, rgba(14,17,28,0.12) 0%, rgba(14,17,28,0.16) 40%, rgba(14,17,28,0.94) 100%)",
                  pointerEvents: "none",
                }}
              />

              {/* Status & Category Mood Pills */}
              <div
                style={{
                  position: "absolute",
                  top: 10,
                  left: 10,
                  display: "flex",
                  alignItems: "center",
                  gap: 6,
                }}
              >
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 5,
                    padding: "3px 9px",
                    borderRadius: 999,
                    background: "rgba(15, 18, 30, 0.78)",
                    backdropFilter: "blur(8px)",
                    border: `1px solid ${selectedTheme.accentHex}77`,
                    fontSize: 10.5,
                    fontWeight: 600,
                    color: "#EAE6EE",
                  }}
                >
                  <span
                    style={{
                      width: 6,
                      height: 6,
                      borderRadius: 999,
                      backgroundColor: selectedTheme.accentHex,
                    }}
                  />
                  <span>
                    {selectedId === appliedId ? t.galleryActiveBadge : t.galleryPreviewBadge}
                  </span>
                </div>
                <span
                  style={{
                    padding: "3px 8px",
                    borderRadius: 999,
                    background: "rgba(15, 18, 30, 0.72)",
                    border: "1px solid rgba(181, 176, 189, 0.16)",
                    fontSize: 10,
                    fontWeight: 600,
                    color: "#CFC8D8",
                  }}
                >
                  {selectedMood}
                </span>
              </div>

              {/* Palette Swatches */}
              <div
                style={{
                  position: "absolute",
                  top: 10,
                  right: 10,
                  display: "flex",
                  alignItems: "center",
                  gap: 4,
                  padding: "4px 7px",
                  borderRadius: 999,
                  background: "rgba(15, 18, 30, 0.78)",
                  backdropFilter: "blur(8px)",
                  border: "1px solid rgba(181, 176, 189, 0.18)",
                }}
              >
                {selectedTheme.swatches.map((hex, i) => (
                  <span
                    key={`${selectedTheme.id}-sw-${i}`}
                    style={{
                      width: 10,
                      height: 10,
                      borderRadius: 999,
                      backgroundColor: hex,
                      border: "1px solid rgba(255,255,255,0.28)",
                    }}
                  />
                ))}
              </div>

              {/* Overlay Title + Tagline + Description */}
              <div style={{ position: "absolute", left: 12, right: 12, bottom: 10 }}>
                <div
                  style={{
                    display: "flex",
                    alignItems: "baseline",
                    justifyContent: "space-between",
                    gap: 8,
                  }}
                >
                  <span style={{ fontSize: 15, fontWeight: 600, color: "#F2EEF6" }}>
                    {selectedTheme.number}. {selectedName}
                  </span>
                  <span style={{ fontSize: 11, color: selectedTheme.accentHex, fontWeight: 600 }}>
                    {locale === "vi" ? selectedTheme.taglineVi : selectedTheme.taglineEn}
                  </span>
                </div>
                <p
                  style={{
                    margin: "3px 0 0",
                    fontSize: 11.5,
                    lineHeight: 1.38,
                    color: "#CCC6D6",
                  }}
                >
                  {selectedDesc}
                </p>
              </div>
            </div>

            {/* Unique World Mechanics Summary Row */}
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
                gap: 8,
                padding: "8px 12px",
                borderTop: "1px solid rgba(181, 176, 189, 0.12)",
                background: "rgba(18, 22, 38, 0.92)",
              }}
            >
              <div>
                <div
                  style={{
                    fontSize: 9.5,
                    textTransform: "uppercase",
                    letterSpacing: "0.06em",
                    color: selectedTheme.accentHex,
                    fontWeight: 700,
                  }}
                >
                  {t.galleryMechanicEnv}
                </div>
                <div style={{ fontSize: 10.5, color: "#D7D2E0", marginTop: 2, lineHeight: 1.3 }}>
                  {locale === "vi"
                    ? selectedMechanic.envInteractionVi
                    : selectedMechanic.envInteractionEn}
                </div>
              </div>
              <div>
                <div
                  style={{
                    fontSize: 9.5,
                    textTransform: "uppercase",
                    letterSpacing: "0.06em",
                    color: selectedTheme.accentHex,
                    fontWeight: 700,
                  }}
                >
                  {t.galleryMechanicMusic}
                </div>
                <div style={{ fontSize: 10.5, color: "#D7D2E0", marginTop: 2, lineHeight: 1.3 }}>
                  {locale === "vi"
                    ? selectedMechanic.musicalIdentityVi
                    : selectedMechanic.musicalIdentityEn}
                </div>
              </div>
              <div>
                <div
                  style={{
                    fontSize: 9.5,
                    textTransform: "uppercase",
                    letterSpacing: "0.06em",
                    color: selectedTheme.accentHex,
                    fontWeight: 700,
                  }}
                >
                  {t.galleryMechanicPhysics}
                </div>
                <div style={{ fontSize: 10.5, color: "#D7D2E0", marginTop: 2, lineHeight: 1.3 }}>
                  {locale === "vi"
                    ? selectedMechanic.physicsSummaryVi
                    : selectedMechanic.physicsSummaryEn}
                </div>
              </div>
            </div>
          </div>

          {/* Curated World Cards Grid */}
          <div className="bg-gallery-grid">
            {visibleThemes.map((theme) => {
              const thumbUrl = open
                ? backgroundThemeManager.getThumbnailDataUrl(theme.id)
                : "";
              const isSelected = theme.id === selectedId;
              const isApplied = theme.id === appliedId;
              const title = locale === "vi" ? theme.nameVi : theme.nameEn;
              const tagline = locale === "vi" ? theme.taglineVi : theme.taglineEn;
              const catLabel = t.galleryCategories[theme.category];

              return (
                <button
                  key={theme.id}
                  type="button"
                  onClick={() => handleSelectCard(theme.id)}
                  aria-pressed={isSelected}
                  style={{
                    textAlign: "left",
                    padding: 0,
                    borderRadius: 11,
                    overflow: "hidden",
                    cursor: "pointer",
                    background: isSelected
                      ? "rgba(41, 47, 71, 0.92)"
                      : "rgba(25, 30, 48, 0.68)",
                    border: isSelected
                      ? `1.6px solid ${theme.accentHex}`
                      : "1px solid rgba(181, 176, 189, 0.14)",
                    boxShadow: isSelected
                      ? `0 0 0 1px ${theme.accentHex}44, 0 10px 22px rgba(8, 10, 18, 0.48)`
                      : "none",
                    transition: "border-color 0.16s ease, background 0.16s ease",
                  }}
                >
                  <div style={{ position: "relative", height: 92, background: "#111522" }}>
                    {thumbUrl && (
                      <img
                        src={thumbUrl}
                        alt={title}
                        style={{
                          width: "100%",
                          height: "100%",
                          objectFit: "cover",
                          display: "block",
                        }}
                      />
                    )}
                    <span
                      style={{
                        position: "absolute",
                        top: 6,
                        left: 6,
                        padding: "2px 6px",
                        borderRadius: 6,
                        background: "rgba(15, 18, 30, 0.78)",
                        fontSize: 9.5,
                        fontWeight: 600,
                        color: "#D4CED1",
                      }}
                    >
                      {theme.number} · {catLabel}
                    </span>
                    {isApplied ? (
                      <span
                        style={{
                          position: "absolute",
                          top: 6,
                          right: 6,
                          padding: "2px 7px",
                          borderRadius: 999,
                          background: "rgba(15, 18, 30, 0.86)",
                          border: `1px solid ${theme.accentHex}99`,
                          fontSize: 9.5,
                          fontWeight: 600,
                          color: "#F2EEF6",
                        }}
                      >
                        ✓ {t.galleryActiveBadge}
                      </span>
                    ) : theme.isSignature ? (
                      <span
                        style={{
                          position: "absolute",
                          top: 6,
                          right: 6,
                          padding: "2px 6px",
                          borderRadius: 6,
                          background: "rgba(15, 18, 30, 0.82)",
                          border: `1px solid ${theme.accentHex}88`,
                          fontSize: 9,
                          fontWeight: 700,
                          color: theme.accentHex,
                        }}
                      >
                        ✦ {t.galleryInteractiveBadge}
                      </span>
                    ) : null}
                  </div>
                  <div style={{ padding: "8px 10px 9px" }}>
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
                          fontSize: 12.5,
                          fontWeight: 600,
                          color: "#EDE9F2",
                          whiteSpace: "nowrap",
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                        }}
                      >
                        {title}
                      </span>
                      <span
                        style={{
                          width: 8,
                          height: 8,
                          borderRadius: 999,
                          backgroundColor: theme.accentHex,
                          flexShrink: 0,
                        }}
                      />
                    </div>
                    <div
                      style={{
                        marginTop: 2,
                        fontSize: 10.5,
                        color: "#9A93B0",
                        whiteSpace: "nowrap",
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                      }}
                    >
                      {tagline}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Footer */}
        <div
          style={{
            padding: "11px 18px 13px",
            borderTop: "1px solid rgba(181, 176, 189, 0.12)",
            background: "rgba(16, 19, 32, 0.78)",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 10,
          }}
        >
          <div
            style={{
              fontSize: 11,
              color: previewId && previewId !== appliedId ? "#E4C08A" : "#8899AE",
              display: "flex",
              alignItems: "center",
              gap: 6,
            }}
          >
            <span
              style={{
                width: 6,
                height: 6,
                borderRadius: 999,
                backgroundColor:
                  previewId && previewId !== appliedId ? "#E4C08A" : "#71849A",
                flexShrink: 0,
              }}
            />
            <span>
              {previewId && previewId !== appliedId
                ? t.galleryRestoreHint
                : t.galleryLiveHint}
            </span>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 8, flexShrink: 0 }}>
            <button
              type="button"
              onClick={handleDismiss}
              className="hw-btn"
              style={{ padding: "7px 14px", fontSize: 12.5, fontWeight: 500 }}
            >
              {t.galleryClose}
            </button>
            <button
              type="button"
              onClick={handleApply}
              className={`hw-btn ${isSelectedApplied ? "" : "is-accent"}`}
              style={{ padding: "7px 16px", fontSize: 12.5, fontWeight: 600 }}
            >
              {isSelectedApplied ? t.galleryApplied : t.galleryApply}
            </button>
          </div>
        </div>
      </div>
    </dialog>
  );
};
