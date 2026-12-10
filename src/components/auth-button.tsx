import { useEffect, useState } from "react";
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

/** Nút đăng nhập / trạng thái tài khoản Gmail gọn trên Header. */
export function HeaderAuthButton() {
  const { user, ready } = useAuthUser();
  const syncStatus = useSyncStatus();
  const [busy, setBusy] = useState(false);

  if (!isFirebaseConfigured || !ready) return null;

  if (user) {
    const label = user.displayName || user.email?.split("@")[0] || "Gmail";
    const syncIcon =
      syncStatus === "syncing" ? "⏳" : syncStatus === "error" ? "⚠️" : "☁️";

    return (
      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={() => void signOutUser()}
          className="inline-flex whitespace-nowrap items-center gap-1 rounded-md border border-border bg-secondary/70 px-2 py-1 text-xs font-medium text-foreground transition hover:bg-secondary sm:px-2.5 sm:py-1.5"
          title={`${user.email ?? ""} · Bấm để đăng xuất`}
        >
          <span>{syncIcon}</span>
          <span className="max-w-[84px] truncate sm:max-w-[120px]">{label}</span>
        </button>
      </div>
    );
  }

  const handleLogin = async () => {
    if (isInAppBrowser()) {
      window.alert("Google chặn đăng nhập trong trình duyệt Zalo/Facebook. Vui lòng mở bằng Chrome hoặc Safari.");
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
      className="whitespace-nowrap rounded-md border border-border bg-background px-2 py-1.5 text-xs font-semibold text-foreground transition hover:bg-secondary disabled:opacity-50 sm:px-2.5 sm:text-sm"
      title="Đăng nhập bằng Gmail để lưu & đồng bộ tiến độ lên Firebase"
    >
      {busy ? "..." : "Gmail"}
    </button>
  );
}
