import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { Locale, Strings } from "../i18n.ts";
import { synthEngine } from "../audio/synthEngine.ts";
import {
  drawIridescentPrism,
  drawOrganicBumper,
  drawOrganicInstrumentBar,
  drawPremiumMarble,
} from "../engine/materialsRenderer.ts";
import { backgroundThemeManager } from "../theme/BackgroundThemeManager.ts";
import {
  BALL_STYLE_OPTIONS,
  BAR_SHAPE_OPTIONS,
  BAR_STYLE_OPTIONS,
  HARDWARE_STYLE_OPTIONS,
  IMPACT_STYLE_OPTIONS,
  STYLE_COLLECTIONS,
  TRAIL_STYLE_OPTIONS,
  findMatchingCollectionId,
  getStyledBarTone,
  instrumentStyleManager,
  type BarShapeId,
  type InstrumentStyleSelection,
  type StyleOptionMeta,
} from "../theme/instrumentStyles.ts";

interface InstrumentStyleModalProps {
  open: boolean;
  onClose: () => void;
  t: Strings;
  locale: Locale;
}

type StudioTabId =
  | "collections"
  | "barShapes"
  | "bars"
  | "balls"
  | "trails"
  | "impacts"
  | "hardware";

const TAB_ORDER: StudioTabId[] = [
  "collections",
  "barShapes",
  "bars",
  "balls",
  "trails",
  "impacts",
  "hardware",
];

function selectionsEqual(a: InstrumentStyleSelection, b: InstrumentStyleSelection): boolean {
  return (
    a.barShape === b.barShape &&
    a.barStyle === b.barStyle &&
    a.ballStyle === b.ballStyle &&
    a.trailStyle === b.trailStyle &&
    a.impactStyle === b.impactStyle &&
    a.hardwareStyle === b.hardwareStyle
  );
}

const ShapeSilhouetteGlyph: React.FC<{ shape: BarShapeId; accent: string }> = ({
  shape,
  accent,
}) => (
  <svg
    width="52"
    height="22"
    viewBox="0 0 52 22"
    fill="none"
    aria-hidden="true"
    style={{ flexShrink: 0 }}
  >
    {shape === "instrument_auto" && (
      <>
        <rect x="4" y="4" width="12" height="14" rx="1.5" fill="#EAE7E0" stroke="#4A463F" strokeWidth="0.9" />
        <line x1="4" y1="11" x2="16" y2="11" stroke="#4A463F" strokeWidth="0.8" />
        <rect x="19" y="5" width="13" height="12" rx="1.5" fill={accent} stroke="#3B2416" strokeWidth="0.9" />
        <ellipse cx="42" cy="11" rx="6.5" ry="4.5" fill="#C89A56" stroke="#5A421E" strokeWidth="0.9" />
      </>
    )}
    {shape === "wall_shelf" && (
      <>
        <circle cx="44" cy="14" r="3" fill="#23293E" stroke="#DFB972" strokeWidth="1" />
        <line x1="43" y1="14" x2="7" y2="17.5" stroke="#1E2436" strokeWidth="2.4" strokeLinecap="round" />
        <line x1="31" y1="15" x2="31" y2="9.5" stroke="#DFB972" strokeWidth="1.6" strokeLinecap="round" />
        <line x1="15" y1="16.5" x2="15" y2="10.5" stroke="#DFB972" strokeWidth="1.6" strokeLinecap="round" />
        <path d="M6 7.5 Q22 4.5 39 6.5 L37 10.5 Q22 9 8 11.5 Z" fill={accent} fillOpacity="0.92" stroke="#181D2B" strokeWidth="1" />
        <circle cx="15" cy="9" r="1.1" fill="#DFB972" />
        <circle cx="31" cy="8" r="1.1" fill="#DFB972" />
      </>
    )}
    {shape === "piano_key" && (
      <>
        <rect x="7" y="10" width="38" height="6" rx="1.2" fill="#23293E" stroke="#5A6484" strokeWidth="0.8" />
        <rect x="4" y="4" width="44" height="7" rx="1.4" fill={accent} fillOpacity="0.92" />
        <rect x="6" y="10.2" width="40" height="1.4" rx="0.6" fill="#FFFFFF" fillOpacity="0.65" />
      </>
    )}
    {shape === "neon_plinth" && (
      <>
        <rect x="4" y="5" width="44" height="11" rx="2" fill="#1C2236" stroke="#4D587A" strokeWidth="1" />
        <rect x="10" y="8" width="32" height="5" rx="1.2" fill={accent} />
        <rect x="12" y="9.6" width="28" height="1.8" rx="0.8" fill="#FFFFFF" fillOpacity="0.82" />
      </>
    )}
    {shape === "resonator_xylo" && (
      <>
        <rect x="4" y="3.5" width="44" height="5" rx="1.4" fill={accent} fillOpacity="0.9" />
        <rect x="11" y="9.5" width="3.5" height="10.5" rx="1" fill="#DFB972" />
        <rect x="18" y="9.5" width="3.5" height="9.2" rx="1" fill="#DFB972" />
        <rect x="25" y="9.5" width="3.5" height="8" rx="1" fill="#DFB972" />
        <rect x="32" y="9.5" width="3.5" height="6.8" rx="1" fill="#DFB972" />
        <rect x="39" y="9.5" width="3.5" height="5.8" rx="1" fill="#DFB972" />
      </>
    )}
    {shape === "crystal_prism" && (
      <>
        <path d="M7 5H45L45 9.5L40 15H12L7 9.5V5Z" fill={accent} fillOpacity="0.86" />
        <rect x="4" y="4.5" width="3.5" height="10.5" rx="1" fill="#DFB972" />
        <rect x="44.5" y="4.5" width="3.5" height="10.5" rx="1" fill="#DFB972" />
      </>
    )}
    {shape === "slender_bar" && (
      <>
        <rect x="6" y="7.5" width="40" height="5" rx="2.5" fill={accent} fillOpacity="0.9" />
        <circle cx="8" cy="10" r="2.6" fill="#DFB972" />
        <circle cx="44" cy="10" r="2.6" fill="#DFB972" />
      </>
    )}
  </svg>
);

