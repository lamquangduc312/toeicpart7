import { createFileRoute, notFound, Link } from "@tanstack/react-router";
import { useMemo, useState, useRef, useEffect } from "react";
import { Page, SiteHeader } from "@/components/site-chrome";
import { PracticeWorkspace } from "@/components/practice-workspace";
import { VocabStudio } from "@/components/vocab-studio";
import { getTopicMeta, hasTopic, loadTopic } from "@/data/topics";
import { isVocabDue, useProgress } from "@/lib/progress";
import { parseTopic } from "@/lib/topic-parser";
import { buildTopicVocabCards } from "@/lib/vocab-cards";

export const Route = createFileRoute("/chuyen-de/$slug")({
  validateSearch: (search: Record<string, unknown>): {
    tab?: "practice" | "vocab";
    mode?: "fix";
    lesson?: number;
    highlight?: string;
  } => ({
    ...(search["tab"] === "practice" || search["tab"] === "vocab"
      ? { tab: search["tab"] }
      : {}),
    ...(search["mode"] === "fix" ? { mode: "fix" as const } : {}),
    ...(typeof search["lesson"] === "number"
      ? { lesson: search["lesson"] }
      : typeof search["lesson"] === "string" && /^\d+$/.test(search["lesson"])
      ? { lesson: Number(search["lesson"]) }
      : {}),
    ...(typeof search["highlight"] === "string" && search["highlight"]
      ? { highlight: search["highlight"] }
      : {}),
  }),
  loader: async ({ params }) => {
    if (!hasTopic(params.slug)) throw notFound();
    return loadTopic(params.slug);
  },
  head: ({ params }) => {
    const m = getTopicMeta(params.slug);
    const t = m ? `${m.name} — TOEIC ETS Part 7` : "Chuyên đề — TOEIC ETS Part 7";
    const d = m?.desc ?? "Chuyên đề TOEIC Part 7.";
    return {
      meta: [
        { title: t },
        { name: "description", content: d },
        { property: "og:title", content: t },
        { property: "og:description", content: d },
        { property: "og:type", content: "article" },
        { name: "twitter:card", content: "summary_large_image" },
      ],
    };
  },
  component: TopicPage,
  errorComponent: ({ error }) => (
    <Page>
      <p className="p-8">{error instanceof Error ? error.message : String(error)}</p>
    </Page>
  ),
  notFoundComponent: () => (
    <Page>
      <div className="p-8">
        Không tìm thấy chuyên đề.{" "}
        <Link to="/chuyen-de" className="underline">
          Xem danh sách
        </Link>
      </div>
    </Page>
  ),
});

