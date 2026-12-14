import { Link, useRouterState } from "@tanstack/react-router";
import { Moon, Sun } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";
import { HeaderAuthButton } from "@/components/auth-button";
import { getAllWrongItems, useProgress } from "@/lib/progress";
import { useThemeMode } from "@/lib/theme";

export function SiteHeader({ slot }: { slot?: ReactNode } = {}) {
  const store = useProgress();
  const wrongCount = getAllWrongItems(store).length;
  const { darkMode, toggleDarkMode } = useThemeMode();

  // Ghi chiều cao Header vào biến CSS --header-h → các thanh dính (làm bài, ôn câu sai) đặt ngay bên dưới,
  // không bị Header che khi cuộn (Header đổi cao theo màn hình nên phải đo, không cố định).
  const headerRef = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = headerRef.current;
    if (!el) return;
    const root = document.documentElement;
    const set = () => root.style.setProperty("--header-h", `${el.offsetHeight}px`);
    set();
    const ro = new ResizeObserver(set);
    ro.observe(el);
    return () => {
      ro.disconnect();
      root.style.removeProperty("--header-h");
    };
  }, []);
  const location = useRouterState({ select: (s) => s.location });
  const pathname = location.pathname;
  const hash = location.hash;

  const activeTab = pathname.startsWith("/et24")
    ? "et24"
    : pathname.startsWith("/tu-vung")
    ? "vocab"
    : pathname.startsWith("/tien-do")
    ? "progress"
    : // TanStack Router trả hash KHÔNG có dấu "#" ("cach-hoc") – chuẩn hóa để so sánh được cả hai dạng
    pathname === "/" && hash.replace(/^#/, "") === "cach-hoc"
    ? "method"
    : "topics";

  // Mỗi tab một màu riêng khi đang chọn (giống toanlop5), dạng nút "bấm lún"
  const TAB_ACTIVE = {
    topics: "border-pink-700 bg-pink-500 text-white",
    et24: "border-amber-700 bg-amber-500 text-white",
    vocab: "border-teal-700 bg-teal-500 text-white",
    progress: "border-emerald-700 bg-emerald-500 text-white",
    method: "border-sky-800 bg-sky-600 text-white",
  } as const;

  const tabCls = (tab: keyof typeof TAB_ACTIVE) =>
    `whitespace-nowrap rounded-xl border-b-[3px] px-1.5 py-1.5 font-display text-[12px] font-bold min-[400px]:px-2 transition-all active:translate-y-[2px] active:border-b sm:px-3.5 sm:py-1.5 sm:text-[15px] ${
      activeTab === tab
        ? TAB_ACTIVE[tab]
        : "border-transparent text-slate-600 hover:bg-orange-50 hover:text-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 dark:hover:text-white"
    }`;

  return (
    <header ref={headerRef} className="sticky top-0 z-30 border-b-2 border-orange-100 bg-white/90 backdrop-blur">
      <div className="rainbow-bar h-1.5" />
      <div className="mx-auto flex w-full max-w-[1720px] items-center justify-between gap-1.5 px-2.5 py-2 sm:gap-4 sm:px-6 sm:py-2.5 lg:px-8">
        <Link to="/" className="flex shrink-0 items-center gap-2">
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl border-b-4 border-pink-700 bg-gradient-to-br from-orange-400 to-pink-500 font-display text-base font-extrabold text-white shadow-sm sm:h-10 sm:w-10 sm:text-lg">
            P7
          </span>
          <span className={`hidden min-w-0 leading-tight ${slot ? "2xl:block" : "md:block"}`}>
            <span className="block truncate font-display text-lg font-extrabold leading-none text-slate-800 dark:text-white">
              TOEIC <span className="text-sky-600 dark:text-sky-400">Part 7</span>
            </span>
          </span>
        </Link>
        {/* Khe giữa (vd. thanh điều khiển chuyên đề) – gộp vào cùng 1 dòng với Header trên màn hình lớn */}
        {slot ? <div className="hidden min-w-0 flex-1 items-center gap-2 lg:flex">{slot}</div> : null}
        <nav className="flex min-w-0 shrink-0 items-center gap-0 min-[400px]:gap-0.5 sm:gap-1.5">
          <Link to="/chuyen-de" className={tabCls("topics")}>
            Chuyên đề
          </Link>
          <Link to="/et24" className={tabCls("et24")}>
            ET24
          </Link>
          <Link to="/tu-vung" className={tabCls("vocab")}>
            Từ vựng
          </Link>
          <Link to="/tien-do" className={`inline-flex items-center gap-1 sm:gap-1.5 ${tabCls("progress")}`}>
            <span>Tiến độ</span>
            {wrongCount > 0 ? (
              <span className="rounded-full bg-rose-500 px-1.5 py-0.5 font-sans text-[10px] font-bold leading-none text-white ring-2 ring-white dark:ring-slate-900 sm:text-[11px]">
                {wrongCount}
              </span>
            ) : null}
          </Link>
          <button
            type="button"
            onClick={toggleDarkMode}
            title={darkMode ? "Chuyển sang giao diện sáng" : "Chuyển sang giao diện tối"}
            aria-label={darkMode ? "Chuyển sang giao diện sáng" : "Chuyển sang giao diện tối"}
            className="ml-1 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-orange-100 bg-white text-slate-600 transition hover:bg-orange-50 dark:border-slate-700 dark:bg-slate-800 dark:text-amber-300 dark:hover:bg-slate-700"
          >
            {darkMode ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4" />}
          </button>
          <HeaderAuthButton />
        </nav>
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="mt-20 border-t-2 border-orange-100 bg-white/70">
      <div className="mx-auto w-full max-w-[1720px] px-4 py-8 text-sm text-muted-foreground sm:px-6 lg:px-8">
        TOEIC ETS Part 7 theo chuyên đề — học đọc hiểu qua tình huống doanh nghiệp thật.
      </div>
    </footer>
  );
}

export function Page({ children, hideHeader = false }: { children: ReactNode; hideHeader?: boolean }) {
  useThemeMode();
  return (
    <div className="min-h-screen font-sans text-foreground">
      {hideHeader ? null : <SiteHeader />}
      {children}
      <SiteFooter />
    </div>
  );
}
