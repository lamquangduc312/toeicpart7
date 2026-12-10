import { Link, useRouterState } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { HeaderAuthButton } from "@/components/auth-button";
import { getAllWrongItems, useProgress } from "@/lib/progress";

export function SiteHeader() {
  const store = useProgress();
  const wrongCount = getAllWrongItems(store).length;
  const location = useRouterState({ select: (s) => s.location });
  const pathname = location.pathname;
  const hash = location.hash;

  const activeTab = pathname.startsWith("/tu-vung")
    ? "vocab"
    : pathname.startsWith("/tien-do")
    ? "progress"
    : pathname === "/" && hash === "#cach-hoc"
    ? "method"
    : "topics";

  const tabCls = (isActive: boolean, px = "px-2 sm:px-3") =>
    `whitespace-nowrap rounded-md ${px} py-1.5 sm:py-2 transition ${
      isActive
        ? "bg-primary font-semibold text-primary-foreground shadow-sm"
        : "text-muted-foreground hover:bg-secondary/70 hover:text-foreground"
    }`;

  return (
    <header className="sticky top-0 z-30 border-b border-border bg-background/90 backdrop-blur">
      <div className="mx-auto flex w-full max-w-[1720px] items-center justify-between gap-2 px-3 py-2.5 sm:gap-4 sm:px-6 sm:py-3 lg:px-8">
        <Link to="/" className="flex shrink-0 items-center gap-2">
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-md bg-primary font-display text-base font-extrabold text-primary-foreground sm:h-9 sm:w-9 sm:text-lg">
            P7
          </span>
          <span className="hidden min-w-0 leading-tight md:block">
            <span className="block truncate font-display text-base font-extrabold text-foreground">
              TOEIC ETS Part 7
            </span>
            <span className="block text-xs text-muted-foreground">Thực học theo chuyên đề</span>
          </span>
        </Link>
        <nav className="flex min-w-0 items-center gap-1 text-xs font-medium sm:gap-1.5 sm:text-sm">
          <Link to="/chuyen-de" className={tabCls(activeTab === "topics")}>
            Chuyên đề
          </Link>
          <Link to="/tu-vung" className={tabCls(activeTab === "vocab")}>
            Từ vựng
          </Link>
          <Link
            to="/tien-do"
            className={`inline-flex items-center gap-1 sm:gap-1.5 ${tabCls(activeTab === "progress")}`}
          >
            <span>Tiến độ</span>
            {wrongCount > 0 ? (
              <span className="rounded-full bg-rose-500 px-1.5 py-0.5 text-[10px] font-bold leading-none text-white sm:text-[11px]">
                {wrongCount}
              </span>
            ) : null}
          </Link>
          <Link to="/" hash="cach-hoc" className={tabCls(activeTab === "method")}>
            Phương pháp
          </Link>
          <HeaderAuthButton />
        </nav>
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="mt-20 border-t border-border">
      <div className="mx-auto w-full max-w-[1720px] px-4 py-8 text-sm text-muted-foreground sm:px-6 lg:px-8">
        TOEIC ETS Part 7 theo chuyên đề — học đọc hiểu qua tình huống doanh nghiệp thật.
      </div>
    </footer>
  );
}

export function Page({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-background font-sans text-foreground">
      <SiteHeader />
      {children}
      <SiteFooter />
    </div>
  );
}