function TopicPage() {
  const { slug } = Route.useParams();
  const search = Route.useSearch();
  const data = Route.useLoaderData();
  const meta = getTopicMeta(slug);
  const topic = useMemo(() => parseTopic(data), [data]);
  const [activeTab, setActiveTab] = useState<"landing" | "react" | "vocab">(
    search.tab === "practice" ? "react" : search.tab === "vocab" ? "vocab" : "landing"
  );
  const store = useProgress();
  // Mặc định tab Từ vựng: bài được chỉ định (?lesson=) → TẤT CẢ các bài của chuyên đề
  // (trong "Tất cả", từ của các bài đã làm đề được xếp lên trước – xem TopicVocabTab)
  const [vocabLessonFilter, setVocabLessonFilter] = useState<"all" | "studied" | number>(() =>
    search.lesson !== undefined ? search.lesson : "all"
  );
  const filterTouched = useRef(search.lesson !== undefined);
  const changeVocabFilter = (v: "all" | "studied" | number) => {
    filterTouched.current = true;
    setVocabLessonFilter(v);
  };
  const allVocabCards = useMemo(
    () => buildTopicVocabCards(slug, topic, store.customVocab),
    [slug, topic, store.customVocab]
  );

  // Bảng tra từ → mã thẻ cho Landing Page (Phần 5) hiện nhãn trạng thái ôn tập. Xem public/landing/vocab-enhance.js
  useEffect(() => {
    try {
      const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "");
      const terms: Record<string, string> = {};
      for (const c of allVocabCards) {
        const li = c.context?.lessonIdx ?? 0;
        const key = `${li}|${norm(c.term)}`;
        if (!terms[key]) terms[key] = c.id;
      }
      const lessons: Record<string, number> = {};
      topic.lessons.forEach((l, i) => (lessons[String(l.n)] = i));
      window.localStorage.setItem(`toeicpart7:vocab-index:${slug}`, JSON.stringify({ v: 1, lessons, terms }));
    } catch {
      // bỏ qua
    }
  }, [slug, topic, allVocabCards]);
  const landingUrl = meta?.landingUrl || `/landing/${slug}.html`;

  useEffect(() => {
    if (search.tab === "practice") setActiveTab("react");
    else if (search.tab === "vocab") setActiveTab("vocab");
  }, [search.tab]);

  useEffect(() => {
    if (search.lesson !== undefined && activeTab === "vocab") {
      filterTouched.current = true;
      setVocabLessonFilter(search.lesson);
    }
  }, [search.lesson, activeTab]);

  // Tự động cuộn và ẩn 2 dòng đầu khi đọc bài, chỉ giữ lại thanh bài học
  const headerRef = useRef<HTMLDivElement>(null);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [isHeaderHidden, setIsHeaderHidden] = useState(false);
  const [headerHeight, setHeaderHeight] = useState(108);

  useEffect(() => {
    if (headerRef.current) {
      setHeaderHeight(headerRef.current.offsetHeight);
    }
  }, []);

  useEffect(() => {
    if (activeTab !== "landing") return;

    const iframe = iframeRef.current;
    if (!iframe) return;

    let lastScrollY = 0;
    let ticking = false;

    const onScroll = () => {
      if (!ticking) {
        window.requestAnimationFrame(() => {
          try {
            const win = iframe.contentWindow;
            if (!win) return;
            const currentScrollY = win.scrollY;
            const deltaY = currentScrollY - lastScrollY;

            // Kéo xuống quá 40px và đang cuộn xuống: Ẩn 2 dòng đầu
            if (currentScrollY > 40 && deltaY > 5) {
              setIsHeaderHidden(true);
            }
            // Kéo ngược lên hoặc về gần đầu trang: Hiện lại 2 dòng đầu
            else if (deltaY < -15 || currentScrollY <= 20) {
              setIsHeaderHidden(false);
            }

            lastScrollY = currentScrollY;
          } catch (e) {
            // bỏ qua nếu có chính sách bảo mật
          }
          ticking = false;
        });
        ticking = true;
      }
    };

    const attach = () => {
      try {
        const win = iframe.contentWindow;
        if (win) {
          win.removeEventListener("scroll", onScroll);
          win.addEventListener("scroll", onScroll, { passive: true });
        }
      } catch (e) {}
    };

    attach();
    iframe.addEventListener("load", attach);

    // Lắng nghe sự kiện postMessage từ landing page HTML
    const handleMessage = (e: MessageEvent) => {
      if (e.data?.type === "landing-scroll") {
        const { scrollY, deltaY } = e.data;
        if (scrollY > 40 && deltaY > 5) {
          setIsHeaderHidden(true);
        } else if (deltaY < -15 || scrollY <= 20) {
          setIsHeaderHidden(false);
        }
      }
    };
    window.addEventListener("message", handleMessage);

    return () => {
      try {
        iframe.contentWindow?.removeEventListener("scroll", onScroll);
      } catch (e) {}
      iframe.removeEventListener("load", attach);
      window.removeEventListener("message", handleMessage);
    };
  }, [activeTab, landingUrl]);

  if (activeTab === "landing") {
    return (
      <div className="relative flex h-screen h-[100dvh] w-full flex-col overflow-hidden bg-background font-sans text-foreground">
        {/* Nút nổi tinh tế mở lại 2 dòng đầu khi đang bị ẩn */}
        {isHeaderHidden && (
          <button
            type="button"
            onClick={() => setIsHeaderHidden(false)}
            className="fixed top-2 right-4 z-50 flex items-center gap-1.5 rounded-full border border-border/80 bg-background/95 px-3 py-1 text-xs font-semibold text-foreground shadow-md backdrop-blur transition hover:bg-secondary hover:scale-105"
            title="Bấm để hiện lại thanh điều hướng chuyên đề"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="12"
              height="12"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="m6 9 6 6 6-6" />
            </svg>
            <span>Hiện menu</span>
          </button>
        )}

        {/* Khối 2 dòng đầu: SiteHeader + Thanh chuyên đề (Cuộn mượt mà ẩn đi khi kéo bài đọc lên) */}
        <div
          ref={headerRef}
          style={{ marginTop: isHeaderHidden ? `-${headerHeight}px` : "0px" }}
          className={`shrink-0 z-20 transition-all duration-300 ease-in-out ${
            isHeaderHidden ? "opacity-0 pointer-events-none" : "opacity-100"
          }`}
        >
          {/* Dòng 1: Header điều hướng chính */}
          <SiteHeader />

          {/* Dòng 2: Thanh điều khiển chuyên đề tinh gọn */}
          <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b-2 border-orange-100 bg-white/90 px-3 py-1.5 md:flex-nowrap backdrop-blur sm:px-6">
            <div className="flex min-w-0 flex-1 items-center gap-2 text-xs">
              <Link
                to="/chuyen-de"
                className="font-semibold text-muted-foreground transition-colors hover:text-primary whitespace-nowrap"
              >
                ← Chuyên đề
              </Link>
              <span className="text-border">/</span>
              <span className="truncate font-bold text-foreground text-sm">
                {meta?.name ?? data.title}
              </span>
              {meta?.enSub && (
                <span className="hidden md:inline text-[11px] uppercase tracking-wider text-muted-foreground truncate">
                  · {meta.enSub}
                </span>
              )}
            </div>

            <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
              {/* Nút thủ công thu gọn 2 dòng đầu */}
              <button
                type="button"
                onClick={() => setIsHeaderHidden(true)}
                className="btn btn-sm btn-white hidden whitespace-nowrap text-muted-foreground sm:inline-flex"
                title="Ẩn 2 dòng đầu để tối đa hóa không gian đọc bài học"
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="12"
                  height="12"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="m18 15-6-6-6 6" />
                </svg>
                <span>Ẩn thanh trên</span>
              </button>

              {/* Chuyển đổi giao diện */}
              <div className="flex whitespace-nowrap rounded-xl border-2 border-orange-100 bg-white p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => setActiveTab("landing")}
                  className="rounded-lg bg-indigo-600 px-2 py-1 font-semibold text-white shadow-sm transition sm:px-2.5"
                >
                  Landing<span className="hidden lg:inline"> Page tương tác</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab("react")}
                  className="rounded-lg px-2 py-1 font-medium text-muted-foreground transition hover:bg-orange-50 hover:text-foreground sm:px-2.5"
                >
                  Luyện đề<span className="hidden lg:inline"> & Thực học</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab("vocab")}
                  className="rounded-lg px-2 py-1 font-medium text-muted-foreground transition hover:bg-orange-50 hover:text-foreground sm:px-2.5"
                >
                  📚 Từ vựng ({allVocabCards.length})
                </button>
              </div>

              {/* Mở toàn màn hình */}
              <a
                href={landingUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-sm btn-white whitespace-nowrap text-indigo-700"
                title="Mở toàn màn hình trong tab mới độc lập"
                aria-label="Mở toàn màn hình trong tab mới"
              >
                <span className="hidden sm:inline">Toàn màn hình</span>
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="12"
                  height="12"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M15 3h6v6" />
                  <path d="M10 14 21 3" />
                  <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
                </svg>
              </a>
            </div>
          </div>
        </div>

        {/* Iframe tràn viền: Khi 2 dòng đầu ẩn, tự động chiếm 100% màn hình, chỉ giữ lại thanh bài học ở top */}
        <main className="flex-1 w-full min-h-0 overflow-hidden bg-background">
          <iframe
            ref={iframeRef}
            src={landingUrl}
            title={meta?.title ?? "Landing Page"}
            className="h-full w-full border-0 block bg-background"
            allow="fullscreen"
          />
        </main>
      </div>
    );
  }

  return (
    <Page>
      <section className="mx-auto max-w-7xl px-4 py-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-3">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold text-muted-foreground uppercase tracking-wider">
              <Link to="/chuyen-de" className="hover:text-primary transition-colors">
                Chuyên đề
              </Link>
              <span>/</span>
              <span className="text-foreground">{meta?.name}</span>
            </div>
            <h1 className="mt-1 font-display text-xl sm:text-2xl md:text-3xl font-extrabold text-foreground tracking-tight">
              {meta?.title ?? data.title}
            </h1>
            <p className="text-xs uppercase tracking-wide text-muted-foreground">{meta?.enSub}</p>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex min-w-0 flex-1 whitespace-nowrap rounded-2xl border-2 border-orange-100 bg-white p-1 text-xs sm:flex-none sm:text-sm">
              <button
                type="button"
                onClick={() => setActiveTab("landing")}
                className="flex-1 rounded-xl px-2 py-1.5 font-semibold text-muted-foreground transition hover:bg-orange-50 hover:text-foreground sm:flex-none sm:px-3"
              >
                <span className="hidden sm:inline">Giao diện </span>Landing<span className="hidden sm:inline"> Page</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("react")}
                className={`flex-1 rounded-xl px-2 py-1.5 font-semibold transition sm:flex-none sm:px-3 ${
                  activeTab === "react"
                    ? "bg-indigo-600 text-white shadow-sm"
                    : "text-muted-foreground hover:bg-orange-50 hover:text-foreground"
                }`}
              >
                Luyện đề<span className="hidden sm:inline"> & Thực học</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("vocab")}
                className={`flex-1 rounded-xl px-2 py-1.5 font-semibold transition sm:flex-none sm:px-3 ${
                  activeTab === "vocab"
                    ? "bg-teal-500 text-white shadow-sm"
                    : "text-muted-foreground hover:bg-orange-50 hover:text-foreground"
                }`}
              >
                📚 Từ vựng ({allVocabCards.length})
              </button>
            </div>

            <a
              href={landingUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-sm btn-white shrink-0 whitespace-nowrap text-indigo-700"
              title="Mở toàn màn hình trong tab mới độc lập"
              aria-label="Mở toàn màn hình trong tab mới"
            >
              <span className="hidden sm:inline">Toàn màn hình</span>
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="13"
                height="13"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M15 3h6v6" />
                <path d="M10 14 21 3" />
                <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
              </svg>
            </a>
          </div>
        </div>

        <div className="mt-6">
          {activeTab === "vocab" ? (
            <TopicVocabTab
              slug={slug}
              topicName={meta?.name ?? data.title}
              topic={topic}
              cards={allVocabCards}
              filter={vocabLessonFilter}
              onChangeFilter={changeVocabFilter}
              storeQuestions={store.questions}
            />
          ) : (
            <PracticeWorkspace
              slug={slug}
              topicName={meta?.name ?? data.title}
              topic={topic}
              initialFixMode={search.mode === "fix"}
              initialLesson={search.lesson}
              highlightTerm={search.highlight}
              onOpenVocabForLesson={(idx) => {
                changeVocabFilter(idx);
                setActiveTab("vocab");
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
            />
          )}
        </div>
      </section>
    </Page>
  );
}

function TopicVocabTab({
  slug,
  topicName,
  topic,
  cards,
  filter,
  onChangeFilter,
  storeQuestions,
}: {
  slug: string;
  topicName: string;
  topic: ReturnType<typeof parseTopic>;
  cards: ReturnType<typeof buildTopicVocabCards>;
  filter: "all" | "studied" | number;
  onChangeFilter: (v: "all" | "studied" | number) => void;
  storeQuestions: Record<string, { slug: string; lessonIdx: number }>;
}) {
  const studiedLessons = useMemo(() => {
    const set = new Set<number>();
    for (const q of Object.values(storeQuestions)) {
      if (q.slug === slug) set.add(q.lessonIdx);
    }
    return set;
  }, [storeQuestions, slug]);

  const filteredCards = useMemo(() => {
    if (filter === "all") {
      // Từ của các bài đã làm đề lên trước → hàng đợi "Hôm nay" lấy từ mới của các bài này trước
      const done = cards.filter((c) => c.context && studiedLessons.has(c.context.lessonIdx));
      const rest = cards.filter((c) => !(c.context && studiedLessons.has(c.context.lessonIdx)));
      return [...done, ...rest];
    }
    if (filter === "studied") return cards.filter((c) => c.context && studiedLessons.has(c.context.lessonIdx));
    return cards.filter((c) => c.context?.lessonIdx === filter);
  }, [cards, filter, studiedLessons]);

  // Số từ cần ôn (đến hạn + hay quên) theo từng bài
  const vocab = useProgress().vocab;
  const reviewByLesson = useMemo(() => {
    const m: Record<number, number> = {};
    for (const c of cards) {
      if (c.context && isVocabDue(vocab[c.id])) m[c.context.lessonIdx] = (m[c.context.lessonIdx] ?? 0) + 1;
    }
    return m;
  }, [cards, vocab]);
  const reviewTotal = Object.values(reviewByLesson).reduce((a, b) => a + b, 0);

  const chip = (active: boolean, activeCls: string) =>
    `inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-xl border-2 px-2.5 py-1 text-xs font-semibold transition ${
      active ? activeCls : "border-orange-100 bg-white hover:bg-orange-50"
    }`;
  const badge = (n: number, active: boolean) =>
    n > 0 ? (
      <span
        className={`rounded-full px-1.5 text-[10px] font-bold leading-4 ${active ? "bg-white/25 text-white" : "bg-orange-500 text-white"}`}
        title={`${n} từ cần ôn`}
      >
        {n}
      </span>
    ) : null;

  return (
    <div className="space-y-4">
      {/* Dải chọn phạm vi 1 dòng, vuốt ngang; huy hiệu cam = số từ cần ôn của bài */}
      <div className="card flex gap-1.5 overflow-x-auto p-2.5 [scrollbar-width:none]">
        <button
          type="button"
          onClick={() => onChangeFilter("all")}
          className={chip(filter === "all", "border-indigo-700 bg-indigo-600 text-white")}
        >
          Tất cả ({cards.length}){badge(reviewTotal, filter === "all")}
        </button>
        {studiedLessons.size > 0 ? (
          <button
            type="button"
            onClick={() => onChangeFilter("studied")}
            className={chip(filter === "studied", "border-emerald-700 bg-emerald-600 text-white")}
          >
            ✓ Bài đã làm ({studiedLessons.size})
          </button>
        ) : null}
        {topic.lessons.map((l, idx) => (
          <button
            key={idx}
            type="button"
            onClick={() => onChangeFilter(idx)}
            className={chip(filter === idx, "border-indigo-700 bg-indigo-600 text-white")}
            title={studiedLessons.has(idx) ? "Đã làm đề bài này" : undefined}
          >
            {studiedLessons.has(idx) ? "✓ " : ""}Bài {l.n}
            {badge(reviewByLesson[idx] ?? 0, filter === idx)}
          </button>
        ))}
      </div>

      <VocabStudio
        title={`Từ vựng · ${topicName}`}
        cards={filteredCards}
        defaultMode="flashcard"
        storageKey="topic"
        emptyMessage="Bạn chưa làm bài nào trong chuyên đề này — hãy chọn 'Tất cả' hoặc từng Bài 1..9 để học."
      />
    </div>
  );
}
