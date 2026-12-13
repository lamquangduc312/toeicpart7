import { Lock, LogIn, MailCheck } from "lucide-react";
import { useState, type ReactNode } from "react";
import { isGmailUser, isInAppBrowser, signInWithGoogle, useAuthUser } from "@/lib/auth";
import { isFirebaseConfigured } from "@/lib/firebase";

export function Et24GmailGate({ children }: { children: ReactNode }) {
  const { user, ready } = useAuthUser();
  const [busy, setBusy] = useState(false);

  if (!ready) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <div className="card p-8 text-sm text-muted-foreground">Đang kiểm tra trạng thái đăng nhập Gmail...</div>
      </div>
    );
  }

  if (!isGmailUser(user)) {
    const handleLogin = async () => {
      if (isInAppBrowser()) {
        window.alert(
          "Trình duyệt trong Zalo / Facebook / Messenger chặn đăng nhập Google. Vui lòng mở trang này bằng Chrome hoặc Safari để đăng nhập Gmail."
        );
        return;
      }
      setBusy(true);
      try {
        await signInWithGoogle();
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Không thể đăng nhập Google";
        window.alert(msg);
      } finally {
        setBusy(false);
      }
    };

    return (
      <div className="mx-auto max-w-xl px-4 py-12 sm:py-16">
        <div className="card border-amber-200 bg-gradient-to-b from-amber-50/80 to-white p-6 text-center sm:p-8">
          <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl border-2 border-amber-300 bg-amber-100 text-amber-700">
            <Lock className="h-7 w-7" />
          </div>
          <h1 className="mt-4 font-display text-2xl font-extrabold text-slate-900">
            Khu vực Luyện đề ET24 dành riêng cho tài khoản Gmail
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            Để tham gia làm 10 đề <strong>ET24 Reading (Test 01–10)</strong>, theo dõi điểm quy đổi RC (5–495),
            đo tốc độ làm bài và đồng bộ tiến độ ôn tập <strong>620 → 750</strong>, bạn cần đăng nhập bằng tài khoản{" "}
            <span className="font-semibold text-indigo-600">@gmail.com</span>.
          </p>

          {user && user.email ? (
            <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
              Bạn đang đăng nhập bằng <strong>{user.email}</strong> (không phải tài khoản @gmail.com). Vui lòng chọn
              một tài khoản Gmail.
            </div>
          ) : null}

          {!isFirebaseConfigured ? (
            <div className="mt-5 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-800">
              Chưa cấu hình Firebase trong môi trường hiện tại nên chưa thể xác thực Gmail.
            </div>
          ) : (
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleLogin()}
              className="btn btn-indigo mt-6 inline-flex items-center gap-2 px-6 py-2.5 text-sm font-bold disabled:opacity-60"
            >
              <LogIn className="h-4 w-4" />
              <span>{busy ? "Đang mở đăng nhập..." : "Đăng nhập bằng Gmail để tham gia"}</span>
            </button>
          )}

          <div className="mt-5 flex items-center justify-center gap-2 text-xs text-muted-foreground">
            <MailCheck className="h-4 w-4 text-emerald-600" />
            <span>Tiến độ làm đề và câu sai sẽ tự động đồng bộ theo tài khoản Gmail của bạn.</span>
          </div>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
