import { LogIn, LogOut, UserCheck } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { isInAppBrowser, signInWithGoogle, signOutUser, useAuthUser } from "@/lib/auth";
import { isFirebaseConfigured } from "@/lib/firebase";
import { syncProgressWithCloud, useSyncStatus } from "@/lib/progress";

/** Tự động đồng bộ tiến độ với Firestore ngay khi người dùng đăng nhập Gmail. */
export function CloudSyncWatcher() {
  const { user, ready } = useAuthUser();

  useEffect(() => {
    if (!ready || !user) return;
    void syncProgressWithCloud(user.uid, user.email ?? "");
  }, [ready, user]);

  return null;
}

/** Icon đăng nhập / đã đăng nhập gọn trên Header (không hiện tên/email, bấm để đăng xuất). */
export function HeaderAuthButton() {
  const { user, ready } = useAuthUser();
  const syncStatus = useSyncStatus();
  const [busy, setBusy] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const onDown = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [menuOpen]);

  if (!isFirebaseConfigured || !ready) return null;

  if (user) {
    const dotClass =
      syncStatus === "syncing"
        ? "bg-amber-500"
        : syncStatus === "error"
        ? "bg-rose-500"
        : "bg-emerald-500";

    const statusText =
      syncStatus === "syncing"
        ? "Đang đồng bộ..."
        : syncStatus === "error"
        ? "Mất kết nối — lưu tạm"
        : "Đã đồng bộ Firebase";

    return (
      <div ref={wrapRef} className="relative shrink-0">
        <button
          type="button"
          onClick={() => setMenuOpen((v) => !v)}
          aria-label="Tài khoản đã đăng nhập"
          aria-expanded={menuOpen}
          title={`${statusText} · Bấm để đăng xuất`}
          className="relative inline-flex h-8 w-8 items-center justify-center rounded-md border border-emerald-500/60 bg-emerald-50 text-emerald-700 transition hover:bg-emerald-100 dark:bg-emerald-950/40 dark:text-emerald-300 sm:h-9 sm:w-9"
        >
          <UserCheck className="h-4 w-4" />
          <span
            className={`absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full border-2 border-background ${dotClass}`}
          />
        </button>

        {menuOpen ? (
          <div className="absolute right-0 top-full z-50 mt-1.5 w-48 rounded-lg border border-border bg-card p-2 shadow-lg">
            <p className="px-2 py-1 text-xs font-medium text-muted-foreground">{statusText}</p>
            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                void signOutUser();
              }}
              className="mt-1 flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-xs font-semibold text-rose-600 transition hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Đăng xuất</span>
            </button>
          </div>
        ) : null}
      </div>
    );
  }

  const handleLogin = async () => {
    if (isInAppBrowser()) {
      window.alert(
        "Google chặn đăng nhập trong trình duyệt Zalo/Facebook. Vui lòng mở bằng Chrome hoặc Safari."
      );
      return;
    }
    setBusy(true);
    try {
      await signInWithGoogle();
    } catch {
      window.alert("Không đăng nhập được Google. Vui lòng thử lại.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <button
      type="button"
      disabled={busy}
      onClick={() => void handleLogin()}
      aria-label="Đăng nhập"
      title="Đăng nhập để lưu & đồng bộ tiến độ lên Firebase"
      className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-border bg-background text-foreground transition hover:bg-secondary disabled:opacity-50 sm:h-9 sm:w-9"
    >
      {busy ? <span className="text-xs font-semibold">...</span> : <LogIn className="h-4 w-4" />}
    </button>
  );
}
