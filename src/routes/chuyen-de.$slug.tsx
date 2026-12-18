import { createFileRoute, notFound, Link } from "@tanstack/react-router";
import { useMemo, useState, useRef, useEffect } from "react";
import { Page } from "@/components/site-chrome";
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

type ContentWidth = "narrow" | "medium" | "wide" | "full";
const CONTENT_MAX: Record<ContentWidth, string> = {
  narrow: "72rem",
  medium: "85rem",
  wide: "96rem",
  full: "none",
};

function TopicPage() {
  const { slug } = Route.useParams();
  const search = Route.useSearch();
  const data = Route.useLoaderData();
  const meta = getTopicMeta(slug);
  const topic = useMemo(() => parseTopic(data), [data]);
  const [activeTab, setActiveTab] = useState<"react" | "vocab">(
    search.tab === "vocab" ? "vocab" : "react"
  );
  const [contentWidth, setContentWidth] = useState<ContentWidth>("medium");
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    try {
      const w = localStorage.getItem("toeicpart7:et24-width");
      if (w === "narrow" || w === "medium" || w === "wide" || w === "full") setContentWidth(w);
    } catch {
      // ignore
    }
  }, []);

  const updateContentWidth = (next: ContentWidth) => {
    setContentWidth(next);
    try {
      localStorage.setItem("toeicpart7:et24-width", next);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isFullscreen) setIsFullscreen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isFullscreen]);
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

  return (
    <Page hideHeader>
      <section
        className={`mx-auto w-full px-4 py-3 sm:py-4 ${
          isFullscreen ? "fixed inset-0 z-50 overflow-y-auto bg-background" : ""
        }`}
        style={{ maxWidth: isFullscreen ? "none" : CONTENT_MAX[contentWidth] }}
      >
        <div className="flex flex-col gap-2.5 border-b border-border pb-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              <Link to="/chuyen-de" className="transition-colors hover:text-primary">
                Chuyên đề
              </Link>
              <span>/</span>
              <span className="truncate text-foreground">{meta?.name}</span>
            </div>
            <h1 className="mt-0.5 truncate font-display text-lg font-extrabold tracking-tight text-foreground sm:text-xl md:text-2xl">
              {meta?.title ?? data.title}
            </h1>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <div className="flex min-w-0 flex-1 whitespace-nowrap rounded-2xl border-2 border-orange-100 bg-white p-1 text-xs sm:flex-none sm:text-sm">
              <button
                type="button"
                onClick={() => setActiveTab("react")}
                className={`flex-1 rounded-xl px-3 py-1 font-semibold transition sm:flex-none ${
                  activeTab === "react"
                    ? "bg-indigo-600 text-white shadow-sm"
                    : "text-muted-foreground hover:bg-orange-50 hover:text-foreground"
                }`}
              >
                Luyện đề ({topic.lessons.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("vocab")}
                className={`flex-1 rounded-xl px-3 py-1 font-semibold transition sm:flex-none ${
                  activeTab === "vocab"
                    ? "bg-teal-500 text-white shadow-sm"
                    : "text-muted-foreground hover:bg-orange-50 hover:text-foreground"
                }`}
              >
                📚 Từ vựng ({allVocabCards.length})
              </button>
            </div>
          </div>
        </div>

        <div className="mt-3 sm:mt-4">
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
              contentWidth={contentWidth}
              onChangeContentWidth={updateContentWidth}
              isFullscreen={isFullscreen}
              onToggleFullscreen={() => setIsFullscreen((v) => !v)}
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
        className={`rounded-full px-1.5 text-[11px] font-bold leading-4 ${active ? "bg-white text-indigo-800" : "bg-orange-700 text-white"}`}
        title={`${n} từ cần ôn`}
      >
        {n}
      </span>
    ) : null;

  return (
    <div className="mx-auto max-w-5xl space-y-2.5">
      {/* Dải chọn phạm vi 1 dòng, vuốt ngang; huy hiệu cam = số từ cần ôn của bài */}
      <div data-hscroll className="card flex gap-1.5 overflow-x-auto p-2">
        <button
          type="button"
          onClick={() => onChangeFilter("all")}
          aria-pressed={filter === "all"} className={chip(filter === "all", "border-indigo-700 bg-indigo-600 text-white")}
        >
          Tất cả ({cards.length}){badge(reviewTotal, filter === "all")}
        </button>
        {studiedLessons.size > 0 ? (
          <button
            type="button"
            onClick={() => onChangeFilter("studied")}
            aria-pressed={filter === "studied"} className={chip(filter === "studied", "border-emerald-700 bg-emerald-600 text-white")}
          >
            ✓ Bài đã làm ({studiedLessons.size})
          </button>
        ) : null}
        {topic.lessons.map((l, idx) => (
          <button
            key={idx}
            type="button"
            onClick={() => onChangeFilter(idx)}
            aria-pressed={filter === idx} className={chip(filter === idx, "border-indigo-700 bg-indigo-600 text-white")}
            title={studiedLessons.has(idx) ? "Đã làm đề bài này" : undefined}
          >
            {studiedLessons.has(idx) ? "✓ " : ""}Bài {l.n}
            {badge(reviewByLesson[idx] ?? 0, filter === idx)}
          </button>
        ))}
      </div>

      <VocabStudio
        key={filter === "all" ? "all" : "lesson"}
        title={`Từ vựng · ${topicName}`}
        cards={filteredCards}
        defaultMode="flashcard"
        defaultScope={filter === "all" ? "today" : "all"}
        storageKey={filter === "all" ? "topic" : `topic-lesson-${slug}`}
        emptyMessage="Bạn chưa làm bài nào trong chuyên đề này — hãy chọn 'Tất cả' hoặc từng Bài 1..9 để học."
      />
    </div>
  );
}
