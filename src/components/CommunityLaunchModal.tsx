import React, { useEffect, useMemo, useState } from "react";
import {
  buildVietQrUrl,
  hasAnySupportChannel,
  loadCreatorSupportConfig,
  sanitizeHttpsUrl,
  saveCreatorSupportConfig,
  VIETQR_BANKS,
  type CreatorSupportConfig,
} from "../config/creatorSupport.ts";
import type { Locale } from "../i18n.ts";

interface CommunityLaunchModalProps {
  locale: Locale;
  isMobile: boolean;
  mode: "songs" | "create";
  activeSongId: string | null;
  activeSongTitle: string;
  activeSongIsPublic: boolean;
  isCreator: boolean;
  onBuildShareUrl: () => string;
  onSignInGoogle: () => void;
  onClose: () => void;
}

type ModalTab = "share" | "support";

export const CommunityLaunchModal: React.FC<CommunityLaunchModalProps> = ({
  locale,
  isMobile,
  mode,
  activeSongTitle,
  activeSongIsPublic,
  isCreator,
  onBuildShareUrl,
  onSignInGoogle,
  onClose,
}) => {
  const [tab, setTab] = useState<ModalTab>("share");
  const [coverFailed, setCoverFailed] = useState(false);
  const [qrFailed, setQrFailed] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [supportConfig, setSupportConfig] = useState<CreatorSupportConfig>(() =>
    loadCreatorSupportConfig()
  );
  const [editingSupport, setEditingSupport] = useState(false);
  const [draft, setDraft] = useState<CreatorSupportConfig>(supportConfig);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const shareUrl = useMemo(() => onBuildShareUrl(), [onBuildShareUrl]);

  const socialCaption = useMemo(() => {
    const songLine =
      mode === "songs" && activeSongTitle
        ? locale === "vi"
          ? `Đang nghe "${activeSongTitle}" trên cỗ máy bi nhạc vật lý 3D Orbital Chime`
          : `Listening to "${activeSongTitle}" on the 3D physics marble music machine Orbital Chime`
        : locale === "vi"
          ? "Tự thiết kế cỗ máy bi nhạc vật lý 3D trên trình duyệt với Orbital Chime"
          : "Built a 3D physics marble music machine right in the browser with Orbital Chime";
    const cta =
      locale === "vi"
        ? `Chơi thử miễn phí ngay tại: ${shareUrl}`
        : `Play free in your browser: ${shareUrl}`;
    const tags =
      "#OrbitalChime #MarbleMusic #MusicMachine #IndieGame #Satisfying #3DAudio";
    return `${songLine}\n${cta}\n${tags}`;
  }, [activeSongTitle, locale, mode, shareUrl]);

  const kofiHref = sanitizeHttpsUrl(supportConfig.kofiUrl);
  const bmcHref = sanitizeHttpsUrl(supportConfig.buyMeACoffeeUrl);
  const paypalHref = sanitizeHttpsUrl(supportConfig.paypalUrl);
  const vietQrUrl = buildVietQrUrl(supportConfig);
  const hasSupport = hasAnySupportChannel(supportConfig);
  const canNativeShare =
    typeof navigator !== "undefined" && typeof navigator.share === "function";

  const copyText = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // Clipboard may be restricted inside some iframes; still show confirmation
    }
    setCopiedKey(key);
    window.setTimeout(() => {
      setCopiedKey((cur) => (cur === key ? null : cur));
    }, 1800);
  };

  const handleNativeShare = async () => {
    if (!canNativeShare) {
      await copyText(shareUrl, "link");
      return;
    }
    try {
      await navigator.share({
        title: "Orbital Chime — Kinetic 3D Marble Music Machine",
        text:
          locale === "vi"
            ? `Nghe thử "${activeSongTitle}" trên cỗ máy bi nhạc 3D Orbital Chime`
            : `Try "${activeSongTitle}" on Orbital Chime 3D Marble Music Machine`,
        url: shareUrl,
      });
    } catch {
      // User cancelled native share sheet
    }
  };

  const handleSaveSupportConfig = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned: CreatorSupportConfig = {
      ...draft,
      kofiUrl: draft.kofiUrl.trim(),
      buyMeACoffeeUrl: draft.buyMeACoffeeUrl.trim(),
      paypalUrl: draft.paypalUrl.trim(),
      vietQrBankId: draft.vietQrBankId.trim().toUpperCase(),
      vietQrAccountNo: draft.vietQrAccountNo.trim(),
      vietQrAccountName: draft.vietQrAccountName.trim(),
    };
    saveCreatorSupportConfig(cleaned);
    setSupportConfig(cleaned);
    setQrFailed(false);
    setEditingSupport(false);
  };

  const inputStyle: React.CSSProperties = {
    width: "100%",
    backgroundColor: "#1B1B1F",
    border: "1px solid var(--border-strong)",
    borderRadius: 7,
    padding: "8px 10px",
    fontSize: 12.5,
    color: "var(--ink)",
    fontFamily: "inherit",
    outline: "none",
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={locale === "vi" ? "Chia sẻ & Ủng hộ tác giả" : "Share & Support Creator"}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 70,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: isMobile ? 12 : 24,
        backgroundColor: "rgba(6, 6, 8, 0.74)",
        backdropFilter: "blur(8px)",
        WebkitBackdropFilter: "blur(8px)",
        pointerEvents: "auto",
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        style={{
          width: isMobile ? "100%" : 500,
          maxWidth: "100%",
          maxHeight: "calc(100dvh - 32px)",
          overflowY: "auto",
          backgroundColor: "#141417",
          border: "1px solid var(--border-strong)",
          borderRadius: 12,
          padding: isMobile ? 16 : 20,
          boxShadow: "0 24px 64px rgba(0, 0, 0, 0.72)",
          display: "flex",
          flexDirection: "column",
          gap: 16,
          color: "var(--ink)",
        }}
      >
        {/* Header */}
        <div
          style={{
            display: "flex",
            alignItems: "flex-start",
            justifyContent: "space-between",
            gap: 12,
          }}
        >
          <div style={{ display: "flex", flexDirection: "column", gap: 3 }}>
            <h2
              style={{
                margin: 0,
                fontSize: 16,
                fontWeight: 700,
                letterSpacing: "-0.015em",
                color: "var(--ink)",
              }}
            >
              {locale === "vi" ? "Chia sẻ & Ủng hộ" : "Share & Support"}
            </h2>
            <p
              style={{
                margin: 0,
                fontSize: 12,
                color: "var(--slate)",
                lineHeight: 1.45,
              }}
            >
              {locale === "vi"
                ? "Orbital Chime · Cỗ máy bi nhạc vật lý 3D chạy trực tiếp trên trình duyệt"
                : "Orbital Chime · Real-physics 3D marble music machine in your browser"}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={locale === "vi" ? "Đóng" : "Close"}
            className="hw-btn"
            style={{
              width: 32,
              height: 32,
              padding: 0,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 13,
              flexShrink: 0,
            }}
          >
            ✕
          </button>
        </div>

        {/* Segmented Tab Switcher */}
        <div
          role="tablist"
          style={{
            display: "grid",
            gridTemplateColumns: "1fr 1fr",
            gap: 4,
            padding: 3,
            backgroundColor: "#0D0D10",
            border: "1px solid var(--border)",
            borderRadius: 8,
          }}
        >
          <button
            type="button"
            role="tab"
            aria-selected={tab === "share"}
            onClick={() => setTab("share")}
            style={{
              border:
                tab === "share"
                  ? "1px solid rgba(213, 190, 151, 0.42)"
                  : "1px solid transparent",
              backgroundColor: tab === "share" ? "#22211E" : "transparent",
              color: tab === "share" ? "#F7F3EB" : "var(--slate)",
              fontWeight: 600,
              fontSize: 12.5,
              padding: "7px 12px",
              borderRadius: 6,
              cursor: "pointer",
              whiteSpace: "nowrap",
              transition: "background-color 150ms ease, color 150ms ease",
            }}
          >
            {locale === "vi" ? "Chia sẻ trò chơi" : "Share Game"}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "support"}
            onClick={() => setTab("support")}
            style={{
              border:
                tab === "support"
                  ? "1px solid rgba(213, 190, 151, 0.42)"
                  : "1px solid transparent",
              backgroundColor: tab === "support" ? "#22211E" : "transparent",
              color: tab === "support" ? "#F7F3EB" : "var(--slate)",
              fontWeight: 600,
              fontSize: 12.5,
              padding: "7px 12px",
              borderRadius: 6,
              cursor: "pointer",
              whiteSpace: "nowrap",
              transition: "background-color 150ms ease, color 150ms ease",
            }}
          >
            {locale === "vi" ? "Ủng hộ tác giả" : "Support Creator"}
          </button>
        </div>

        {/* TAB 1: QUICK SHARE & SOCIAL CARD PREVIEW */}
        {tab === "share" && (
          <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            {/* Social Card Preview */}
            <div
              style={{
                borderRadius: 9,
                overflow: "hidden",
                border: "1px solid var(--border)",
                backgroundColor: "#0E0E11",
              }}
            >
              <div
                style={{
                  position: "relative",
                  width: "100%",
                  aspectRatio: "16 / 9",
                  background:
                    "radial-gradient(circle at 50% 42%, rgba(213, 190, 151, 0.16), #0B0B0D 72%)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  overflow: "hidden",
                }}
              >
                {!coverFailed ? (
                  <img
                    src="./og-cover.jpg"
                    alt="Orbital Chime 3D kinetic marble music machine cover artwork"
                    referrerPolicy="no-referrer"
                    onError={() => setCoverFailed(true)}
                    style={{
                      width: "100%",
                      height: "100%",
                      objectFit: "cover",
                      display: "block",
                    }}
                  />
                ) : (
                  <div
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "center",
                      gap: 8,
                      color: "#D5BE97",
                    }}
                  >
                    <svg width="36" height="36" viewBox="0 0 24 24" fill="none">
                      <circle cx="12" cy="12" r="9" stroke="#A1A1AA" strokeWidth="1.8" />
                      <circle cx="12" cy="12" r="4" fill="#D5BE97" />
                    </svg>
                    <span style={{ fontSize: 13, fontWeight: 600 }}>Orbital Chime</span>
                  </div>
                )}
                <div
                  style={{
                    position: "absolute",
                    inset: 0,
                    background:
                      "linear-gradient(to top, rgba(11,11,13,0.92) 0%, rgba(11,11,13,0.28) 45%, transparent 100%)",
                    display: "flex",
                    flexDirection: "column",
                    justifyContent: "flex-end",
                    padding: "12px 14px",
                    gap: 2,
                  }}
                >
                  <span
                    style={{
                      fontSize: 13.5,
                      fontWeight: 700,
                      color: "#F7F3EB",
                    }}
                  >
                    Orbital Chime — Kinetic 3D Marble Music Machine
                  </span>
                  <span style={{ fontSize: 11.5, color: "#D4D4D8" }}>
                    {mode === "songs" && activeSongIsPublic
                      ? locale === "vi"
                        ? `Liên kết mở thẳng bài: ${activeSongTitle}`
                        : `Direct link opens: ${activeSongTitle}`
                      : locale === "vi"
                        ? "Thư viện nhạc không bản quyền · 22 thế giới 3D · Tự soạn nhạc"
                        : "Copyright-free library · 22 3D worlds · Built-in Song Studio"}
                  </span>
                </div>
              </div>
            </div>

            {/* Direct Link Copy Row */}
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <span style={{ fontSize: 11.5, fontWeight: 600, color: "var(--slate)" }}>
                {locale === "vi" ? "Liên kết chia sẻ trực tiếp" : "Direct share link"}
              </span>
              <div style={{ display: "flex", gap: 8 }}>
                <input
                  type="text"
                  readOnly
                  value={shareUrl}
                  aria-label={locale === "vi" ? "Liên kết chia sẻ" : "Share URL"}
                  onFocus={(e) => e.currentTarget.select()}
                  className="mono"
                  style={{
                    ...inputStyle,
                    flex: 1,
                    minWidth: 0,
                    fontSize: 11.5,
                    color: "#D4D4D8",
                  }}
                />
                <button
                  type="button"
                  onClick={() => copyText(shareUrl, "link")}
                  className="hw-btn is-accent"
                  style={{
                    padding: "8px 14px",
                    fontSize: 12,
                    fontWeight: 700,
                    whiteSpace: "nowrap",
                    flexShrink: 0,
                  }}
                >
                  {copiedKey === "link"
                    ? locale === "vi"
                      ? "Đã chép"
                      : "Copied"
                    : locale === "vi"
                      ? "Chép link"
                      : "Copy Link"}
                </button>
              </div>
            </div>

            {/* Ready-to-post Short Video Caption */}
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 8,
                }}
              >
                <span style={{ fontSize: 11.5, fontWeight: 600, color: "var(--slate)" }}>
                  {locale === "vi"
                    ? "Mẫu mô tả đăng TikTok / Shorts / Reels"
                    : "Ready caption for TikTok / Shorts / Reels"}
                </span>
                <button
                  type="button"
                  onClick={() => copyText(socialCaption, "caption")}
                  className="hw-btn"
                  style={{
                    padding: "4px 10px",
                    fontSize: 11.5,
                    fontWeight: 600,
                    color: copiedKey === "caption" ? "#D5BE97" : "var(--ink)",
                  }}
                >
                  {copiedKey === "caption"
                    ? locale === "vi"
                      ? "Đã chép mẫu"
                      : "Caption copied"
                    : locale === "vi"
                      ? "Chép caption"
                      : "Copy caption"}
                </button>
              </div>
              <pre
                style={{
                  margin: 0,
                  padding: "10px 12px",
                  borderRadius: 8,
                  backgroundColor: "#0E0E11",
                  border: "1px solid var(--border)",
                  fontSize: 11.5,
                  lineHeight: 1.5,
                  color: "#D4D4D8",
                  whiteSpace: "pre-wrap",
                  wordBreak: "break-word",
                  fontFamily: "inherit",
                }}
              >
                {socialCaption}
              </pre>
            </div>

            {/* Native Share Action */}
            {canNativeShare && (
              <button
                type="button"
                onClick={handleNativeShare}
                className="hw-btn"
                style={{
                  padding: "9px 14px",
                  fontSize: 12.5,
                  fontWeight: 600,
                  width: "100%",
                }}
              >
                {locale === "vi" ? "Mở bảng chia sẻ của thiết bị" : "Open device share menu"}
              </button>
            )}
          </div>
        )}

        {/* TAB 2: SUPPORT CREATOR (KO-FI / BUY ME A COFFEE / PAYPAL / VIETQR) */}
        {tab === "support" && (
          <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            <p
              style={{
                margin: 0,
                fontSize: 12.5,
                lineHeight: 1.6,
                color: "#D4D4D8",
              }}
            >
              {locale === "vi" ? supportConfig.noteVi : supportConfig.noteEn}
            </p>

            {/* Active Payment / Tip Channels */}
            {hasSupport && !editingSupport && (
              <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                {(kofiHref || bmcHref || paypalHref) && (
                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "repeat(auto-fit, minmax(130px, 1fr))",
                      gap: 8,
                    }}
                  >
                    {kofiHref && (
                      <a
                        href={kofiHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="hw-btn is-accent"
                        style={{
                          textDecoration: "none",
                          padding: "10px 12px",
                          fontSize: 12.5,
                          fontWeight: 700,
                          textAlign: "center",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          gap: 6,
                        }}
                      >
                        <span>Ko-fi</span>
                        <span aria-hidden="true">↗</span>
                      </a>
                    )}
                    {bmcHref && (
                      <a
                        href={bmcHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="hw-btn is-accent"
                        style={{
                          textDecoration: "none",
                          padding: "10px 12px",
                          fontSize: 12.5,
                          fontWeight: 700,
                          textAlign: "center",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          gap: 6,
                        }}
                      >
                        <span>Buy Me a Coffee</span>
                        <span aria-hidden="true">↗</span>
                      </a>
                    )}
                    {paypalHref && (
                      <a
                        href={paypalHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="hw-btn"
                        style={{
                          textDecoration: "none",
                          padding: "10px 12px",
                          fontSize: 12.5,
                          fontWeight: 600,
                          textAlign: "center",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          gap: 6,
                        }}
                      >
                        <span>PayPal</span>
                        <span aria-hidden="true">↗</span>
                      </a>
                    )}
                  </div>
                )}

                {vietQrUrl && (
                  <div
                    style={{
                      border: "1px solid var(--border)",
                      borderRadius: 9,
                      backgroundColor: "#0E0E11",
                      padding: 14,
                      display: "flex",
                      flexDirection: isMobile ? "column" : "row",
                      alignItems: "center",
                      gap: 14,
                    }}
                  >
                    <div
                      style={{
                        width: 148,
                        height: 148,
                        borderRadius: 8,
                        backgroundColor: "#FFFFFF",
                        overflow: "hidden",
                        flexShrink: 0,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        padding: 4,
                      }}
                    >
                      {!qrFailed ? (
                        <img
                          src={vietQrUrl}
                          alt="VietQR bank transfer code"
                          referrerPolicy="no-referrer"
                          onError={() => setQrFailed(true)}
                          style={{
                            width: "100%",
                            height: "100%",
                            objectFit: "contain",
                            display: "block",
                          }}
                        />
                      ) : (
                        <span
                          style={{
                            fontSize: 11,
                            color: "#27272A",
                            textAlign: "center",
                            padding: 8,
                          }}
                        >
                          {supportConfig.vietQrBankId} · {supportConfig.vietQrAccountNo}
                        </span>
                      )}
                    </div>
                    <div
                      style={{
                        display: "flex",
                        flexDirection: "column",
                        gap: 6,
                        flex: 1,
                        minWidth: 0,
                        width: "100%",
                      }}
                    >
                      <span style={{ fontSize: 12.5, fontWeight: 700, color: "#F7F3EB" }}>
                        {locale === "vi" ? "Chuyển khoản VietQR" : "VietQR Transfer"}
                      </span>
                      <div
                        style={{
                          fontSize: 12,
                          color: "var(--slate)",
                          display: "flex",
                          flexDirection: "column",
                          gap: 2,
                        }}
                      >
                        <span>
                          {locale === "vi" ? "Ngân hàng: " : "Bank: "}
                          <strong style={{ color: "var(--ink)" }}>
                            {supportConfig.vietQrBankId}
                          </strong>
                        </span>
                        <span className="mono">
                          {locale === "vi" ? "STK: " : "Account: "}
                          <strong style={{ color: "#D5BE97" }}>
                            {supportConfig.vietQrAccountNo}
                          </strong>
                        </span>
                        {supportConfig.vietQrAccountName && (
                          <span>
                            {locale === "vi" ? "Chủ TK: " : "Holder: "}
                            <strong style={{ color: "var(--ink)" }}>
                              {supportConfig.vietQrAccountName}
                            </strong>
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => copyText(supportConfig.vietQrAccountNo, "stk")}
                        className="hw-btn"
                        style={{
                          padding: "6px 10px",
                          fontSize: 11.5,
                          fontWeight: 600,
                          alignSelf: "flex-start",
                          marginTop: 2,
                        }}
                      >
                        {copiedKey === "stk"
                          ? locale === "vi"
                            ? "Đã chép số tài khoản"
                            : "Account number copied"
                          : locale === "vi"
                            ? "Chép số tài khoản"
                            : "Copy account number"}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Empty State when no tip links are configured yet */}
            {!hasSupport && !editingSupport && (
              <div
                style={{
                  border: "1px solid var(--border)",
                  borderRadius: 9,
                  backgroundColor: "#0E0E11",
                  padding: 14,
                  display: "flex",
                  flexDirection: "column",
                  gap: 10,
                }}
              >
                <span style={{ fontSize: 12.5, color: "#D4D4D8", lineHeight: 1.55 }}>
                  {isCreator
                    ? locale === "vi"
                      ? "Chưa có kênh nhận ủng hộ nào được cấu hình. Hãy điền link Ko-fi, Buy Me a Coffee, PayPal hoặc VietQR của bạn ngay bên dưới."
                      : "No support channels configured yet. Add your Ko-fi, Buy Me a Coffee, PayPal, or VietQR details below."
                    : locale === "vi"
                      ? "Cách ủng hộ tuyệt vời nhất lúc này là chia sẻ Orbital Chime cho bạn bè hoặc đăng một đoạn nhạc bi lên mạng xã hội."
                      : "The best way to support Orbital Chime right now is sharing the game link with friends or posting a short marble clip."}
                </span>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  {isCreator ? (
                    <button
                      type="button"
                      onClick={() => {
                        setDraft(supportConfig);
                        setEditingSupport(true);
                      }}
                      className="hw-btn is-accent"
                      style={{ padding: "8px 12px", fontSize: 12, fontWeight: 700 }}
                    >
                      {locale === "vi" ? "Cài đặt kênh nhận ủng hộ" : "Configure Support Channels"}
                    </button>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => setTab("share")}
                        className="hw-btn is-accent"
                        style={{ padding: "8px 12px", fontSize: 12, fontWeight: 700 }}
                      >
                        {locale === "vi" ? "Qua tab Chia sẻ" : "Go to Share"}
                      </button>
                      <button
                        type="button"
                        onClick={onSignInGoogle}
                        className="hw-btn"
                        style={{ padding: "8px 12px", fontSize: 12, fontWeight: 600 }}
                      >
                        {locale === "vi"
                          ? "Đăng nhập (Dành cho tác giả)"
                          : "Creator Sign-In"}
                      </button>
                    </>
                  )}
                </div>
              </div>
            )}

            {/* Creator-only Toggle when links already exist */}
            {isCreator && hasSupport && !editingSupport && (
              <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                <button
                  type="button"
                  onClick={() => {
                    setDraft(supportConfig);
                    setEditingSupport(true);
                  }}
                  className="hw-btn"
                  style={{ padding: "6px 10px", fontSize: 11.5, fontWeight: 600 }}
                >
                  {locale === "vi" ? "Sửa link ủng hộ" : "Edit support links"}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    copyText(JSON.stringify(supportConfig, null, 2), "configJson")
                  }
                  className="hw-btn"
                  style={{ padding: "6px 10px", fontSize: 11.5, fontWeight: 600 }}
                >
                  {copiedKey === "configJson"
                    ? locale === "vi"
                      ? "Đã chép cấu hình"
                      : "Config copied"
                    : locale === "vi"
                      ? "Chép cấu hình xuất bản"
                      : "Copy release config"}
                </button>
              </div>
            )}

            {/* Creator Inline Editor */}
            {isCreator && editingSupport && (
              <form
                onSubmit={handleSaveSupportConfig}
                style={{
                  border: "1px solid var(--border)",
                  borderRadius: 9,
                  backgroundColor: "#0E0E11",
                  padding: 14,
                  display: "flex",
                  flexDirection: "column",
                  gap: 10,
                }}
              >
                <span style={{ fontSize: 12, fontWeight: 700, color: "#D5BE97" }}>
                  {locale === "vi"
                    ? "Thiết lập kênh nhận ủng hộ (Ko-fi / PayPal / VietQR)"
                    : "Configure Support Channels"}
                </span>

                <label style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                  <span style={{ fontSize: 11, color: "var(--slate)" }}>Ko-fi URL</span>
                  <input
                    type="url"
                    placeholder="https://ko-fi.com/yourname"
                    value={draft.kofiUrl}
                    onChange={(e) => setDraft({ ...draft, kofiUrl: e.target.value })}
                    style={inputStyle}
                  />
                </label>

                <label style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                  <span style={{ fontSize: 11, color: "var(--slate)" }}>
                    Buy Me a Coffee URL
                  </span>
                  <input
                    type="url"
                    placeholder="https://buymeacoffee.com/yourname"
                    value={draft.buyMeACoffeeUrl}
                    onChange={(e) =>
                      setDraft({ ...draft, buyMeACoffeeUrl: e.target.value })
                    }
                    style={inputStyle}
                  />
                </label>

                <label style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                  <span style={{ fontSize: 11, color: "var(--slate)" }}>PayPal.me URL</span>
                  <input
                    type="url"
                    placeholder="https://paypal.me/yourname"
                    value={draft.paypalUrl}
                    onChange={(e) => setDraft({ ...draft, paypalUrl: e.target.value })}
                    style={inputStyle}
                  />
                </label>

                <div
                  style={{
                    borderTop: "1px solid var(--border)",
                    paddingTop: 10,
                    display: "grid",
                    gridTemplateColumns: "1fr 1fr",
                    gap: 8,
                  }}
                >
                  <label style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                    <span style={{ fontSize: 11, color: "var(--slate)" }}>
                      {locale === "vi" ? "Ngân hàng VietQR" : "VietQR Bank"}
                    </span>
                    <select
                      value={draft.vietQrBankId}
                      onChange={(e) =>
                        setDraft({ ...draft, vietQrBankId: e.target.value })
                      }
                      style={inputStyle}
                    >
                      <option value="">
                        {locale === "vi" ? "— Không dùng —" : "— None —"}
                      </option>
                      {VIETQR_BANKS.map((bank) => (
                        <option key={bank.id} value={bank.id}>
                          {bank.label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                    <span style={{ fontSize: 11, color: "var(--slate)" }}>
                      {locale === "vi" ? "Số tài khoản" : "Account No."}
                    </span>
                    <input
                      type="text"
                      placeholder="0123456789"
                      value={draft.vietQrAccountNo}
                      onChange={(e) =>
                        setDraft({ ...draft, vietQrAccountNo: e.target.value })
                      }
                      style={inputStyle}
                    />
                  </label>
                </div>

                <label style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                  <span style={{ fontSize: 11, color: "var(--slate)" }}>
                    {locale === "vi" ? "Tên chủ tài khoản" : "Account Holder Name"}
                  </span>
                  <input
                    type="text"
                    placeholder="NGUYEN VAN A"
                    value={draft.vietQrAccountName}
                    onChange={(e) =>
                      setDraft({ ...draft, vietQrAccountName: e.target.value })
                    }
                    style={inputStyle}
                  />
                </label>

                <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 4 }}>
                  <button
                    type="button"
                    onClick={() => setEditingSupport(false)}
                    className="hw-btn"
                    style={{ padding: "7px 12px", fontSize: 12, fontWeight: 600 }}
                  >
                    {locale === "vi" ? "Hủy" : "Cancel"}
                  </button>
                  <button
                    type="submit"
                    className="hw-btn is-accent"
                    style={{ padding: "7px 14px", fontSize: 12, fontWeight: 700 }}
                  >
                    {locale === "vi" ? "Lưu hiển thị" : "Save"}
                  </button>
                </div>
              </form>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
