import React, { useEffect, useRef, useState } from "react";
import { synthEngine } from "../audio/synthEngine.ts";
import type { Locale } from "../i18n.ts";

export interface ShowcaseOverlayProps {
  locale: Locale;
  active: boolean;
  shortsFrameMode: boolean;
  hudHidden: boolean;
  songTitle: string;
  accentHex: string;
  canvas3dRef: React.RefObject<HTMLCanvasElement | null>;
  canvas2dRef: React.RefObject<HTMLCanvasElement | null>;
  wallSignature: string;
  onChangeWallSignature: (text: string) => void;
  climaxFxEnabled: boolean;
  onToggleClimaxFx: () => void;
  onRestartSongFromZero: () => void;
  onExitShowcase: () => void;
  defaultNoTitle?: boolean;
  default1080p?: boolean;
  alwaysShowControls?: boolean;
  autoStopSec?: number;
}

export const ShowcaseOverlay: React.FC<ShowcaseOverlayProps> = ({
  locale,
  active,
  shortsFrameMode,
  hudHidden,
  songTitle,
  accentHex,
  canvas3dRef,
  canvas2dRef,
  wallSignature,
  onChangeWallSignature,
  climaxFxEnabled,
  onToggleClimaxFx,
  onRestartSongFromZero,
  onExitShowcase,
  defaultNoTitle = false,
  default1080p = false,
  alwaysShowControls = false,
  autoStopSec,
}) => {
  const [showTitle, setShowTitle] = useState(!defaultNoTitle);
  const [recQuality, setRecQuality] = useState<"720p" | "1080p">(default1080p ? "1080p" : "720p");
  const [headline, setHeadline] = useState("Orbital Chime");
  const [editingTitle, setEditingTitle] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [recElapsedSec, setRecElapsedSec] = useState(0);
  const [recToast, setRecToast] = useState<string | null>(null);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const rafRef = useRef<number | null>(null);
  const timerRef = useRef<number | null>(null);
  const autoStopRef = useRef<number | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const showTitleRef = useRef(showTitle);
  const headlineRef = useRef(headline);
  const songTitleRef = useRef(songTitle);
  const accentRef = useRef(accentHex);

  showTitleRef.current = showTitle;
  headlineRef.current = headline;
  songTitleRef.current = songTitle;
  accentRef.current = accentHex;

  const stopRecording = () => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (autoStopRef.current !== null) {
      window.clearTimeout(autoStopRef.current);
      autoStopRef.current = null;
    }
    const rec = recorderRef.current;
    if (rec && rec.state !== "inactive") {
      try {
        rec.stop();
      } catch {
        // ignore stop errors
      }
    }
    recorderRef.current = null;
    setIsRecording(false);
  };

  useEffect(() => {
    return () => {
      stopRecording();
    };
  }, []);

  const startRecording = (restartFromZero: boolean) => {
    if (isRecording) {
      stopRecording();
      return;
    }
    const c3d = canvas3dRef.current;
    const c2d = canvas2dRef.current;
    if (!c3d && !c2d) return;

    synthEngine.unlock();
    const audioStream = synthEngine.getRecordingAudioStream();

    const is1080 = recQuality === "1080p";
    const outW = shortsFrameMode ? (is1080 ? 1080 : 720) : is1080 ? 1920 : 1280;
    const outH = shortsFrameMode ? (is1080 ? 1920 : 1280) : is1080 ? 1080 : 720;
    const hasActive3d = Boolean(
      c3d && c3d.style.display !== "none" && c3d.width > 0 && c3d.height > 0
    );
    const hasEmpty2d = !c2d || c2d.width <= 0 || c2d.height <= 0 || c2d.dataset.empty === "1";
    const canUseDirectWebGL = Boolean(hasActive3d && !showTitleRef.current && hasEmpty2d);

    let comp: HTMLCanvasElement | null = null;
    let ctx: CanvasRenderingContext2D | null = null;
    let titleCanvas: HTMLCanvasElement | null = null;
    let lastDrawMs = 0;

    if (!canUseDirectWebGL) {
      comp = document.createElement("canvas");
      comp.width = outW;
      comp.height = outH;
      ctx = comp.getContext("2d", { alpha: false, desynchronized: true });
      if (!ctx) return;

      // Pre-render static title banner ONCE before recording so shadowBlur never runs per frame
      if (showTitleRef.current) {
        const scale = is1080 ? 1 : 720 / 1080;
        const bannerH = Math.round(outH * 0.28);
        titleCanvas = document.createElement("canvas");
        titleCanvas.width = outW;
        titleCanvas.height = bannerH;
        const tCtx = titleCanvas.getContext("2d");
        if (tCtx) {
          const topY = shortsFrameMode
            ? Math.round(outH * 0.165)
            : Math.round(outH * 0.105);
          tCtx.textAlign = "center";
          tCtx.textBaseline = "middle";
          tCtx.shadowColor = "rgba(8, 12, 20, 0.72)";
          tCtx.shadowBlur = Math.round(14 * scale);
          tCtx.shadowOffsetY = Math.round(3 * scale);
          const headText = headlineRef.current.trim();
          if (headText) {
            tCtx.font = `800 ${Math.round((shortsFrameMode ? 58 : 48) * scale)}px "Inter", system-ui, sans-serif`;
            tCtx.fillStyle = "#FFFFFF";
            tCtx.fillText(headText, outW * 0.5, topY);
          }
          const subText = songTitleRef.current.trim();
          if (subText) {
            tCtx.font = `800 ${Math.round((shortsFrameMode ? 44 : 36) * scale)}px "Inter", system-ui, sans-serif`;
            tCtx.fillStyle = accentRef.current || "#58D5FF";
            tCtx.fillText(subText, outW * 0.5, topY + Math.round((shortsFrameMode ? 68 : 54) * scale));
          }
        }
      }
    }

    const drawComposite = (nowMs: number) => {
      rafRef.current = requestAnimationFrame(drawComposite);
      if (!ctx) return;
      // Throttle WebGL->2D composite readback strictly to ~30fps (cuts GPU copy cost in half)
      if (nowMs - lastDrawMs < 32) return;
      lastDrawMs = nowMs;

      if (c3d && c3d.style.display !== "none" && c3d.width > 0 && c3d.height > 0) {
        ctx.drawImage(c3d, 0, 0, outW, outH);
      } else {
        ctx.fillStyle = "#11151e";
        ctx.fillRect(0, 0, outW, outH);
      }
      if (c2d && c2d.width > 0 && c2d.height > 0 && c2d.dataset.empty !== "1") {
        ctx.drawImage(c2d, 0, 0, outW, outH);
      }
      if (titleCanvas) {
        ctx.drawImage(titleCanvas, 0, 0);
      }
    };

    const launchRecorder = () => {
      let vStream: MediaStream;
      if (canUseDirectWebGL && c3d) {
        // Zero-copy direct WebGL stream (no 2D canvas blit, no CPU readback!)
        vStream = c3d.captureStream(30);
      } else {
        drawComposite(performance.now());
        vStream = comp!.captureStream(30);
      }
      const tracks: MediaStreamTrack[] = [...vStream.getVideoTracks()];
      if (audioStream) {
        tracks.push(...audioStream.getAudioTracks());
      }
      const combined = new MediaStream(tracks);
      const mimeType =
        [
          'video/mp4; codecs="avc1.42E01E,mp4a.40.2"',
          "video/mp4",
          "video/webm; codecs=h264,opus",
          "video/webm; codecs=vp8,opus",
          "video/webm; codecs=vp9,opus",
          "video/webm",
        ].find((m) => typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported(m)) ??
        "video/webm";

      chunksRef.current = [];
      const rec = new MediaRecorder(combined, {
        mimeType,
        videoBitsPerSecond: is1080 ? 7_500_000 : 5_000_000,
        audioBitsPerSecond: 192_000,
      });
      rec.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      rec.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: mimeType });
        const ext = mimeType.includes("mp4") ? "mp4" : "webm";
        const slug = (songTitleRef.current || "session")
          .replace(/[^a-zA-Z0-9_-]+/g, "_")
          .replace(/^_+|_+$/g, "")
          .slice(0, 40);
        const filename = `Orbital_Chime_${slug || "Studio"}_${shortsFrameMode ? "9x16" : "16x9"}.${ext}`;
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        a.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 5000);
        setRecToast(
          locale === "vi" ? `Đã tải xuống ${filename}` : `Saved ${filename}`
        );
        window.setTimeout(() => setRecToast(null), 3600);
      };

      recorderRef.current = rec;
      rec.start(1000);
      setIsRecording(true);
      if (autoStopSec && autoStopSec > 0) {
        autoStopRef.current = window.setTimeout(() => {
          stopRecording();
        }, Math.round(autoStopSec * 1000));
      }
      const startedAt = Date.now();
      let lastSec = 0;
      setRecElapsedSec(0);
      timerRef.current = window.setInterval(() => {
        const nextSec = Math.floor((Date.now() - startedAt) / 1000);
        if (nextSec !== lastSec) {
          lastSec = nextSec;
          setRecElapsedSec(nextSec);
        }
      }, 500);
    };

    if (restartFromZero) {
      onRestartSongFromZero();
      window.setTimeout(launchRecorder, 140);
    } else {
      launchRecorder();
    }
  };

  if (!active && !isRecording && !recToast) return null;

  const mm = Math.floor(recElapsedSec / 60);
  const ss = String(recElapsedSec % 60).padStart(2, "0");

  return (
    <>
      {/* Clean Cycles-style Showcase Title inside top-safe-zone */}
      {active && showTitle && (
        <div
          style={{
            position: "absolute",
            top: shortsFrameMode ? "13.5%" : "11%",
            left: "50%",
            transform: "translateX(-50%)",
            zIndex: 18,
            pointerEvents: "none",
            textAlign: "center",
            width: "88%",
            maxWidth: 520,
            userSelect: "none",
          }}
        >
          {headline.trim() && (
            <div
              style={{
                fontSize: shortsFrameMode ? "clamp(19px, 3.1vh, 28px)" : "clamp(20px, 2.8vw, 32px)",
                fontWeight: 800,
                color: "#FFFFFF",
                letterSpacing: "-0.02em",
                lineHeight: 1.12,
                textShadow: "0 3px 16px rgba(6, 10, 18, 0.72), 0 1px 3px rgba(0, 0, 0, 0.85)",
              }}
            >
              {headline}
            </div>
          )}
          {songTitle && (
            <div
              style={{
                marginTop: 5,
                display: "inline-flex",
                alignItems: "center",
                gap: 7,
                fontSize: shortsFrameMode ? "clamp(14px, 2.2vh, 20px)" : "clamp(15px, 2vw, 22px)",
                fontWeight: 800,
                color: accentHex || "#58D5FF",
                letterSpacing: "-0.01em",
                textShadow: "0 2px 14px rgba(6, 10, 18, 0.78), 0 1px 2px rgba(0, 0, 0, 0.9)",
              }}
            >
              <span
                style={{
                  width: 8,
                  height: 8,
                  borderRadius: "50%",
                  backgroundColor: accentHex || "#58D5FF",
                  boxShadow: `0 0 12px ${accentHex || "#58D5FF"}`,
                  display: "inline-block",
                }}
              />
              <span>{songTitle}</span>
            </div>
          )}
        </div>
      )}

      {/* Compact Studio Controls Bar (stays outside recorded canvas, hidden in full Cinema unless recording) */}
      {(active || isRecording) && (!hudHidden || isRecording || alwaysShowControls) && (
        <div
          className="hud-surface"
          style={{
            position: "fixed",
            top: 112,
            right: 16,
            zIndex: 42,
            display: "flex",
            flexDirection: "column",
            gap: 6,
            padding: "8px 10px",
            borderRadius: 10,
            minWidth: 196,
            border: "1px solid rgba(255, 255, 255, 0.12)",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
            <span
              style={{
                fontSize: 10.5,
                fontWeight: 700,
                letterSpacing: "0.06em",
                textTransform: "uppercase",
                color: "#CBD5E1",
              }}
            >
              {shortsFrameMode ? "SHORTS 9:16" : "STUDIO REC"}
            </span>
            {!isRecording && (
              <button
                type="button"
                onClick={onExitShowcase}
                className="hw-btn"
                style={{ padding: "2px 6px", fontSize: 10.5, fontWeight: 600 }}
                title={locale === "vi" ? "Thoát khung Shorts 9:16" : "Exit 9:16 Shorts Frame"}
              >
                ✕
              </button>
            )}
          </div>

          <div style={{ display: "flex", gap: 5 }}>
            <button
              type="button"
              onClick={() => startRecording(true)}
              className="hw-btn"
              style={{
                flex: 1,
                padding: "6px 8px",
                fontSize: 11.5,
                fontWeight: 700,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: 6,
                background: isRecording
                  ? "rgba(239, 68, 68, 0.24)"
                  : "rgba(88, 213, 255, 0.16)",
                borderColor: isRecording
                  ? "rgba(248, 113, 113, 0.72)"
                  : "rgba(88, 213, 255, 0.48)",
                color: isRecording ? "#FCA5A5" : "#E0F7FF",
              }}
            >
              <span
                style={{
                  width: 8,
                  height: 8,
                  borderRadius: isRecording ? 2 : "50%",
                  backgroundColor: isRecording ? "#EF4444" : "#38BDF8",
                  boxShadow: isRecording ? "0 0 8px #EF4444" : "0 0 8px #38BDF8",
                  display: "inline-block",
                }}
              />
              <span>
                {isRecording
                  ? `${locale === "vi" ? "Dừng" : "Stop"} ${mm}:${ss}`
                  : locale === "vi"
                    ? "Quay từ 0:00"
                    : "Record 0:00"}
              </span>
            </button>
          </div>

          {!isRecording && shortsFrameMode && (
            <a
              href="/exports/astronomia_edm_9x16.mp4"
              download="Astronomia_EDM_Marble_9x16.mp4"
              className="hw-btn"
              style={{
                padding: "6px 8px",
                fontSize: 11,
                fontWeight: 700,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: 6,
                textDecoration: "none",
                background: "rgba(16, 185, 129, 0.16)",
                borderColor: "rgba(52, 211, 153, 0.52)",
                color: "#A7F3D0",
              }}
              title={
                locale === "vi"
                  ? "Tải sẵn video EDM Astronomia (Coffin Dance) 9:16 có nhạc để đăng TikTok / YouTube Shorts"
                  : "Download ready-to-post 9:16 Astronomia EDM vertical video with audio"
              }
            >
              <span>⬇</span>
              <span>
                {locale === "vi" ? "Tải Video EDM 9:16" : "Download EDM 9:16"}
              </span>
            </a>
          )}

          {!isRecording && (
            <div style={{ display: "flex", alignItems: "center", gap: 5 }}>
              <button
                type="button"
                onClick={() => setRecQuality((q) => (q === "720p" ? "1080p" : "720p"))}
                className="hw-btn"
                style={{ padding: "4px 7px", fontSize: 10.5, fontWeight: 700 }}
                title={
                  locale === "vi"
                    ? "720p quay mượt hơn nhiều trên máy yếu; 1080p sắc nét tối đa"
                    : "720p records much smoother on integrated GPUs; 1080p for max sharpness"
                }
              >
                {recQuality}
              </button>
              <button
                type="button"
                onClick={() => setShowTitle((v) => !v)}
                className={`hw-btn ${showTitle ? "is-selected" : ""}`}
                style={{ flex: 1, padding: "4px 6px", fontSize: 10.5, fontWeight: 600 }}
              >
                {locale === "vi" ? (showTitle ? "Tiêu đề: Bật" : "Tiêu đề: Tắt") : showTitle ? "Title: On" : "Title: Off"}
              </button>
              {showTitle && (
                <button
                  type="button"
                  onClick={() => setEditingTitle((v) => !v)}
                  className={`hw-btn ${editingTitle ? "is-selected" : ""}`}
                  style={{ padding: "4px 7px", fontSize: 10.5, fontWeight: 600 }}
                >
                  {locale === "vi" ? "Sửa" : "Edit"}
                </button>
              )}
            </div>
          )}

          {!isRecording && showTitle && editingTitle && (
            <input
              type="text"
              value={headline}
              onChange={(e) => setHeadline(e.target.value)}
              placeholder={locale === "vi" ? "Tiêu đề video..." : "Video headline..."}
              maxLength={48}
              style={{
                width: "100%",
                padding: "5px 7px",
                borderRadius: 6,
                border: "1px solid rgba(255,255,255,0.16)",
                background: "rgba(15, 20, 30, 0.85)",
                color: "#F8FAFC",
                fontSize: 11.5,
                outline: "none",
              }}
            />
          )}

          {!isRecording && (
            <div style={{ display: "flex", alignItems: "center", gap: 5 }}>
              <button
                type="button"
                onClick={() =>
                  onChangeWallSignature(wallSignature.trim() ? "" : "@OrbitalChime")
                }
                className={`hw-btn ${wallSignature.trim() ? "is-selected" : ""}`}
                style={{ flex: 1, padding: "4px 6px", fontSize: 10.5, fontWeight: 600 }}
                title={
                  locale === "vi"
                    ? "In chữ ký thương hiệu mờ trực tiếp lên mặt tường 3D"
                    : "Stamp subtle world-space channel signature onto the 3D gallery wall"
                }
              >
                {locale === "vi"
                  ? wallSignature.trim()
                    ? "Chữ tường: Bật"
                    : "Chữ tường: Tắt"
                  : wallSignature.trim()
                    ? "Wall Sign: On"
                    : "Wall Sign: Off"}
              </button>
              <button
                type="button"
                onClick={onToggleClimaxFx}
                className={`hw-btn ${climaxFxEnabled ? "is-selected" : ""}`}
                style={{ padding: "4px 7px", fontSize: 10.5, fontWeight: 600 }}
                title={
                  locale === "vi"
                    ? "Tia lửa vật lý khi đánh nhanh đoạn cao trào"
                    : "Physical ember flame burst during rapid-fire climax passages"
                }
              >
                {locale === "vi"
                  ? climaxFxEnabled
                    ? "Lửa: Bật"
                    : "Lửa: Tắt"
                  : climaxFxEnabled
                    ? "Embers"
                    : "No FX"}
              </button>
            </div>
          )}

          {!isRecording && wallSignature.trim().length > 0 && (
            <input
              type="text"
              value={wallSignature}
              onChange={(e) => onChangeWallSignature(e.target.value)}
              placeholder="@OrbitalChime"
              maxLength={32}
              style={{
                width: "100%",
                padding: "5px 7px",
                borderRadius: 6,
                border: "1px solid rgba(255,255,255,0.16)",
                background: "rgba(15, 20, 30, 0.85)",
                color: "#F8FAFC",
                fontSize: 11.5,
                outline: "none",
              }}
            />
          )}
        </div>
      )}

      {/* Save toast */}
      {recToast && (
        <div
          className="hud-surface"
          style={{
            position: "fixed",
            bottom: 84,
            left: "50%",
            transform: "translateX(-50%)",
            zIndex: 55,
            padding: "7px 14px",
            borderRadius: 999,
            fontSize: 12,
            fontWeight: 600,
            color: "#BAE6FD",
            border: "1px solid rgba(56, 189, 248, 0.45)",
          }}
        >
          ✓ {recToast}
        </div>
      )}
    </>
  );
};
