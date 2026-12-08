import React from "react";
import type { TransferRailPiece } from "../engine/types.ts";
import type { Locale } from "../i18n.ts";

interface RailInspectorPillProps {
  locale: Locale;
  rail: TransferRailPiece;
  onUpdateRail: (patch: Partial<TransferRailPiece>) => void;
}

export const RailInspectorPill: React.FC<RailInspectorPillProps> = ({
  locale,
  rail,
  onUpdateRail,
}) => {
  const rotDeg = Math.round((rail.rotation * 180) / Math.PI);

  return (
    <div
      style={{
        position: "fixed",
        top: 102,
        left: "50%",
        transform: "translateX(-50%)",
        zIndex: 22,
        display: "flex",
        alignItems: "center",
        flexWrap: "wrap",
        gap: 9,
        maxWidth: "min(780px, 92vw)",
        padding: "7px 14px",
        backgroundColor: "rgba(25, 30, 48, 0.90)",
        backdropFilter: "blur(14px)",
        color: "var(--ink)",
        border: "1px solid var(--border-strong)",
        borderRadius: 18,
        boxShadow: "0 10px 26px rgba(10, 12, 22, 0.42)",
        fontSize: 11.5,
      }}
    >
      <span style={{ fontWeight: 700, color: "#C5A77C", letterSpacing: "0.02em" }}>
        {locale === "vi" ? "Ray đỡ kép" : "Dual Rail"}
      </span>

      <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
        {(["u", "s", "v", "chute", "double_s", "cradle", "straight"] as const).map((v) => {
          const active = rail.variant === v;
          const label =
            v === "u"
              ? locale === "vi"
                ? "Cong U"
                : "U-Curve"
              : v === "s"
                ? locale === "vi"
                  ? "Sóng S"
                  : "S-Wave"
                : v === "v"
                  ? locale === "vi"
                    ? "Chữ V"
                    : "V-Curve"
                  : v === "chute"
                    ? locale === "vi"
                      ? "Máng lướt"
                      : "Chute"
                    : v === "double_s"
                      ? locale === "vi"
                        ? "Sóng đôi"
                        : "Double-S"
                      : v === "cradle"
                        ? locale === "vi"
                          ? "Vòng hãm"
                          : "Cradle"
                        : locale === "vi"
                          ? "Thẳng"
                          : "Straight";
          return (
            <button
              key={v}
              type="button"
              onClick={() => onUpdateRail({ variant: v })}
              style={{
                padding: "2px 7px",
                borderRadius: 999,
                border: "1px solid rgba(197, 167, 124, 0.48)",
                background: active ? "#C5A77C" : "transparent",
                color: active ? "#171A28" : "#D4CED1",
                fontWeight: 700,
                fontSize: 10.5,
                cursor: "pointer",
              }}
            >
              {label}
            </button>
          );
        })}
      </div>

      <label style={{ display: "flex", alignItems: "center", gap: 4 }}>
        <span style={{ opacity: 0.8 }}>{locale === "vi" ? "Xoay" : "Rot"}</span>
        <input
          type="range"
          min={-180}
          max={180}
          step={2}
          value={rotDeg}
          onChange={(e) =>
            onUpdateRail({ rotation: (Number(e.target.value) * Math.PI) / 180 })
          }
          style={{ width: 54, accentColor: "#C5A77C" }}
        />
        <span style={{ width: 30, fontFamily: "var(--font-mono)", fontSize: 10.5 }}>
          {rotDeg}°
        </span>
      </label>

      <label style={{ display: "flex", alignItems: "center", gap: 4 }}>
        <span style={{ opacity: 0.8 }}>{locale === "vi" ? "Dài" : "Len"}</span>
        <input
          type="range"
          min={65}
          max={210}
          step={5}
          value={Math.round(rail.armLength)}
          onChange={(e) => onUpdateRail({ armLength: Number(e.target.value) })}
          style={{ width: 48, accentColor: "#C5A77C" }}
        />
      </label>

      <label style={{ display: "flex", alignItems: "center", gap: 4 }}>
        <span style={{ opacity: 0.8 }}>{locale === "vi" ? "Độ rộng" : "Spacing"}</span>
        <input
          type="range"
          min={9}
          max={14.5}
          step={0.5}
          value={Number((rail.railSpacing || 12.8).toFixed(1))}
          onChange={(e) => onUpdateRail({ railSpacing: Number(e.target.value) })}
          style={{ width: 46, accentColor: "#C5A77C" }}
        />
      </label>

      <label style={{ display: "flex", alignItems: "center", gap: 4 }}>
        <span style={{ opacity: 0.8 }}>{locale === "vi" ? "Cầu nối" : "Bridges"}</span>
        <input
          type="range"
          min={14}
          max={84}
          step={2}
          value={Math.round(rail.bridgeSpacing || 22)}
          onChange={(e) => onUpdateRail({ bridgeSpacing: Number(e.target.value) })}
          style={{ width: 46, accentColor: "#C5A77C" }}
        />
      </label>

      {rail.variant !== "straight" && (
        <>
          {rail.variant === "v" && (
            <label style={{ display: "flex", alignItems: "center", gap: 4 }}>
              <span style={{ opacity: 0.8 }}>{locale === "vi" ? "Góc" : "Angle"}</span>
              <input
                type="range"
                min={40}
                max={136}
                step={2}
                value={Math.round(rail.openingAngle)}
                onChange={(e) => onUpdateRail({ openingAngle: Number(e.target.value) })}
                style={{ width: 46, accentColor: "#C5A77C" }}
              />
            </label>
          )}

          <label style={{ display: "flex", alignItems: "center", gap: 4 }}>
            <span style={{ opacity: 0.8 }}>{locale === "vi" ? "Cong" : "Curve"}</span>
            <input
              type="range"
              min={25}
              max={94}
              step={5}
              value={Math.round(rail.curvature * 100)}
              onChange={(e) => onUpdateRail({ curvature: Number(e.target.value) / 100 })}
              style={{ width: 42, accentColor: "#C5A77C" }}
            />
          </label>
        </>
      )}

      <label style={{ display: "flex", alignItems: "center", gap: 4 }}>
        <span style={{ opacity: 0.8 }}>
          {rail.boost < -0.02
            ? locale === "vi"
              ? "Hãm"
              : "Brake"
            : locale === "vi"
              ? "Đẩy"
              : "Boost"}
        </span>
        <input
          type="range"
          min={-60}
          max={100}
          step={5}
          value={Math.round(rail.boost * 100)}
          onChange={(e) => onUpdateRail({ boost: Number(e.target.value) / 100 })}
          style={{ width: 50, accentColor: "#C5A77C" }}
        />
        <span style={{ width: 32, fontFamily: "var(--font-mono)", fontSize: 10.5 }}>
          {Math.round(rail.boost * 100) > 0 ? `+${Math.round(rail.boost * 100)}%` : `${Math.round(rail.boost * 100)}%`}
        </span>
      </label>

      <button
        type="button"
        onClick={() => onUpdateRail({ flipped: !rail.flipped })}
        style={{
          padding: "2px 8px",
          borderRadius: 999,
          border: "1px solid rgba(197, 167, 124, 0.55)",
          background: rail.flipped ? "#C5A77C" : "transparent",
          color: rail.flipped ? "#171A28" : "#C5A77C",
          fontWeight: 700,
          fontSize: 10.5,
          cursor: "pointer",
        }}
        title={locale === "vi" ? "Đảo chiều vào/ra" : "Flip entry & exit direction"}
      >
        ⇄ {locale === "vi" ? "Đảo" : "Flip"}
      </button>
    </div>
  );
};
