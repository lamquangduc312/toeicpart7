import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type User,
} from "firebase/auth";
import { useEffect, useState } from "react";
import { auth } from "./firebase";

/** Trình duyệt nhúng trong Zalo / Facebook / Messenger… – Google chặn OAuth ở đây */
export function isInAppBrowser(): boolean {
  if (typeof navigator === "undefined") return false;
  return /Zalo|FBAN|FBAV|FB_IAB|FBIOS|Messenger|Instagram|Line\//i.test(navigator.userAgent);
}

export async function signInWithGoogle(): Promise<void> {
  if (!auth) throw new Error("Chưa cấu hình Firebase (.env.local)");
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });
  try {
    await signInWithPopup(auth, provider);
  } catch (err) {
    const code = (err as { code?: string }).code;
    if (
      code === "auth/popup-blocked" ||
      code === "auth/operation-not-supported-in-this-environment"
    ) {
      await signInWithRedirect(auth, provider);
      return;
    }
    if (code === "auth/popup-closed-by-user" || code === "auth/cancelled-popup-request") return;
    throw err;
  }
}

export function isGmailUser(user: User | null | undefined): boolean {
  if (!user) return false;
  const email = (user.email ?? "").trim().toLowerCase();
  return email.endsWith("@gmail.com");
}

export function signOutUser(): Promise<void> {
  return auth ? signOut(auth) : Promise.resolve();
}

export function useAuthUser(): { user: User | null; ready: boolean } {
  // Luôn bắt đầu "chưa sẵn sàng" để lần vẽ trên máy chủ (auth = null) và lần vẽ đầu trên trình duyệt
  // giống nhau (tránh lỗi hydration ở nút Đăng nhập); chỉ cập nhật sau khi đã chạy trên trình duyệt.
  const [state, setState] = useState<{ user: User | null; ready: boolean }>({
    user: null,
    ready: false,
  });

  useEffect(() => {
    if (!auth) {
      setState({ user: null, ready: true });
      return;
    }
    return onAuthStateChanged(auth, (user) => setState({ user, ready: true }));
  }, []);

  return state;
}
