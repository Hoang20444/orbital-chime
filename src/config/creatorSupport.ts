export interface CreatorSupportConfig {
  kofiUrl: string;
  buyMeACoffeeUrl: string;
  paypalUrl: string;
  vietQrBankId: string;
  vietQrAccountNo: string;
  vietQrAccountName: string;
  noteVi: string;
  noteEn: string;
}

/**
 * Default public support & donation channels bundled with your release.
 * Update these values before exporting/uploading to itch.io or web portals
 * so every visitor sees your live Ko-fi, Buy Me a Coffee, PayPal, or VietQR.
 */
export const DEFAULT_CREATOR_SUPPORT: CreatorSupportConfig = {
  kofiUrl: "",
  buyMeACoffeeUrl: "",
  paypalUrl: "",
  vietQrBankId: "",
  vietQrAccountNo: "",
  vietQrAccountName: "",
  noteVi:
    "Orbital Chime hoàn toàn miễn phí và không chèn quảng cáo gây phiền. Nếu trò chơi mang lại phút giây thư giãn cho bạn, hãy mời tác giả một tách cà phê để tiếp tục phát triển thêm thế giới và nhạc cụ mới.",
  noteEn:
    "Orbital Chime is free to play with no intrusive pop-ups. If these kinetic marble melodies brought you a calm moment, consider buying the creator a coffee to support new worlds and instruments.",
};

export const VIETQR_BANKS: Array<{ id: string; label: string }> = [
  { id: "VCB", label: "Vietcombank (VCB)" },
  { id: "TCB", label: "Techcombank (TCB)" },
  { id: "MB", label: "MB Bank (MB)" },
  { id: "ACB", label: "ACB" },
  { id: "BIDV", label: "BIDV" },
  { id: "ICB", label: "VietinBank (ICB)" },
  { id: "VPB", label: "VPBank (VPB)" },
  { id: "TPB", label: "TPBank (TPB)" },
  { id: "VIB", label: "VIB" },
  { id: "SHB", label: "SHB" },
  { id: "OCB", label: "OCB" },
  { id: "MSB", label: "MSB" },
];

const STORAGE_KEY = "orbital_chime_creator_support_v1";

export function sanitizeHttpsUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.toString();
    }
    return "";
  } catch {
    return "";
  }
}

export function loadCreatorSupportConfig(): CreatorSupportConfig {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_CREATOR_SUPPORT };
    const parsed = JSON.parse(raw) as Partial<CreatorSupportConfig>;
    return {
      kofiUrl: typeof parsed.kofiUrl === "string" ? parsed.kofiUrl : DEFAULT_CREATOR_SUPPORT.kofiUrl,
      buyMeACoffeeUrl:
        typeof parsed.buyMeACoffeeUrl === "string"
          ? parsed.buyMeACoffeeUrl
          : DEFAULT_CREATOR_SUPPORT.buyMeACoffeeUrl,
      paypalUrl:
        typeof parsed.paypalUrl === "string" ? parsed.paypalUrl : DEFAULT_CREATOR_SUPPORT.paypalUrl,
      vietQrBankId:
        typeof parsed.vietQrBankId === "string"
          ? parsed.vietQrBankId
          : DEFAULT_CREATOR_SUPPORT.vietQrBankId,
      vietQrAccountNo:
        typeof parsed.vietQrAccountNo === "string"
          ? parsed.vietQrAccountNo
          : DEFAULT_CREATOR_SUPPORT.vietQrAccountNo,
      vietQrAccountName:
        typeof parsed.vietQrAccountName === "string"
          ? parsed.vietQrAccountName
          : DEFAULT_CREATOR_SUPPORT.vietQrAccountName,
      noteVi:
        typeof parsed.noteVi === "string" && parsed.noteVi.trim()
          ? parsed.noteVi
          : DEFAULT_CREATOR_SUPPORT.noteVi,
      noteEn:
        typeof parsed.noteEn === "string" && parsed.noteEn.trim()
          ? parsed.noteEn
          : DEFAULT_CREATOR_SUPPORT.noteEn,
    };
  } catch {
    return { ...DEFAULT_CREATOR_SUPPORT };
  }
}

export function saveCreatorSupportConfig(config: CreatorSupportConfig): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
  } catch {
    // Ignore storage quota errors
  }
}

export function buildVietQrUrl(config: CreatorSupportConfig): string | null {
  const bank = config.vietQrBankId.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
  const acct = config.vietQrAccountNo.trim().replace(/[^A-Za-z0-9]/g, "");
  if (!bank || !acct) return null;
  const params = new URLSearchParams();
  if (config.vietQrAccountName.trim()) {
    params.set("accountName", config.vietQrAccountName.trim());
  }
  params.set("addInfo", "Ung ho Orbital Chime");
  return `https://img.vietqr.io/image/${encodeURIComponent(bank)}-${encodeURIComponent(acct)}-compact2.png?${params.toString()}`;
}

export function hasAnySupportChannel(config: CreatorSupportConfig): boolean {
  return Boolean(
    sanitizeHttpsUrl(config.kofiUrl) ||
      sanitizeHttpsUrl(config.buyMeACoffeeUrl) ||
      sanitizeHttpsUrl(config.paypalUrl) ||
      buildVietQrUrl(config)
  );
}
