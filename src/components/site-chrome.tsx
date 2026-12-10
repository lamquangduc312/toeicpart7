import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { HeaderAuthButton } from "@/components/auth-button";
import { getAllWrongItems, useProgress } from "@/lib/progress";

export function SiteHeader() {
  const store = useProgress();
  const wrongCount = getAllWrongItems(store).length;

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
          <Link
            to="/"
            className="whitespace-nowrap rounded-md px-1.5 py-1.5 text-muted-foreground hover:text-foreground sm:px-3 sm:py-2"
            activeOptions={{ exact: true }}
            activeProps={{ className: "text-foreground font-semibold" }}
          >
            Phương pháp
          </Link>
          <Link
            to="/tu-vung"
            className="whitespace-nowrap rounded-md px-1.5 py-1.5 text-muted-foreground hover:text-foreground sm:px-3 sm:py-2"
            activeProps={{ className: "text-foreground font-semibold" }}
          >
            Từ vựng
          </Link>
          <Link
            to="/tien-do"
            className="inline-flex whitespace-nowrap items-center gap-1 rounded-md px-1.5 py-1.5 text-muted-foreground hover:text-foreground sm:gap-1.5 sm:px-3 sm:py-2"
            activeProps={{ className: "text-foreground font-semibold" }}
          >
            <span>Tiến độ</span>
            {wrongCount > 0 ? (
              <span className="rounded-full bg-rose-600 px-1.5 py-0.5 text-[10px] font-bold leading-none text-white sm:text-[11px]">
                {wrongCount}
              </span>
            ) : null}
          </Link>
          <Link
            to="/chuyen-de"
            className="whitespace-nowrap rounded-md bg-primary px-2 py-1.5 text-primary-foreground shadow-sm transition hover:bg-primary/90 sm:px-3 sm:py-2"
          >
            Chuyên đề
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
