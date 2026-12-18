import { useCallback, useEffect, useState } from "react";

/**
 * Cỡ chữ đọc bài – DÙNG CHUNG với Phòng đọc Landing (public/landing/reading-enhance.js):
 *  - "rx-fs"  = cỡ chữ văn bản (px), "rx-qfs" = cỡ chữ câu hỏi (px), cùng localStorage của domain.
 *  - Chưa chỉnh lần nào → để CSS tự co giãn theo màn hình (.read-* trong styles.css, phương án A).
 *  - Đã chỉnh → ghi biến CSS --read-fs / --read-qfs / --read-vi lên <html> (ghi đè cỡ co giãn).
 */
const FS_KEY = "rx-fs";
const QFS_KEY = "rx-qfs";
const EVENT = "toeicpart7:read-size";
export const READ_FS_MIN = 14;
export const READ_FS_MAX = 28;

/** Mặc định theo bề rộng màn hình – khớp bảng phương án A (iPhone / iPad·Laptop / Máy tính bàn). */
export function defaultReadSizes(width = typeof window === "undefined" ? 1280 : window.innerWidth) {
  // Điện thoại: khớp thang chữ trong styles.css (@media max-width 639px): bài đọc 15px, câu hỏi 16px
  if (width < 640) return { fs: 15, qfs: 16 };
  if (width < 1280) return { fs: 18, qfs: 17 };
  return { fs: 19, qfs: 18 };
}

function readStored(key: string): number | null {
  try {
    const v = window.localStorage.getItem(key);
    const n = v == null ? NaN : parseFloat(v);
    return Number.isFinite(n) ? Math.min(READ_FS_MAX, Math.max(READ_FS_MIN, n)) : null;
  } catch {
    return null;
  }
}

function applyVars() {
  const root = document.documentElement;
  const fs = readStored(FS_KEY);
  const qfs = readStored(QFS_KEY);
  if (fs != null) {
    root.style.setProperty("--read-fs", `${fs}px`);
    root.style.setProperty("--read-vi", `${Math.max(READ_FS_MIN, fs - 2)}px`);
  } else {
    root.style.removeProperty("--read-fs");
    root.style.removeProperty("--read-vi");
  }
  if (qfs != null) root.style.setProperty("--read-qfs", `${qfs}px`);
  else root.style.removeProperty("--read-qfs");
}

/** Hook cho nút A− / A+: chỉnh đồng thời chữ văn bản và câu hỏi (mỗi lần 1px). */
export function useReadSize() {
  const [sizes, setSizes] = useState(() => defaultReadSizes());
  const [custom, setCustom] = useState(false);

  const sync = useCallback(() => {
    const def = defaultReadSizes();
    const fs = readStored(FS_KEY);
    const qfs = readStored(QFS_KEY);
    setSizes({ fs: fs ?? def.fs, qfs: qfs ?? def.qfs });
    setCustom(fs != null || qfs != null);
    applyVars();
  }, []);

  useEffect(() => {
    sync();
    const onStorage = (e: StorageEvent) => {
      if (e.key === FS_KEY || e.key === QFS_KEY) sync();
    };
    window.addEventListener(EVENT, sync);
    window.addEventListener("storage", onStorage);
    window.addEventListener("resize", sync);
    return () => {
      window.removeEventListener(EVENT, sync);
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("resize", sync);
    };
  }, [sync]);

  const bump = useCallback(
    (d: number) => {
      const clamp = (n: number) => Math.min(READ_FS_MAX, Math.max(READ_FS_MIN, n));
      try {
        window.localStorage.setItem(FS_KEY, String(clamp(sizes.fs + d)));
        window.localStorage.setItem(QFS_KEY, String(clamp(sizes.qfs + d)));
      } catch {
        // bỏ qua
      }
      window.dispatchEvent(new Event(EVENT));
    },
    [sizes]
  );

  const bumpPassage = useCallback(
    (d: number) => {
      const clamp = (n: number) => Math.min(READ_FS_MAX, Math.max(READ_FS_MIN, n));
      try {
        window.localStorage.setItem(FS_KEY, String(clamp(sizes.fs + d)));
      } catch {
        // bỏ qua
      }
      window.dispatchEvent(new Event(EVENT));
    },
    [sizes.fs]
  );

  const bumpQuestion = useCallback(
    (d: number) => {
      const clamp = (n: number) => Math.min(READ_FS_MAX, Math.max(READ_FS_MIN, n));
      try {
        window.localStorage.setItem(QFS_KEY, String(clamp(sizes.qfs + d)));
      } catch {
        // bỏ qua
      }
      window.dispatchEvent(new Event(EVENT));
    },
    [sizes.qfs]
  );

  const reset = useCallback(() => {
    try {
      window.localStorage.removeItem(FS_KEY);
      window.localStorage.removeItem(QFS_KEY);
    } catch {
      // bỏ qua
    }
    window.dispatchEvent(new Event(EVENT));
  }, []);

  return { fs: sizes.fs, qfs: sizes.qfs, custom, bump, bumpPassage, bumpQuestion, reset };
}

/** Nhóm nút A− [cỡ] A+ gọn, dùng trên thanh tiêu đề bài đọc. Bấm vào số để về cỡ mặc định. */
export function ReadSizeControl() {
  const { fs, custom, bump, reset } = useReadSize();
  return (
    <div className="flex shrink-0 items-center gap-0.5" role="group" aria-label="Cỡ chữ bài đọc">
      <button
        type="button"
        onClick={() => bump(-1)}
        disabled={fs <= READ_FS_MIN}
        className="btn btn-sm btn-white px-2"
        title="Giảm cỡ chữ"
        aria-label="Giảm cỡ chữ"
      >
        A−
      </button>
      <button
        type="button"
        onClick={reset}
        className={`min-w-9 rounded-md px-1 text-center text-xs font-semibold tabular-nums ${
          custom ? "text-indigo-700 underline decoration-dotted" : "text-muted-foreground"
        }`}
        title={custom ? "Bấm để về cỡ chữ mặc định" : "Cỡ chữ mặc định theo màn hình"}
      >
        {fs}px
      </button>
      <button
        type="button"
        onClick={() => bump(1)}
        disabled={fs >= READ_FS_MAX}
        className="btn btn-sm btn-white px-2"
        title="Tăng cỡ chữ"
        aria-label="Tăng cỡ chữ"
      >
        A+
      </button>
    </div>
  );
}
