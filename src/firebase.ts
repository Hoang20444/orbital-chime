import { initializeApp } from "firebase/app";
import {
  getAuth,
  getRedirectResult,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type User,
} from "firebase/auth";
import { doc, getDocFromServer, getFirestore } from "firebase/firestore";
import firebaseConfig from "../firebase-applet-config.json";

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: "select_account" });

export enum OperationType {
  CREATE = "create",
  UPDATE = "update",
  DELETE = "delete",
  LIST = "list",
  GET = "get",
  WRITE = "write",
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error("Firestore Error: ", JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function signInWithGoogle(): Promise<User | null> {
  try {
    const result = await signInWithPopup(auth, googleProvider);
    return result.user;
  } catch (err) {
    const code =
      typeof err === "object" && err !== null && "code" in err
        ? String((err as { code?: unknown }).code ?? "")
        : "";
    if (
      code === "auth/popup-blocked" ||
      code === "auth/operation-not-supported-in-this-environment"
    ) {
      await signInWithRedirect(auth, googleProvider);
      return null;
    }
    throw err;
  }
}

export async function resolveGoogleRedirectResult(): Promise<User | null> {
  const result = await getRedirectResult(auth);
  return result?.user ?? null;
}

export function formatAuthError(err: unknown, locale: "en" | "vi"): string | null {
  const code =
    typeof err === "object" && err !== null && "code" in err
      ? String((err as { code?: unknown }).code ?? "")
      : "";
  const msg = err instanceof Error ? err.message : String(err);

  if (
    code === "auth/popup-closed-by-user" ||
    code === "auth/cancelled-popup-request" ||
    msg.includes("popup-closed-by-user")
  ) {
    return null;
  }

  console.error("[OrbitalChime Auth]", code || msg, err);

  const host = typeof window !== "undefined" ? window.location.hostname : "";

  switch (code) {
    case "auth/unauthorized-domain": {
      const hint =
        host === "127.0.0.1"
          ? locale === "vi"
            ? " Hãy mở app bằng http://localhost thay vì 127.0.0.1."
            : " Try opening http://localhost instead of 127.0.0.1."
          : "";
      return locale === "vi"
        ? `Domain "${host || "hiện tại"}" chưa được cấp phép trong Firebase Authorized Domains.${hint}`
        : `Domain "${host || "current"}" is not in Firebase Authorized Domains.${hint}`;
    }
    case "auth/popup-blocked":
      return locale === "vi"
        ? "Trình duyệt đang chặn cửa sổ đăng nhập Google. Vui lòng bật pop-up và thử lại."
        : "Your browser blocked the Google sign-in pop-up. Please allow pop-ups and try again.";
    case "auth/network-request-failed":
      return locale === "vi"
        ? "Lỗi mạng hoặc trình chặn quảng cáo đang chặn đăng nhập Google."
        : "Network error or blocker prevented Google sign-in.";
    case "auth/operation-not-allowed":
      return locale === "vi"
        ? "Đăng nhập Google chưa được bật trong Firebase Authentication."
        : "Google Sign-In is not enabled in Firebase Authentication.";
    default:
      if (code) {
        return locale === "vi"
          ? `Đăng nhập thất bại (${code}).`
          : `Sign-in failed (${code}).`;
      }
      return locale === "vi"
        ? "Đăng nhập chưa hoàn tất. Vui lòng thử lại."
        : "Sign-in did not complete. Please try again.";
  }
}

export async function signOutUser(): Promise<void> {
  await signOut(auth);
}

async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, "test", "connection"));
  } catch (error) {
    if (error instanceof Error && error.message.includes("the client is offline")) {
      console.error("Please check your Firebase configuration.");
    }
  }
}

void testConnection();
