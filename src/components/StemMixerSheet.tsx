import React from "react";
import type { Locale } from "../i18n.ts";

export interface StemChannelInfo {
  id: string;
  barCount: number;
}

export interface StemChannelState {
  muted: boolean;
  solo: boolean;
  volume: number; // 0..1.2
}

interface StemMixerSheetProps {
  locale: Locale;
  isMobile: boolean;
  channels: StemChannelInfo[];
  stemStates: Record<string, StemChannelState>;
  onToggleMute: (channelId: string) => void;
  onToggleSolo: (channelId: string) => void;
  onChangeVolume: (channelId: string, volume: number) => void;
  onResetStems: () => void;
  reverbAmount: number;
  delayAmount: number;
  onChangeReverbAmount: (val: number) => void;
  onChangeDelayAmount: (val: number) => void;
  onClose: () => void;
}

export function formatStemLabel(channelId: string, locale: Locale): string {
  const key = channelId.toLowerCase();
  if (key.includes("melody") || key.includes("lead") || key === "main") {
    return locale === "vi" ? "Giai điệu" : "Melody";
  }
  if (key.includes("counter")) {
    return locale === "vi" ? "Đối âm" : "Counter-Melody";
  }
  if (key.includes("harm") || key.includes("chord") || key.includes("arp") || key.includes("accomp") || key.includes("pad")) {
    return locale === "vi" ? "Hòa âm" : "Harmony";
  }
  if (key.includes("sub") || key.includes("bass")) {
    return locale === "vi" ? "Âm trầm" : "Bass";
  }
  if (key.includes("drum") || key.includes("perc") || key.includes("rhythm") || key.includes("beat")) {
    return locale === "vi" ? "Nhịp trống" : "Percussion";
  }
  if (key === "default" || key === "all") {
    return locale === "vi" ? "Toàn bộ thanh nhạc" : "All Bars";
  }
  const pretty = channelId
    .replace(/[_-]+/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
  return pretty;
}

const SPACE_PRESETS: Array<{
  id: string;
  labelVi: string;
  labelEn: string;
  reverb: number;
  delay: number;
}> = [
  { id: "dry", labelVi: "Mộc", labelEn: "Dry", reverb: 0.15, delay: 0 },
  { id: "studio", labelVi: "Phòng thu", labelEn: "Studio", reverb: 0.78, delay: 0.48 },
  { id: "hall", labelVi: "Thính phòng", labelEn: "Concert", reverb: 1.15, delay: 0.85 },
  { id: "dreamy", labelVi: "Mơ màng", labelEn: "Dreamy", reverb: 1.45, delay: 1.25 },
];

export const StemMixerSheet: React.FC<StemMixerSheetProps> = ({
  locale,
  isMobile,
  channels,
  stemStates,
  onToggleMute,
  onToggleSolo,
  onChangeVolume,
  onResetStems,
  reverbAmount,
  delayAmount,
  onChangeReverbAmount,
  onChangeDelayAmount,
  onClose,
}) => {
  const anySolo = channels.some((ch) => stemStates[ch.id]?.solo);
  const anyModified = channels.some((ch) => {
    const st = stemStates[ch.id];
    return st && (st.muted || st.solo || Math.abs(st.volume - 1) > 0.02);
  });

  return (
    <div
      style={{
        position: "fixed",
        left: "50%",
        transform: "translateX(-50%)",
        bottom: isMobile ? "calc(env(safe-area-inset-bottom, 0px) + 64px)" : 78,
        width: isMobile ? "min(368px, calc(100vw - 16px))" : 408,
        maxHeight: "calc(100dvh - 130px)",
        overflowY: "auto",
        backgroundColor: "#161B2C",
        border: "1px solid var(--border-strong)",
        borderRadius: 16,
        padding: 16,
        boxShadow: "0 18px 44px rgba(8, 10, 20, 0.65)",
        zIndex: 52,
        display: "flex",
        flexDirection: "column",
        gap: 13,
        pointerEvents: "auto",
      }}
    >
      {/* Header */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
          <span style={{ fontSize: 13.5, fontWeight: 700, color: "var(--ink)" }}>
            {locale === "vi" ? "Bè Nhạc & Không Gian Âm Thanh" : "Stems & Acoustic Space"}
          </span>
          <span style={{ fontSize: 11, color: "var(--slate)" }}>
            {locale === "vi"
              ? "Tắt/mở từng luồng bóng và chỉnh độ vang thời gian thực"
              : "Mute or solo individual marble lanes and shape studio space"}
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          style={{
            border: "none",
            background: "transparent",
            color: "var(--slate)",
            fontSize: 16,
            lineHeight: 1,
            padding: "4px 6px",
            cursor: "pointer",
          }}
        >
          ✕
        </button>
      </div>

      {/* Stem Channels */}
      <div style={{ display: "flex", flexDirection: "column", gap: 7 }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <span style={{ fontSize: 11.5, fontWeight: 600, color: "var(--slate)" }}>
            {locale === "vi" ? "Các bè bóng trong bài" : "Active Song Stems"} ({channels.length})
          </span>
          {anyModified && (
            <button
              type="button"
              onClick={onResetStems}
              className="hw-btn"
              style={{ padding: "2px 8px", fontSize: 11, fontWeight: 600 }}
            >
              {locale === "vi" ? "Đặt lại bè" : "Reset Stems"}
            </button>
          )}
        </div>

        {channels.length === 0 ? (
          <div
            style={{
              padding: "10px 12px",
              borderRadius: 10,
              border: "1px solid var(--border)",
              backgroundColor: "#1F2438",
              fontSize: 11.5,
              color: "var(--slate)",
            }}
          >
            {locale === "vi"
              ? "Bài hiện tại chưa có thanh nhạc nào."
              : "No active bars in the current scene."}
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            {channels.map((ch) => {
              const st = stemStates[ch.id] ?? { muted: false, solo: false, volume: 1 };
              const effectivelyMuted = st.muted || (anySolo && !st.solo);
              return (
                <div
                  key={ch.id}
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    gap: 6,
                    padding: "8px 10px",
                    borderRadius: 10,
                    border: `1px solid ${
                      st.solo
                        ? "rgba(197, 167, 124, 0.72)"
                        : effectivelyMuted
                          ? "rgba(255, 255, 255, 0.06)"
                          : "var(--border)"
                    }`,
                    backgroundColor: effectivelyMuted ? "#1A1E2F" : "#21273C",
                    opacity: effectivelyMuted ? 0.68 : 1,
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
                    <div style={{ display: "flex", alignItems: "baseline", gap: 6, minWidth: 0 }}>
                      <span
                        style={{
                          fontSize: 12.5,
                          fontWeight: 600,
                          color: "var(--ink)",
                          whiteSpace: "nowrap",
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                        }}
                      >
                        {formatStemLabel(ch.id, locale)}
                      </span>
                      <span className="mono" style={{ fontSize: 10.5, color: "var(--slate)" }}>
                        · {ch.barCount} {locale === "vi" ? "thanh" : "bars"}
                      </span>
                    </div>

                    <div style={{ display: "flex", alignItems: "center", gap: 4, flexShrink: 0 }}>
                      <button
                        type="button"
                        onClick={() => onToggleMute(ch.id)}
                        className="hw-btn mono"
                        title={locale === "vi" ? "Tắt tiếng bè này" : "Mute stem"}
                        style={{
                          width: 28,
                          height: 26,
                          padding: 0,
                          fontSize: 11,
                          fontWeight: 700,
                          backgroundColor: st.muted ? "rgba(224, 90, 90, 0.25)" : undefined,
                          borderColor: st.muted ? "#E05A5A" : undefined,
                          color: st.muted ? "#F7B6B6" : "var(--ink)",
                        }}
                      >
                        M
                      </button>
                      <button
                        type="button"
                        onClick={() => onToggleSolo(ch.id)}
                        className={`hw-btn mono ${st.solo ? "is-selected" : ""}`}
                        title={locale === "vi" ? "Nghe riêng bè này" : "Solo stem"}
                        style={{
                          width: 28,
                          height: 26,
                          padding: 0,
                          fontSize: 11,
                          fontWeight: 700,
                          color: st.solo ? "#E8CFA4" : "var(--ink)",
                        }}
                      >
                        S
                      </button>
                    </div>
                  </div>

                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <input
                      type="range"
                      min={0}
                      max={1.2}
                      step={0.05}
                      value={st.volume}
                      onChange={(e) => onChangeVolume(ch.id, Number(e.target.value))}
                      aria-label={`${formatStemLabel(ch.id, locale)} volume`}
                      style={{ flex: 1, accentColor: "#C5A77C", cursor: "pointer" }}
                    />
                    <span
                      className="mono"
                      style={{
                        fontSize: 11,
                        color: "var(--slate)",
                        minWidth: 36,
                        textAlign: "right",
                        fontVariantNumeric: "tabular-nums",
                      }}
                    >
                      {Math.round(st.volume * 100)}%
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Reverb & Delay Space Controls */}
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          gap: 9,
          borderTop: "1px solid var(--border)",
          paddingTop: 11,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 6 }}>
          <span style={{ fontSize: 11.5, fontWeight: 600, color: "var(--slate)" }}>
            {locale === "vi" ? "Không gian & Độ vang" : "Acoustic Ambience"}
          </span>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))", gap: 5 }}>
          {SPACE_PRESETS.map((p) => {
            const active =
              Math.abs(reverbAmount - p.reverb) < 0.08 &&
              Math.abs(delayAmount - p.delay) < 0.08;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  onChangeReverbAmount(p.reverb);
                  onChangeDelayAmount(p.delay);
                }}
                className={`hw-btn ${active ? "is-selected" : ""}`}
                style={{
                  padding: "6px 4px",
                  fontSize: 11,
                  fontWeight: 600,
                  whiteSpace: "nowrap",
                }}
              >
                {locale === "vi" ? p.labelVi : p.labelEn}
              </button>
            );
          })}
        </div>

        <label style={{ display: "flex", flexDirection: "column", gap: 3 }}>
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11.5 }}>
            <span style={{ color: "var(--ink)", fontWeight: 600 }}>
              {locale === "vi" ? "Độ vang (Reverb)" : "Reverb"}
            </span>
            <span
              className="mono"
              style={{ color: "#C5A77C", fontWeight: 600, fontVariantNumeric: "tabular-nums" }}
            >
              {Math.round(reverbAmount * 100)}%
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={1.5}
            step={0.05}
            value={reverbAmount}
            onChange={(e) => onChangeReverbAmount(Number(e.target.value))}
            style={{ width: "100%", accentColor: "#C5A77C", cursor: "pointer" }}
          />
        </label>

        <label style={{ display: "flex", flexDirection: "column", gap: 3 }}>
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11.5 }}>
            <span style={{ color: "var(--ink)", fontWeight: 600 }}>
              {locale === "vi" ? "Độ vọng (Stereo Delay)" : "Stereo Delay"}
            </span>
            <span
              className="mono"
              style={{ color: "#C5A77C", fontWeight: 600, fontVariantNumeric: "tabular-nums" }}
            >
              {Math.round(delayAmount * 100)}%
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={1.5}
            step={0.05}
            value={delayAmount}
            onChange={(e) => onChangeDelayAmount(Number(e.target.value))}
            style={{ width: "100%", accentColor: "#C5A77C", cursor: "pointer" }}
          />
        </label>
      </div>
    </div>
  );
};
