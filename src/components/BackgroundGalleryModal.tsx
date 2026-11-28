import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { Locale, Strings } from "../i18n.ts";
import { synthEngine } from "../audio/synthEngine.ts";
import { backgroundThemeManager } from "../theme/BackgroundThemeManager.ts";
import type { BackgroundThemeConfig, BackgroundThemeId } from "../theme/backgroundThemes.ts";

interface BackgroundGalleryModalProps {
  open: boolean;
  onClose: () => void;
  t: Strings;
  locale: Locale;
}

interface PreviewParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  phase: number;
}

function createPreviewParticles(count: number): PreviewParticle[] {
  const out: PreviewParticle[] = [];
  for (let i = 0; i < count; i++) {
    out.push({
      x: ((i * 73) % 100) / 100,
      y: ((i * 41) % 100) / 100,
      vx: (((i % 5) - 2) * 0.012),
      vy: 0.015 + (i % 4) * 0.008,
      size: 1.1 + (i % 3) * 0.55,
      phase: i * 0.9,
    });
  }
  return out;
}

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

  const selectedId = previewId ?? appliedId;
  const selectedTheme: BackgroundThemeConfig = useMemo(
    () => themes.find((item) => item.id === selectedId) ?? themes[0],
    [themes, selectedId]
  );

  useEffect(() => {
    return backgroundThemeManager.subscribe(() => {
      setAppliedId(backgroundThemeManager.getAppliedId());
      setPreviewId(backgroundThemeManager.getPreviewId());
    });
  }, []);

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open) {
      setAppliedId(backgroundThemeManager.getAppliedId());
      setPreviewId(backgroundThemeManager.getPreviewId());
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close("sync");
    }
  }, [open]);

  // Animate the hero preview canvas for the currently highlighted/previewed theme
  useEffect(() => {
    if (!open) return;
    const canvas = previewCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const particles = createPreviewParticles(24);
    let rafId = 0;
    let lastTime = performance.now();

    const drawPreview = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      const w = canvas.width;
      const h = canvas.height;
      const backdrop = backgroundThemeManager.getBackdropCanvas2D(selectedTheme.id);
      ctx.clearRect(0, 0, w, h);
      ctx.drawImage(backdrop, 0, 0, w, h);

      // Subtle animated glow pool
      const tSec = now * 0.001 * selectedTheme.driftSpeed;
      const pool = selectedTheme.ambientPools[0];
      if (pool) {
        const px = w * (pool.nx + Math.sin(tSec * 0.45) * 0.04 * selectedTheme.driftAmpMultiplier);
        const py = h * (pool.ny + Math.cos(tSec * 0.38) * 0.03 * selectedTheme.driftAmpMultiplier);
        const rad = Math.max(w, h) * 0.48;
        const grad = ctx.createRadialGradient(px, py, 0, px, py, rad);
        grad.addColorStop(0, `rgba(${pool.rgb}, ${Math.min(0.32, pool.alpha * 1.45)})`);
        grad.addColorStop(1, `rgba(${pool.rgb}, 0)`);
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, w, h);
      }

      // Theme-matched ambient particles inside preview card
      const mode = selectedTheme.particles.mode;
      const rgb = selectedTheme.particles.primaryRgb;
      const alphaBase = Math.min(0.45, selectedTheme.particles.opacity2d * 1.35);

      ctx.save();
      for (const p of particles) {
        if (mode === "rain") {
          p.x = (p.x - dt * 0.03 + 1) % 1;
          p.y = (p.y + dt * 0.42) % 1;
          ctx.strokeStyle = `rgba(${rgb}, ${alphaBase * 0.9})`;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(p.x * w, p.y * h);
          ctx.lineTo(p.x * w - 3, p.y * h + 11);
          ctx.stroke();
        } else if (mode === "bubbles") {
          p.x = (p.x + Math.sin(tSec + p.phase) * dt * 0.01 + 1) % 1;
          p.y = (p.y - dt * 0.045 + 1) % 1;
          ctx.strokeStyle = `rgba(${rgb}, ${alphaBase * 0.85})`;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.arc(p.x * w, p.y * h, p.size * 1.5, 0, Math.PI * 2);
          ctx.stroke();
        } else if (mode === "fireflies") {
          p.x = (p.x + Math.cos(tSec * 0.7 + p.phase) * dt * 0.015 + 1) % 1;
          p.y = (p.y + Math.sin(tSec * 0.6 + p.phase) * dt * 0.015 + 1) % 1;
          const pulse = 0.45 + 0.55 * Math.sin(tSec * 2.2 + p.phase);
          ctx.fillStyle = `rgba(${rgb}, ${alphaBase * pulse * 1.2})`;
          ctx.beginPath();
          ctx.arc(p.x * w, p.y * h, p.size * 1.25, 0, Math.PI * 2);
          ctx.fill();
        } else {
          const driftX = mode === "cloud_wind" ? 0.032 : 0.008;
          p.x = (p.x + dt * driftX + 1) % 1;
          p.y = (p.y - dt * p.vy * 0.28 + 1) % 1;
          const fade = mode === "minimal" ? 0.4 : 0.85;
          ctx.fillStyle = `rgba(${rgb}, ${alphaBase * fade})`;
          ctx.beginPath();
          ctx.arc(p.x * w, p.y * h, p.size, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();

      rafId = requestAnimationFrame(drawPreview);
    };

    rafId = requestAnimationFrame(drawPreview);
    return () => cancelAnimationFrame(rafId);
  }, [open, selectedTheme]);

  const handleSelectCard = (id: BackgroundThemeId) => {
    synthEngine.unlock();
    synthEngine.playUiTick();
    backgroundThemeManager.previewTheme(id);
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

  // Light-dismiss fallback for browsers without native closedby="any"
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
  const selectedDesc = locale === "vi" ? selectedTheme.descriptionVi : selectedTheme.descriptionEn;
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
        {/* Header */}
        <div
          style={{
            display: "flex",
            alignItems: "flex-start",
            justifyContent: "space-between",
            gap: 12,
            padding: "16px 18px 12px",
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
                color: "#D4CED1",
              }}
            >
              {t.galleryTitle}
            </h1>
            <p
              style={{
                margin: "4px 0 0",
                fontSize: 12,
                lineHeight: 1.45,
                color: "#89819F",
              }}
            >
              {t.gallerySubtitle}
            </p>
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
              flexShrink: 0,
            }}
          >
            ✕
          </button>
        </div>

        {/* Body */}
        <div
          style={{
            flex: 1,
            minHeight: 0,
            overflowY: "auto",
            padding: "14px 18px",
            display: "flex",
            flexDirection: "column",
            gap: 14,
          }}
        >
          {/* Large Live Hero Preview */}
          <div
            style={{
              borderRadius: 12,
              overflow: "hidden",
              border: "1px solid rgba(181, 176, 189, 0.2)",
              background: "#111522",
              flexShrink: 0,
            }}
          >
            <div style={{ position: "relative", height: 146 }}>
              <canvas
                ref={previewCanvasRef}
                width={420}
                height={146}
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
                    "linear-gradient(180deg, rgba(17,21,34,0.12) 0%, rgba(17,21,34,0.08) 55%, rgba(17,21,34,0.86) 100%)",
                  pointerEvents: "none",
                }}
              />
              {/* Status Badge */}
              <div
                style={{
                  position: "absolute",
                  top: 10,
                  left: 10,
                  display: "flex",
                  alignItems: "center",
                  gap: 6,
                  padding: "3px 9px",
                  borderRadius: 999,
                  background: "rgba(17, 21, 34, 0.72)",
                  backdropFilter: "blur(8px)",
                  border: `1px solid ${selectedTheme.accentHex}66`,
                  fontSize: 10.5,
                  fontWeight: 600,
                  color: "#D4CED1",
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
                  background: "rgba(17, 21, 34, 0.72)",
                  backdropFilter: "blur(8px)",
                  border: "1px solid rgba(181, 176, 189, 0.16)",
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
                      border: "1px solid rgba(255,255,255,0.22)",
                    }}
                  />
                ))}
              </div>

              {/* Preview Title Overlay */}
              <div
                style={{
                  position: "absolute",
                  left: 12,
                  right: 12,
                  bottom: 10,
                }}
              >
                <div
                  style={{
                    display: "flex",
                    alignItems: "baseline",
                    justifyContent: "space-between",
                    gap: 8,
                  }}
                >
                  <span
                    style={{
                      fontSize: 15,
                      fontWeight: 600,
                      color: "#D4CED1",
                      letterSpacing: "0.01em",
                    }}
                  >
                    {selectedTheme.number}. {selectedName}
                  </span>
                  <span
                    style={{
                      fontSize: 11,
                      color: selectedTheme.accentHex,
                      fontWeight: 500,
                    }}
                  >
                    {locale === "vi" ? selectedTheme.taglineVi : selectedTheme.taglineEn}
                  </span>
                </div>
                <p
                  style={{
                    margin: "3px 0 0",
                    fontSize: 11.5,
                    lineHeight: 1.4,
                    color: "#B5B0BD",
                  }}
                >
                  {selectedDesc}
                </p>
              </div>
            </div>
          </div>

          {/* Theme Cards Grid */}
          <div className="bg-gallery-grid">
            {themes.map((theme) => {
              const thumbUrl = open
                ? backgroundThemeManager.getThumbnailDataUrl(theme.id)
                : "";
              const isSelected = theme.id === selectedId;
              const isApplied = theme.id === appliedId;
              const title = locale === "vi" ? theme.nameVi : theme.nameEn;
              const tagline = locale === "vi" ? theme.taglineVi : theme.taglineEn;

              return (
                <button
                  key={theme.id}
                  type="button"
                  onClick={() => handleSelectCard(theme.id)}
                  aria-pressed={isSelected}
                  style={{
                    textAlign: "left",
                    padding: 0,
                    borderRadius: 10,
                    overflow: "hidden",
                    cursor: "pointer",
                    background: isSelected
                      ? "rgba(41, 47, 71, 0.9)"
                      : "rgba(25, 30, 48, 0.65)",
                    border: isSelected
                      ? `1.5px solid ${theme.accentHex}`
                      : "1px solid rgba(181, 176, 189, 0.14)",
                    boxShadow: isSelected
                      ? `0 0 0 1px ${theme.accentHex}33, 0 8px 20px rgba(8, 10, 18, 0.45)`
                      : "none",
                    transition: "border-color 0.18s ease, background 0.18s ease, transform 0.15s ease",
                  }}
                >
                  <div style={{ position: "relative", height: 76, background: "#111522" }}>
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
                        padding: "1px 6px",
                        borderRadius: 6,
                        background: "rgba(17, 21, 34, 0.72)",
                        fontSize: 10,
                        fontWeight: 600,
                        color: "#B5B0BD",
                      }}
                    >
                      {theme.number}
                    </span>
                    {isApplied && (
                      <span
                        style={{
                          position: "absolute",
                          top: 6,
                          right: 6,
                          padding: "2px 6px",
                          borderRadius: 999,
                          background: "rgba(17, 21, 34, 0.84)",
                          border: `1px solid ${theme.accentHex}88`,
                          fontSize: 9.5,
                          fontWeight: 600,
                          color: "#D4CED1",
                        }}
                      >
                        ✓ {t.galleryActiveBadge}
                      </span>
                    )}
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
                          color: "#D4CED1",
                          whiteSpace: "nowrap",
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                        }}
                      >
                        {title}
                      </span>
                      <span
                        style={{
                          width: 7,
                          height: 7,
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
                        color: "#89819F",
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
            padding: "12px 18px 14px",
            borderTop: "1px solid rgba(181, 176, 189, 0.12)",
            background: "rgba(17, 21, 34, 0.72)",
            display: "flex",
            flexDirection: "column",
            gap: 10,
          }}
        >
          <div
            style={{
              fontSize: 11,
              color: previewId && previewId !== appliedId ? "#C5A77C" : "#71849A",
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
                  previewId && previewId !== appliedId ? "#C5A77C" : "#71849A",
              }}
            />
            <span>
              {previewId && previewId !== appliedId
                ? t.galleryRestoreHint
                : t.galleryLiveHint}
            </span>
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "flex-end",
              gap: 8,
            }}
          >
            <button
              type="button"
              onClick={handleDismiss}
              className="hw-btn"
              style={{
                padding: "7px 14px",
                fontSize: 12.5,
                fontWeight: 500,
              }}
            >
              {t.galleryClose}
            </button>
            <button
              type="button"
              onClick={handleApply}
              className={`hw-btn ${isSelectedApplied ? "" : "is-accent"}`}
              style={{
                padding: "7px 16px",
                fontSize: 12.5,
                fontWeight: 600,
              }}
            >
              {isSelectedApplied ? t.galleryApplied : t.galleryApply}
            </button>
          </div>
        </div>
      </div>
    </dialog>
  );
};