export const InstrumentStyleModal: React.FC<InstrumentStyleModalProps> = ({
  open,
  onClose,
  t,
  locale,
}) => {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const [tab, setTab] = useState<StudioTabId>("collections");
  const [applied, setApplied] = useState<InstrumentStyleSelection>(() =>
    instrumentStyleManager.getApplied()
  );
  const [preview, setPreview] = useState<InstrumentStyleSelection | null>(() =>
    instrumentStyleManager.getPreview()
  );

  const activeSelection = preview ?? applied;
  const activeAccentHex = useMemo(() => {
    const opt = BAR_STYLE_OPTIONS.find((o) => o.id === activeSelection.barStyle);
    return opt?.accentHex ?? "#9F7EF2";
  }, [activeSelection.barStyle]);

  const matchedCollectionId = useMemo(
    () => findMatchingCollectionId(activeSelection),
    [activeSelection]
  );

  const hasUnappliedChanges = useMemo(
    () => preview !== null && !selectionsEqual(preview, applied),
    [preview, applied]
  );

  useEffect(() => {
    return instrumentStyleManager.subscribe(() => {
      setApplied(instrumentStyleManager.getApplied());
      setPreview(instrumentStyleManager.getPreview());
    });
  }, []);

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open) {
      setApplied(instrumentStyleManager.getApplied());
      setPreview(instrumentStyleManager.getPreview());
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close("sync");
    }
  }, [open]);

  // Animated miniature instrument workbench preview inside the modal
  useEffect(() => {
    if (!open) return;
    const canvas = previewCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let rafId = 0;
    const startMs = performance.now();

    const drawFrame = (now: number) => {
      const w = canvas.width;
      const h = canvas.height;
      const elapsed = (now - startMs) * 0.001;
      const cycle = elapsed % 2.1;
      const u = cycle / 2.1; // 0..1 bounce arc

      // Dark studio architectural backdrop
      const bg = ctx.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, "#101013");
      bg.addColorStop(0.55, "#141A2E");
      bg.addColorStop(1, "#0C101D");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // Subtle architectural softbox reflection band
      const soft = ctx.createRadialGradient(w * 0.5, 16, 12, w * 0.5, 58, w * 0.45);
      soft.addColorStop(0, "rgba(220, 232, 255, 0.11)");
      soft.addColorStop(1, "rgba(14, 14, 17, 0)");
      ctx.fillStyle = soft;
      ctx.fillRect(0, 0, w, h);

      // Impact happens at u = 0.5 on center bar
      const impactAge = u >= 0.5 ? (u - 0.5) * 2.1 : 99;
      const hitGlow = impactAge < 0.78 ? Math.max(0, 1 - impactAge / 0.78) : 0;
      const flexAmt =
        impactAge < 0.55
          ? Math.sin(impactAge * 24) * Math.exp(-impactAge * 5.8) * 6.5
          : 0;

      // Dynamic background wall light spill illuminating the studio backdrop on hit
      if (hitGlow > 0.02) {
        const heroTone = getStyledBarTone("prev_bar_1", "marimba", activeSelection.barStyle);
        const bgSpill = ctx.createRadialGradient(
          w * 0.5,
          92,
          6,
          w * 0.5,
          92,
          w * 0.44
        );
        bgSpill.addColorStop(0, `rgba(${heroTone.rgb}, ${(hitGlow * 0.28).toFixed(3)})`);
        bgSpill.addColorStop(0.48, `rgba(${heroTone.rgb}, ${(hitGlow * 0.12).toFixed(3)})`);
        bgSpill.addColorStop(1, `rgba(${heroTone.rgb}, 0)`);
        ctx.fillStyle = bgSpill;
        ctx.fillRect(0, 0, w, h);
      }

      // Companion stage hardware on left & right (bumper + optical prism)
      drawOrganicBumper(
        ctx,
        {
          id: "prev_bmp",
          x: 78,
          y: 78,
          radius: 17,
          pulse: hitGlow * 0.45,
        },
        false,
        false,
        activeSelection
      );
      drawIridescentPrism(
        ctx,
        {
          id: "prev_spl",
          x: w - 82,
          y: 76,
          radius: 16,
          pulse: hitGlow * 0.45,
        },
        false,
        false,
        activeSelection
      );

      // Two flanking secondary music bars showing multi-tone diversity
      drawOrganicInstrumentBar(
        ctx,
        {
          id: "prev_bar_2",
          ax: 118,
          ay: 102,
          bx: 186,
          by: 112,
          material: "brass",
          glow: 0,
        },
        6.2,
        false,
        false,
        activeSelection
      );
      drawOrganicInstrumentBar(
        ctx,
        {
          id: "prev_bar_3",
          ax: w - 186,
          ay: 112,
          bx: w - 118,
          by: 102,
          material: "ceramic",
          glow: 0,
        },
        6.2,
        false,
        false,
        activeSelection
      );

      // Hero center curved music bar struck by the bouncing ball
      drawOrganicInstrumentBar(
        ctx,
        {
          id: "prev_bar_1",
          ax: w * 0.5 - 88,
          ay: 94,
          bx: w * 0.5 + 88,
          by: 94,
          material: "marimba",
          glow: hitGlow,
          flexOffset: flexAmt,
          hitNx: 0,
          hitNy: 1,
        },
        7.4,
        false,
        false,
        activeSelection
      );

      // Parabolic bounce trajectory & trailing points
      const sampleBallPos = (s: number) => {
        const clamped = ((s % 1) + 1) % 1;
        const x = w * 0.27 + clamped * (w * 0.46);
        const leg = clamped < 0.5 ? clamped * 2 : (clamped - 0.5) * 2;
        const y =
          clamped < 0.5
            ? 24 + leg * leg * 56
            : 80 - (1 - Math.pow(1 - leg, 2)) * 54;
        return { x, y };
      };

      const curPos = sampleBallPos(u);
      const trail: Array<{ x: number; y: number }> = [];
      for (let i = 14; i >= 1; i--) {
        const sampleU = u - i * 0.015;
        if (sampleU >= 0.02) {
          trail.push(sampleBallPos(sampleU));
        }
      }

      drawPremiumMarble(
        ctx,
        {
          id: 1,
          x: curPos.x,
          y: curPos.y,
          prevX: curPos.x,
          prevY: curPos.y,
          vx: 100,
          vy: 0,
          radius: 10.5,
          age: elapsed,
          trail,
          cooldowns: {},
          splitHistory: {},
          squash: hitGlow * 0.75,
          squashAngle: 0,
        },
        curPos.x,
        curPos.y,
        false,
        1,
        "pearl",
        false,
        activeSelection
      );

      rafId = requestAnimationFrame(drawFrame);
    };

    rafId = requestAnimationFrame(drawFrame);
    return () => cancelAnimationFrame(rafId);
  }, [open, activeSelection]);

  const handlePreviewPatch = (patch: Partial<InstrumentStyleSelection>) => {
    synthEngine.unlock();
    synthEngine.playUiTick();
    const next: InstrumentStyleSelection = { ...activeSelection, ...patch };
    instrumentStyleManager.applySelection(next);
  };

  const handleSelectCollection = (sel: InstrumentStyleSelection) => {
    synthEngine.unlock();
    synthEngine.playUiTick();
    instrumentStyleManager.applySelection(sel);
    // Keep Studio Obsidian <-> Daylight Gallery wall lighting naturally harmonized when switching signature styles
    const curWorld = backgroundThemeManager.getAppliedId();
    if (sel.barStyle === "studio_obsidian" && curWorld === "gallery_warm_plaster") {
      backgroundThemeManager.applyTheme("studio_slate_wall");
    } else if (sel.barStyle === "acoustic_sculpture" && curWorld === "studio_slate_wall") {
      backgroundThemeManager.applyTheme("gallery_warm_plaster");
    }
  };

  const handleReset = () => {
    synthEngine.unlock();
    synthEngine.playUiTick();
    instrumentStyleManager.resetToDefault();
    instrumentStyleManager.applySelection();
  };

  const handleApply = () => {
    synthEngine.unlock();
    synthEngine.playUiTick();
    instrumentStyleManager.applySelection(activeSelection);
    if (dialogRef.current?.open) {
      dialogRef.current.close("apply");
    } else {
      onClose();
    }
  };

  const handleDismiss = () => {
    synthEngine.unlock();
    synthEngine.playUiTick();
    instrumentStyleManager.cancelPreview();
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
      instrumentStyleManager.cancelPreview();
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

  const renderOptionCards = <TId extends string>(
    options: readonly StyleOptionMeta<TId>[],
    selectedId: TId,
    appliedId: TId,
    onSelect: (id: TId) => void
  ) => (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
        gap: 10,
      }}
    >
      {options.map((opt) => {
        const isSelected = opt.id === selectedId;
        const isApplied = opt.id === appliedId;
        const title = locale === "vi" ? opt.nameVi : opt.nameEn;
        const desc = locale === "vi" ? opt.descVi : opt.descEn;
        return (
          <button
            key={opt.id}
            type="button"
            aria-pressed={isSelected}
            onClick={() => onSelect(opt.id)}
            style={{
              textAlign: "left",
              padding: "11px 12px",
              borderRadius: 8,
              cursor: "pointer",
              background: isSelected
                ? "#222227"
                : "#18181C",
              border: isSelected
                ? `1.5px solid ${opt.accentHex}`
                : "1px solid rgba(255, 255, 255, 0.09)",
              boxShadow: isSelected
                ? `0 0 0 1px ${opt.accentHex}33, 0 8px 18px rgba(0, 0, 0, 0.44)`
                : "none",
              display: "flex",
              flexDirection: "column",
              gap: 6,
              transition: "border-color 0.16s ease, background 0.16s ease",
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
              <div style={{ display: "flex", alignItems: "center", gap: 5 }}>
                {opt.swatches.map((hex, i) => (
                  <span
                    key={`${opt.id}-sw-${i}`}
                    style={{
                      width: 13,
                      height: 13,
                      borderRadius: "50%",
                      background: `radial-gradient(circle at 32% 30%, #ffffff88, ${hex} 62%)`,
                      border: "1px solid rgba(255,255,255,0.26)",
                      display: "inline-block",
                    }}
                  />
                ))}
              </div>
              <span
                style={{
                  fontSize: 10.5,
                  fontWeight: 600,
                  color: isSelected ? opt.accentHex : isApplied ? "#B8C4D8" : "transparent",
                }}
              >
                {isSelected
                  ? isApplied
                    ? `✓ ${t.galleryActiveBadge}`
                    : `● ${t.galleryPreviewBadge}`
                  : isApplied
                    ? `✓ ${t.galleryActiveBadge}`
                    : "·"}
              </span>
            </div>

            <div style={{ fontSize: 13, fontWeight: 600, color: "#F5F5F7" }}>
              {title}
            </div>
            <div style={{ fontSize: 11, lineHeight: 1.4, color: "#9898A0" }}>
              {desc}
            </div>
          </button>
        );
      })}
    </div>
  );

  const activeSummaryLabel = useMemo(() => {
    const shapeMeta = BAR_SHAPE_OPTIONS.find((o) => o.id === activeSelection.barShape);
    const barMeta = BAR_STYLE_OPTIONS.find((o) => o.id === activeSelection.barStyle);
    const ballMeta = BALL_STYLE_OPTIONS.find((o) => o.id === activeSelection.ballStyle);
    const shapeName = shapeMeta ? (locale === "vi" ? shapeMeta.nameVi : shapeMeta.nameEn) : "";
    const barName = barMeta ? (locale === "vi" ? barMeta.nameVi : barMeta.nameEn) : "";
    const ballName = ballMeta ? (locale === "vi" ? ballMeta.nameVi : ballMeta.nameEn) : "";
    return `${shapeName} · ${barName} · ${ballName}`;
  }, [activeSelection, locale]);

  return (
    <dialog
      ref={dialogRef}
      closedby="any"
      className="bg-gallery-dialog"
      aria-labelledby="style-studio-title"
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
            padding: "14px 18px 10px",
            borderBottom: "1px solid rgba(181, 176, 189, 0.12)",
          }}
        >
          <div style={{ minWidth: 0 }}>
            <h1
              id="style-studio-title"
              style={{
                margin: 0,
                fontSize: 16,
                fontWeight: 600,
                letterSpacing: "0.01em",
                color: "#EAE6EE",
              }}
            >
              {t.styleStudioTitle}
            </h1>
            <p
              style={{
                margin: "3px 0 0",
                fontSize: 11.5,
                lineHeight: 1.4,
                color: "#9898A0",
              }}
            >
              {t.styleStudioSubtitle}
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

        {/* Category Tabs */}
        <div
          role="tablist"
          aria-label={t.styleStudioTitle}
          className="no-scrollbar"
          style={{
            display: "flex",
            alignItems: "center",
            gap: 4,
            padding: "8px 18px",
            borderBottom: "1px solid rgba(255, 255, 255, 0.08)",
            overflowX: "auto",
            flexShrink: 0,
          }}
        >
          {TAB_ORDER.map((tabId) => {
            const active = tab === tabId;
            return (
              <button
                key={tabId}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  synthEngine.unlock();
                  synthEngine.playUiTick();
                  setTab(tabId);
                }}
                style={{
                  borderRadius: 6,
                  padding: "4px 9px",
                  fontSize: 11.5,
                  fontWeight: 600,
                  cursor: "pointer",
                  whiteSpace: "nowrap",
                  background: active
                    ? "rgba(213, 190, 151, 0.14)"
                    : "rgba(255, 255, 255, 0.03)",
                  border: active
                    ? `1px solid ${activeAccentHex}AA`
                    : "1px solid rgba(255, 255, 255, 0.08)",
                  color: active ? "#F5F5F7" : "#9898A0",
                }}
              >
                {t.styleTabs[tabId]}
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
          {/* Live Animated Workbench Hero Banner */}
          <div
            style={{
              borderRadius: 8,
              overflow: "hidden",
              border: "1px solid rgba(255, 255, 255, 0.12)",
              background: "#101013",
              flexShrink: 0,
            }}
          >
            <div style={{ position: "relative", height: 138 }}>
              <canvas
                ref={previewCanvasRef}
                width={520}
                height={138}
                style={{
                  width: "100%",
                  height: "100%",
                  display: "block",
                }}
              />
              <div
                style={{
                  position: "absolute",
                  left: 12,
                  right: 12,
                  bottom: 8,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 8,
                  pointerEvents: "none",
                }}
              >
                <span
                  style={{
                    fontSize: 11,
                    fontWeight: 600,
                    color: "#DCE4F4",
                    textShadow: "0 1px 4px rgba(0,0,0,0.8)",
                  }}
                >
                  {activeSummaryLabel}
                </span>
                <span
                  style={{
                    fontSize: 10.5,
                    fontWeight: 600,
                    color: activeAccentHex,
                    textShadow: "0 1px 4px rgba(0,0,0,0.8)",
                  }}
                >
                  {hasUnappliedChanges ? t.galleryPreviewBadge : t.galleryActiveBadge}
                </span>
              </div>
            </div>
          </div>

          {/* Active Tab Options */}
          {tab === "collections" && (
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
                gap: 10,
              }}
            >
              {STYLE_COLLECTIONS.map((col) => {
                const isSelected = matchedCollectionId === col.id;
                const isApplied = findMatchingCollectionId(applied) === col.id;
                const accent = col.accentHex;
                const title = locale === "vi" ? col.nameVi : col.nameEn;
                const desc = locale === "vi" ? col.descVi : col.descEn;
                return (
                  <button
                    key={col.id}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => handleSelectCollection(col.selection)}
                    style={{
                      textAlign: "left",
                      padding: "12px 13px",
                      borderRadius: 8,
                      cursor: "pointer",
                      background: isSelected
                        ? "#222227"
                        : "#18181C",
                      border: isSelected
                        ? `1.5px solid ${accent}`
                        : "1px solid rgba(255, 255, 255, 0.09)",
                      boxShadow: isSelected
                        ? `0 0 0 1px ${accent}33, 0 8px 18px rgba(0, 0, 0, 0.44)`
                        : "none",
                      display: "flex",
                      flexDirection: "column",
                      gap: 7,
                      transition: "border-color 0.16s ease, background 0.16s ease",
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
                      <div style={{ display: "flex", alignItems: "center", gap: 5 }}>
                        {col.swatches.map((hex, i) => (
                          <span
                            key={`${col.id}-sw-${i}`}
                            style={{
                              width: 14,
                              height: 14,
                              borderRadius: "50%",
                              background: `radial-gradient(circle at 32% 30%, #ffffff88, ${hex} 62%)`,
                              border: "1px solid rgba(255,255,255,0.28)",
                              display: "inline-block",
                            }}
                          />
                        ))}
                      </div>
                      <span
                        style={{
                          fontSize: 10.5,
                          fontWeight: 600,
                          color: isSelected
                            ? accent
                            : isApplied
                              ? "#B8C4D8"
                              : "transparent",
                        }}
                      >
                        {isSelected
                          ? isApplied
                            ? `✓ ${t.galleryActiveBadge}`
                            : `● ${t.galleryPreviewBadge}`
                          : isApplied
                            ? `✓ ${t.galleryActiveBadge}`
                            : "·"}
                      </span>
                    </div>
                    <div style={{ fontSize: 13.5, fontWeight: 600, color: "#F5F5F7" }}>
                      {title}
                    </div>
                    <div style={{ fontSize: 11, lineHeight: 1.4, color: "#9898A0" }}>
                      {desc}
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {tab === "barShapes" && (
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
                gap: 10,
              }}
            >
              {BAR_SHAPE_OPTIONS.map((opt) => {
                const isSelected = opt.id === activeSelection.barShape;
                const isApplied = opt.id === applied.barShape;
                const title = locale === "vi" ? opt.nameVi : opt.nameEn;
                const desc = locale === "vi" ? opt.descVi : opt.descEn;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => handlePreviewPatch({ barShape: opt.id })}
                    style={{
                      textAlign: "left",
                      padding: "11px 12px",
                      borderRadius: 8,
                      cursor: "pointer",
                      background: isSelected
                        ? "#222227"
                        : "#18181C",
                      border: isSelected
                        ? `1.5px solid ${opt.accentHex}`
                        : "1px solid rgba(255, 255, 255, 0.09)",
                      boxShadow: isSelected
                        ? `0 0 0 1px ${opt.accentHex}33, 0 8px 18px rgba(0, 0, 0, 0.44)`
                        : "none",
                      display: "flex",
                      flexDirection: "column",
                      gap: 6,
                      transition: "border-color 0.16s ease, background 0.16s ease",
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
                      <ShapeSilhouetteGlyph shape={opt.id} accent={opt.accentHex} />
                      <span
                        style={{
                          fontSize: 10.5,
                          fontWeight: 600,
                          color: isSelected
                            ? opt.accentHex
                            : isApplied
                              ? "#B8C4D8"
                              : "transparent",
                        }}
                      >
                        {isSelected
                          ? isApplied
                            ? `✓ ${t.galleryActiveBadge}`
                            : `● ${t.galleryPreviewBadge}`
                          : isApplied
                            ? `✓ ${t.galleryActiveBadge}`
                            : "·"}
                      </span>
                    </div>
                    <div style={{ fontSize: 13, fontWeight: 600, color: "#F5F5F7" }}>
                      {title}
                    </div>
                    <div style={{ fontSize: 11, lineHeight: 1.4, color: "#9898A0" }}>
                      {desc}
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {tab === "bars" &&
            renderOptionCards(
              BAR_STYLE_OPTIONS,
              activeSelection.barStyle,
              applied.barStyle,
              (id) => handlePreviewPatch({ barStyle: id })
            )}

          {tab === "balls" &&
            renderOptionCards(
              BALL_STYLE_OPTIONS,
              activeSelection.ballStyle,
              applied.ballStyle,
              (id) => handlePreviewPatch({ ballStyle: id })
            )}

          {tab === "trails" &&
            renderOptionCards(
              TRAIL_STYLE_OPTIONS,
              activeSelection.trailStyle,
              applied.trailStyle,
              (id) => handlePreviewPatch({ trailStyle: id })
            )}

          {tab === "impacts" &&
            renderOptionCards(
              IMPACT_STYLE_OPTIONS,
              activeSelection.impactStyle,
              applied.impactStyle,
              (id) => handlePreviewPatch({ impactStyle: id })
            )}

          {tab === "hardware" &&
            renderOptionCards(
              HARDWARE_STYLE_OPTIONS,
              activeSelection.hardwareStyle,
              applied.hardwareStyle,
              (id) => handlePreviewPatch({ hardwareStyle: id })
            )}
        </div>

        {/* Footer */}
        <div
          style={{
            padding: "10px 18px 12px",
            borderTop: "1px solid rgba(255, 255, 255, 0.08)",
            background: "#121215",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 10,
          }}
        >
          <div
            style={{
              fontSize: 11,
              color: hasUnappliedChanges ? "#D5BE97" : "#9898A0",
              display: "flex",
              alignItems: "center",
              gap: 6,
            }}
          >
            <span
              style={{
                width: 6,
                height: 6,
                borderRadius: "50%",
                backgroundColor: hasUnappliedChanges ? "#D5BE97" : "#71717A",
                flexShrink: 0,
              }}
            />
            <span>
              {hasUnappliedChanges ? t.styleRestoreHint : t.galleryLiveHint}
            </span>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 8, flexShrink: 0 }}>
            <button
              type="button"
              onClick={handleReset}
              className="hw-btn"
              style={{ padding: "7px 11px", fontSize: 12, fontWeight: 500 }}
            >
              {t.styleReset}
            </button>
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
              className={`hw-btn ${hasUnappliedChanges ? "is-accent" : ""}`}
              style={{ padding: "7px 16px", fontSize: 12.5, fontWeight: 600 }}
            >
              {hasUnappliedChanges ? t.styleApply : t.styleApplied}
            </button>
          </div>
        </div>
      </div>
    </dialog>
  );
};
