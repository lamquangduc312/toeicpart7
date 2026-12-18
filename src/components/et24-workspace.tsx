import { useRouter } from "@tanstack/react-router";
import {
  AlertTriangle,
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eye,
  Gauge,
  Maximize2,
  Minimize2,
  Moon,
  RotateCcw,
  Sun,
  Target,
  XCircle,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { DictionaryModal } from "@/components/dictionary-drawer";
import { documentKind, PassageDocumentSegment, highlightClues, splitPassageSegments } from "@/components/et24-passage-frame";
import { Et24CategoryChips } from "@/components/et24-category-chips";
import { Et24VocabSection } from "@/components/et24-vocab-section";
import { docNamesFromHeader, PassageTypeChip, shortQuestionRange } from "@/components/passage-type";
import { RcEstimateCard } from "@/components/rc-estimate";
import {
  ET24_CATEGORIES,
  PACE_BENCHMARKS,
  estimateRcScore,
  projectRcScore,
  type Et24CategoryId,
  type PartPerf,
  type Et24PassageGroup,
  type Et24Question,
  type Et24Test,
} from "@/lib/et24";
import { recordEt24AnswersBatch, recordEt24Round, useProgress, type Et24AnswerEntry, type TestSeries } from "@/lib/progress";
import { READ_FS_MAX, READ_FS_MIN, useReadSize } from "@/lib/read-size";
import { useThemeMode } from "@/lib/theme";

export type Et24Mode = "full" | "part5" | "part6" | "part7" | "wrong" | "category";

interface Et24WorkspaceProps {
  test: Et24Test;
  series?: TestSeries | undefined;
  initialMode?: Et24Mode | undefined;
  initialCategory?: Et24CategoryId | undefined;
}

function formatClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
}

export function Et24Workspace({
  test,
  series = "et24",
  initialMode,
  initialCategory,
}: Et24WorkspaceProps) {
  const router = useRouter();
  const store = useProgress();
  const { fs, qfs, bumpPassage, bumpQuestion } = useReadSize();

  const handleBack = () => {
    if (typeof window !== "undefined" && window.history.length > 1) {
      router.history.back();
      return;
    }
    void router.navigate({ to: "/et24" });
  };

  const defaultMode: Et24Mode = useMemo(() => {
    if (initialCategory) return "category";
    if (initialMode) return initialMode;
    if (test.part5.length > 0 && test.part6.length > 0 && test.part7.length > 0) return "full";
    if (test.part5.length > 0) return "part5";
    if (test.part6.length > 0) return "part6";
    return "part7";
  }, [initialCategory, initialMode, test]);

  const [mode, setMode] = useState<Et24Mode>(defaultMode);
  const [selectedCategory, setSelectedCategory] = useState<Et24CategoryId>(
    initialCategory ?? "word-form"
  );
  const [answers, setAnswers] = useState<Record<number, "A" | "B" | "C" | "D">>({});
  const [questionTimes, setQuestionTimes] = useState<Record<number, number>>({});
  const [submitted, setSubmitted] = useState(false);
  const [showVi, setShowVi] = useState(false);
  const [instantExplain, setInstantExplain] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const { darkMode, toggleDarkMode } = useThemeMode();
  const [passagePct, setPassagePct] = useState(50);
  const [contentWidth, setContentWidth] = useState<ContentWidth>("medium");
  const [viMode, setViMode] = useState<"below" | "side">("below");
  const [elapsedSec, setElapsedSec] = useState(0);
  const [dictTerm, setDictTerm] = useState<string | null>(null);
  const lastPickTimeRef = useRef(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const toolbarScrollRef = useRef<HTMLDivElement>(null);
  const dragStateRef = useRef<{ active: boolean; startX: number; scrollLeft: number; dragged: boolean }>({
    active: false,
    startX: 0,
    scrollLeft: 0,
    dragged: false,
  });
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const syncToolbarScroll = () => {
    const el = toolbarScrollRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 4);
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  };

  const hasAnyAnswer = Object.keys(answers).length > 0;

  // Chiều cao thanh công cụ dính → biến CSS --et24-bar-h (thanh chuyển văn bản & điểm neo đặt ngay bên dưới)
  useEffect(() => {
    const bar = rootRef.current?.querySelector<HTMLElement>(".et24-sticky-bar");
    if (!bar) return;
    const root = document.documentElement;
    const set = () => root.style.setProperty("--et24-bar-h", `${bar.offsetHeight}px`);
    set();
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(set) : null;
    ro?.observe(bar);
    return () => {
      ro?.disconnect();
      root.style.removeProperty("--et24-bar-h");
    };
  }, []);

  useEffect(() => {
    syncToolbarScroll();
    const el = toolbarScrollRef.current;
    if (!el) return;
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(syncToolbarScroll) : null;
    ro?.observe(el);
    window.addEventListener("resize", syncToolbarScroll);
    return () => {
      ro?.disconnect();
      window.removeEventListener("resize", syncToolbarScroll);
    };
  }, [contentWidth, mode, submitted, hasAnyAnswer, isFullscreen]);

  const handleToolbarMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    const el = toolbarScrollRef.current;
    if (!el || el.scrollWidth <= el.clientWidth) return;
    dragStateRef.current = {
      active: true,
      startX: e.clientX,
      scrollLeft: el.scrollLeft,
      dragged: false,
    };
    const onMove = (ev: MouseEvent) => {
      const st = dragStateRef.current;
      if (!st.active) return;
      const dx = ev.clientX - st.startX;
      if (Math.abs(dx) > 5) st.dragged = true;
      if (st.dragged) {
        el.scrollLeft = st.scrollLeft - dx;
      }
    };
    const onUp = () => {
      dragStateRef.current.active = false;
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
      setTimeout(() => {
        dragStateRef.current.dragged = false;
      }, 0);
    };
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
  };

  const handleToolbarWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    const el = toolbarScrollRef.current;
    if (!el || el.scrollWidth <= el.clientWidth) return;
    if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
      el.scrollLeft += e.deltaY;
    }
  };

  const scrollToolbarBy = (delta: number) => {
    toolbarScrollRef.current?.scrollBy({ left: delta, behavior: "smooth" });
  };

  useEffect(() => {
    try {
      const saved = Number(localStorage.getItem("et24-split-pct"));
      if (Number.isFinite(saved) && saved >= 30 && saved <= 70) {
        setPassagePct(saved);
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    try {
      const w = localStorage.getItem("et24-content-width");
      if (w === "narrow" || w === "medium" || w === "wide" || w === "full") setContentWidth(w);
      const v = localStorage.getItem("et24-vi-mode");
      if (v === "below" || v === "side") setViMode(v);
    } catch {
      // ignore
    }
  }, []);

  const updateContentWidth = (next: ContentWidth) => {
    setContentWidth(next);
    try {
      localStorage.setItem("et24-content-width", next);
    } catch {
      // ignore
    }
  };

  const toggleViMode = () => {
    const next = viMode === "below" ? "side" : "below";
    setViMode(next);
    try {
      localStorage.setItem("et24-vi-mode", next);
    } catch {
      // ignore
    }
  };

  const updatePassagePct = (next: number) => {
    const clamped = Math.min(70, Math.max(30, next));
    setPassagePct(clamped);
    try {
      localStorage.setItem("et24-split-pct", String(clamped));
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    const onFsChange = () => {
      if (!document.fullscreenElement) setIsFullscreen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isFullscreen && !document.fullscreenElement) {
        setIsFullscreen(false);
      }
    };
    document.addEventListener("fullscreenchange", onFsChange);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("fullscreenchange", onFsChange);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [isFullscreen]);

  const toggleFullscreen = async () => {
    if (!isFullscreen) {
      setIsFullscreen(true);
      try {
        if (!document.fullscreenElement && rootRef.current?.requestFullscreen) {
          await rootRef.current.requestFullscreen();
        }
      } catch {
        // fallback to in-page fullscreen overlay
      }
    } else {
      setIsFullscreen(false);
      try {
        if (document.fullscreenElement) await document.exitFullscreen();
      } catch {
        // ignore
      }
    }
  };

  const fullDurationSec = 75 * 60;
  const isPooled = Boolean(test.pooledCategory);
  const isFullMock = mode === "full" && !isPooled;

  // All questions in test
  const allQuestions = useMemo<Et24Question[]>(() => {
    return [
      ...test.part5,
      ...test.part6.flatMap((g) => g.questions),
      ...test.part7.flatMap((g) => g.questions),
    ];
  }, [test]);
  const categoryCounts = useMemo(() => {
    const m: Partial<Record<Et24CategoryId, number>> = {};
    for (const q of allQuestions) m[q.category] = (m[q.category] ?? 0) + 1;
    return m;
  }, [allQuestions]);

  // Câu sai đã lưu: tra theo đề gốc + số câu gốc (bộ luyện chủ điểm gộp câu từ nhiều đề)
  const wrongSet = useMemo(() => {
    const wrongKeys = new Set<string>();
    for (const rec of Object.values(store.questions)) {
      if (rec.slug.startsWith(`${series}:`) && !rec.correct) wrongKeys.add(`${rec.slug}#${rec.questionNo}`);
    }
    const s = new Set<number>();
    for (const q of allQuestions) {
      if (wrongKeys.has(`${series}:${q.srcTestId ?? test.id}#${q.srcNo ?? q.no}`)) s.add(q.no);
    }
    return s;
  }, [store.questions, allQuestions, test.id]);

  // Visible questions based on mode
  const activeQuestions = useMemo<Et24Question[]>(() => {
    if (mode === "part5") return test.part5;
    if (mode === "part6") return test.part6.flatMap((g) => g.questions);
    if (mode === "part7") return test.part7.flatMap((g) => g.questions);
    if (mode === "wrong") return allQuestions.filter((q) => wrongSet.has(q.no));
    if (mode === "category") return allQuestions.filter((q) => q.category === selectedCategory);
    return allQuestions;
  }, [allQuestions, mode, selectedCategory, test, wrongSet]);

  const activeNoSet = useMemo(() => new Set(activeQuestions.map((q) => q.no)), [activeQuestions]);

  // Timer tick
  useEffect(() => {
    if (submitted || activeQuestions.length === 0) return;
    const id = window.setInterval(() => {
      setElapsedSec((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [submitted, activeQuestions.length]);

  const resetSession = (newMode?: Et24Mode) => {
    if (newMode) setMode(newMode);
    setAnswers({});
    setQuestionTimes({});
    setSubmitted(false);
    setElapsedSec(0);
    lastPickTimeRef.current = 0;
  };

  const handlePick = (qNo: number, opt: "A" | "B" | "C" | "D") => {
    if (submitted) return;
    const delta = Math.max(1, elapsedSec - lastPickTimeRef.current);
    lastPickTimeRef.current = elapsedSec;
    setAnswers((prev) => ({ ...prev, [qNo]: opt }));
    setQuestionTimes((prev) => ({
      ...prev,
      [qNo]: (prev[qNo] ?? 0) + Math.min(delta, 300),
    }));
  };

  const handleSubmit = () => {
    if (activeQuestions.length === 0 || submitted) return;
    // Lưu từng câu về đúng đề gốc (bộ chủ điểm gộp câu từ nhiều đề)
    const byTest = new Map<string, Et24AnswerEntry[]>();
    let correctCount = 0;
    for (const q of activeQuestions) {
      const picked = answers[q.no] ?? "";
      const correct = picked === q.answer;
      if (correct) correctCount += 1;
      const srcId = q.srcTestId ?? test.id;
      const list = byTest.get(srcId) ?? [];
      list.push({
        questionNo: q.srcNo ?? q.no,
        part: q.part,
        category: q.category,
        userAnswer: picked,
        correct,
        timeSec: questionTimes[q.no],
      });
      byTest.set(srcId, list);
    }
    for (const [srcId, entries] of byTest) recordEt24AnswersBatch(srcId, entries, series);
    // Điểm RC chỉ có ý nghĩa khi làm trọn đề 100 câu; các chế độ luyện lẻ chỉ lưu tỷ lệ đúng.
    const rcScore = isFullMock ? estimateRcScore(correctCount, activeQuestions.length) : 0;
    recordEt24Round(test.id, mode, correctCount, activeQuestions.length, rcScore, elapsedSec, series);
    setSubmitted(true);
    setShowVi(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  // Auto-submit on full 75m timeout
  useEffect(() => {
    if (mode === "full" && !submitted && elapsedSec >= fullDurationSec && activeQuestions.length > 0) {
      handleSubmit();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [elapsedSec, mode, submitted]);

  const answeredCount = activeQuestions.filter((q) => Boolean(answers[q.no])).length;
  const correctCount = activeQuestions.filter((q) => answers[q.no] === q.answer).length;
  const estimatedRc = estimateRcScore(correctCount, activeQuestions.length);

  // Live pace
  const avgSecPerQ = answeredCount > 0 ? Math.round(elapsedSec / answeredCount) : 0;
  const targetSec =
    mode === "part5"
      ? PACE_BENCHMARKS[5].targetSec
      : mode === "part6"
      ? PACE_BENCHMARKS[6].targetSec
      : mode === "part7"
      ? PACE_BENCHMARKS[7].targetSec
      : 45;

  // Post-submit breakdown by category & part
  const summaryBreakdown = useMemo(() => {
    if (!submitted) return null;
    const byPart: Record<5 | 6 | 7, { total: number; correct: number; time: number; timed: number }> = {
      5: { total: 0, correct: 0, time: 0, timed: 0 },
      6: { total: 0, correct: 0, time: 0, timed: 0 },
      7: { total: 0, correct: 0, time: 0, timed: 0 },
    };
    const byCat = new Map<Et24CategoryId, { total: number; wrong: number }>();

    for (const q of activeQuestions) {
      const ok = answers[q.no] === q.answer;
      byPart[q.part].total += 1;
      if (ok) byPart[q.part].correct += 1;
      const t = questionTimes[q.no];
      if (t && t > 0) {
        byPart[q.part].time += t;
        byPart[q.part].timed += 1;
      }
      const c = byCat.get(q.category) ?? { total: 0, wrong: 0 };
      c.total += 1;
      if (!ok) c.wrong += 1;
      byCat.set(q.category, c);
    }

    const weakCats = [...byCat.entries()]
      .filter(([, v]) => v.wrong > 0)
      .sort((a, b) => b[1].wrong - a[1].wrong)
      .slice(0, 4);

    return { byPart, weakCats };
  }, [submitted, activeQuestions, answers, questionTimes]);

  const showPart5 = mode === "full" || mode === "part5" || mode === "wrong" || mode === "category";
  const showPart6 = mode === "full" || mode === "part6" || mode === "wrong" || mode === "category";
  const showPart7 = mode === "full" || mode === "part7" || mode === "wrong" || mode === "category";

  const visiblePart5 = showPart5 ? test.part5.filter((q) => activeNoSet.has(q.no)) : [];
  const visiblePart6 = showPart6
    ? test.part6.filter((g) => g.questions.some((q) => activeNoSet.has(q.no)))
    : [];
  const visiblePart7 = showPart7
    ? test.part7.filter((g) => g.questions.some((q) => activeNoSet.has(q.no)))
    : [];

  return (
    <div
      ref={rootRef}
      className={`${darkMode ? "dark et24-dark min-h-screen " : ""}${
        isFullscreen
          ? "fixed inset-0 z-50 overflow-y-auto px-3 pb-16 pt-3 sm:px-5 lg:px-6"
          : "w-full px-3 pb-16 pt-3 sm:px-5 lg:px-6"
      }${!darkMode && isFullscreen ? " bg-[#fff9ef]" : ""}`}
    >
      <div className="mx-auto w-full" style={{ maxWidth: CONTENT_MAX[contentWidth] }}>
      {/* Top sticky control bar */}
      <div className="et24-sticky-bar sticky top-0 z-20 mb-6 rounded-2xl border-2 border-amber-200 bg-white/95 px-3 py-2.5 shadow-sm backdrop-blur">
        <div className="relative">
          {canScrollLeft ? (
            <button
              type="button"
              onClick={() => scrollToolbarBy(-220)}
              aria-label="Cuộn thanh công cụ sang trái"
              className="absolute left-0 top-1/2 z-10 -translate-y-1/2 inline-flex h-7 w-7 items-center justify-center rounded-full border border-slate-200 bg-white/95 text-slate-700 shadow-sm hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800/95 dark:text-slate-200"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
          ) : null}
          {canScrollRight ? (
            <button
              type="button"
              onClick={() => scrollToolbarBy(220)}
              aria-label="Cuộn thanh công cụ sang phải"
              className="absolute right-0 top-1/2 z-10 -translate-y-1/2 inline-flex h-7 w-7 items-center justify-center rounded-full border border-slate-200 bg-white/95 text-slate-700 shadow-sm hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800/95 dark:text-slate-200"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          ) : null}
          <div
            ref={toolbarScrollRef}
            onScroll={syncToolbarScroll}
            onMouseDown={handleToolbarMouseDown}
            onWheel={handleToolbarWheel}
            onClickCapture={(e) => {
              if (dragStateRef.current.dragged) {
                e.preventDefault();
                e.stopPropagation();
              }
            }}
            className={`flex select-none items-center justify-between gap-2 overflow-x-auto touch-pan-x [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${
              canScrollLeft || canScrollRight ? "cursor-grab active:cursor-grabbing px-1" : ""
            }`}
          >
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={handleBack}
              aria-label="Quay lại"
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              title="Quay lại"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
            <div className="leading-tight">
              <h1 className="whitespace-nowrap font-display text-sm font-extrabold text-slate-900 sm:text-base">
                {test.title}
              </h1>
              <p className="whitespace-nowrap text-[11px] text-slate-500">
                Đã chọn {answeredCount}/{activeQuestions.length} câu
              </p>
            </div>
          </div>

          {/* Mode pills */}
          <div className="flex shrink-0 items-center gap-1">
            {!isPooled && test.part5.length > 0 && test.part6.length > 0 && test.part7.length > 0 ? (
              <button
                type="button"
                onClick={() => resetSession("full")}
                className={`whitespace-nowrap rounded-xl px-2 py-1.5 text-xs font-bold transition ${
                  mode === "full"
                    ? "bg-amber-500 text-white"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                }`}
              >
                Full 75p
              </button>
            ) : null}
            {test.part5.length > 0 ? (
              <button
                type="button"
                onClick={() => resetSession("part5")}
                className={`whitespace-nowrap rounded-xl px-2 py-1.5 text-xs font-bold transition ${
                  mode === "part5"
                    ? "bg-amber-400 text-slate-950 font-extrabold"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                }`}
              >
                P5 ({test.part5.length})
              </button>
            ) : null}
            {test.part6.length > 0 ? (
              <button
                type="button"
                onClick={() => resetSession("part6")}
                className={`whitespace-nowrap rounded-xl px-2 py-1.5 text-xs font-bold transition ${
                  mode === "part6"
                    ? "bg-amber-400 text-slate-950 font-extrabold"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                }`}
              >
                P6 ({test.part6.reduce((s, g) => s + g.questions.length, 0)})
              </button>
            ) : null}
            {test.part7.length > 0 ? (
              <button
                type="button"
                onClick={() => resetSession("part7")}
                className={`whitespace-nowrap rounded-xl px-2 py-1.5 text-xs font-bold transition ${
                  mode === "part7"
                    ? "bg-amber-400 text-slate-950 font-extrabold"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                }`}
              >
                P7 ({test.part7.reduce((s, g) => s + g.questions.length, 0)})
              </button>
            ) : null}
            {wrongSet.size > 0 ? (
              <button
                type="button"
                onClick={() => resetSession("wrong")}
                className={`whitespace-nowrap rounded-xl px-2 py-1.5 text-xs font-bold transition ${
                  mode === "wrong"
                    ? "bg-rose-600 text-white"
                    : "bg-rose-50 text-rose-700 hover:bg-rose-100"
                }`}
              >
                Sai ({wrongSet.size})
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => resetSession("category")}
              className={`whitespace-nowrap rounded-xl px-2 py-1.5 text-xs font-bold transition ${
                mode === "category"
                  ? "bg-teal-600 text-white"
                  : "bg-teal-50 text-teal-700 hover:bg-teal-100"
              }`}
            >
              {isPooled ? `Cả lượt (${allQuestions.length})` : "Chủ điểm"}
            </button>
          </div>

          {/* Timer + Pace + Tools + Submit */}
          <div className="flex shrink-0 items-center gap-1.5">
            <div
              className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-xl border px-2.5 py-1.5 text-xs font-bold ${
                mode === "full" && fullDurationSec - elapsedSec < 300
                  ? "border-rose-300 bg-rose-50 text-rose-700"
                  : "border-slate-200 bg-slate-50 text-slate-700"
              }`}
              title="Thời gian làm bài"
            >
              <Clock className="h-3.5 w-3.5" />
              <span>
                {mode === "full"
                  ? formatClock(fullDurationSec - elapsedSec)
                  : formatClock(elapsedSec)}
              </span>
            </div>

            {answeredCount > 0 ? (
              <div
                className={`hidden shrink-0 items-center gap-1 whitespace-nowrap rounded-xl border px-2.5 py-1.5 text-xs font-bold xl:inline-flex ${
                  avgSecPerQ <= targetSec
                    ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                    : "border-amber-200 bg-amber-50 text-amber-800"
                }`}
                title={`Mục tiêu tốc độ: ≤ ${targetSec}s/câu`}
              >
                <Gauge className="h-3.5 w-3.5" />
                <span>{avgSecPerQ}s/câu</span>
              </div>
            ) : null}

            <button
              type="button"
              onClick={() => setShowVi((v) => !v)}
              title="Bật/tắt bản dịch tiếng Việt cho toàn bộ bài làm"
              className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-xl border px-2.5 py-1.5 text-xs font-semibold ${
                showVi
                  ? "border-indigo-300 bg-indigo-50 text-indigo-700"
                  : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
              }`}
            >
              <BookOpen className="h-3.5 w-3.5" />
              <span className="hidden lg:inline">{showVi ? "Ẩn dịch" : "Dịch toàn bộ"}</span>
            </button>

            <button
              type="button"
              onClick={toggleDarkMode}
              title={darkMode ? "Chuyển sang nền sáng" : "Chuyển sang nền tối (dễ nhìn ban đêm)"}
              aria-label={darkMode ? "Chuyển sang nền sáng" : "Chuyển sang nền tối"}
              className="inline-flex shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white p-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
            >
              {darkMode ? <Sun className="h-3.5 w-3.5 text-amber-400" /> : <Moon className="h-3.5 w-3.5" />}
            </button>

            <button
              type="button"
              onClick={() => void toggleFullscreen()}
              title={isFullscreen ? "Thoát toàn màn hình (Esc)" : "Mở toàn màn hình tập trung làm bài"}
              aria-label={isFullscreen ? "Thoát toàn màn hình" : "Mở toàn màn hình"}
              className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-xl border px-2.5 py-1.5 text-xs font-semibold ${
                isFullscreen
                  ? "border-indigo-300 bg-indigo-50 text-indigo-700"
                  : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
              }`}
            >
              {isFullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
              <span className="hidden xl:inline">{isFullscreen ? "Thu nhỏ" : "Toàn màn hình"}</span>
            </button>

            {mode !== "full" ? (
              <button
                type="button"
                onClick={() => setInstantExplain((v) => !v)}
                title="Hiện đáp án & giải thích ngay khi chọn"
                className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-xl border px-2.5 py-1.5 text-xs font-semibold ${
                  instantExplain
                    ? "border-indigo-300 bg-indigo-50 text-indigo-700"
                    : "border-slate-200 bg-white text-slate-600"
                }`}
              >
                <Eye className="h-3.5 w-3.5" />
                <span className="hidden lg:inline">Đáp án ngay</span>
              </button>
            ) : null}

            {/* Chỉnh cỡ chữ Đề & Câu hỏi */}
            <div className="hidden items-center gap-1.5 md:flex">
              <div
                className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                title="Tăng/giảm cỡ chữ đoạn văn / đề bài"
              >
                <span className="text-slate-500 dark:text-slate-400">Đề</span>
                <button
                  type="button"
                  disabled={fs <= READ_FS_MIN}
                  onClick={() => bumpPassage(-1)}
                  aria-label="Giảm cỡ chữ đề"
                  className="rounded px-1 font-bold hover:bg-slate-100 disabled:opacity-40 dark:hover:bg-slate-700"
                >
                  A−
                </button>
                <span className="tabular-nums text-[11px]">{fs}</span>
                <button
                  type="button"
                  disabled={fs >= READ_FS_MAX}
                  onClick={() => bumpPassage(1)}
                  aria-label="Tăng cỡ chữ đề"
                  className="rounded px-1 font-bold hover:bg-slate-100 disabled:opacity-40 dark:hover:bg-slate-700"
                >
                  A+
                </button>
              </div>
              <div
                className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                title="Tăng/giảm cỡ chữ câu hỏi & đáp án"
              >
                <span className="text-slate-500 dark:text-slate-400">Câu hỏi</span>
                <button
                  type="button"
                  disabled={qfs <= READ_FS_MIN}
                  onClick={() => bumpQuestion(-1)}
                  aria-label="Giảm cỡ chữ câu hỏi"
                  className="rounded px-1 font-bold hover:bg-slate-100 disabled:opacity-40 dark:hover:bg-slate-700"
                >
                  A−
                </button>
                <span className="tabular-nums text-[11px]">{qfs}</span>
                <button
                  type="button"
                  disabled={qfs >= READ_FS_MAX}
                  onClick={() => bumpQuestion(1)}
                  aria-label="Tăng cỡ chữ câu hỏi"
                  className="rounded px-1 font-bold hover:bg-slate-100 disabled:opacity-40 dark:hover:bg-slate-700"
                >
                  A+
                </button>
              </div>
              <div
                className="hidden items-center gap-1 rounded-xl border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 lg:inline-flex"
                title="Điều chỉnh tỷ lệ cột Đề / Câu hỏi (bấm số ở giữa để về 50/50)"
              >
                <span className="text-slate-500 dark:text-slate-400">Cột</span>
                <button
                  type="button"
                  disabled={passagePct <= 30}
                  onClick={() => updatePassagePct(passagePct - 5)}
                  aria-label="Thu hẹp cột đề, mở rộng cột câu hỏi"
                  className="rounded px-1 font-bold hover:bg-slate-100 disabled:opacity-40 dark:hover:bg-slate-700"
                >
                  −
                </button>
                <button
                  type="button"
                  onClick={() => updatePassagePct(50)}
                  title="Đặt lại tỷ lệ 50/50"
                  className="rounded px-1 tabular-nums text-[11px] font-bold hover:bg-slate-100 dark:hover:bg-slate-700"
                >
                  {passagePct}/{100 - passagePct}
                </button>
                <button
                  type="button"
                  disabled={passagePct >= 70}
                  onClick={() => updatePassagePct(passagePct + 5)}
                  aria-label="Mở rộng cột đề, thu hẹp cột câu hỏi"
                  className="rounded px-1 font-bold hover:bg-slate-100 disabled:opacity-40 dark:hover:bg-slate-700"
                >
                  +
                </button>
              </div>
            </div>

            <div
              className="hidden items-center gap-0.5 rounded-xl border border-slate-200 bg-white px-1.5 py-1 text-[11px] font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 md:inline-flex"
              title="Độ rộng khung làm bài (căn giữa màn hình)"
            >
              <span className="mr-1 text-slate-500 dark:text-slate-400">Khung</span>
              {CONTENT_WIDTH_OPTIONS.map((o) => (
                <button
                  key={o.id}
                  type="button"
                  onClick={() => updateContentWidth(o.id)}
                  aria-pressed={contentWidth === o.id}
                  className={`rounded-md px-1.5 py-0.5 ${
                    contentWidth === o.id
                      ? "bg-amber-400 text-slate-950"
                      : "hover:bg-slate-100 dark:hover:bg-slate-700"
                  }`}
                >
                  {o.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={toggleViMode}
              title="Cách hiển thị bản dịch trên màn hình rộng (điện thoại/tablet luôn chèn dưới)"
              className="hidden shrink-0 items-center gap-1 whitespace-nowrap rounded-xl border border-slate-200 bg-white px-2 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 xl:inline-flex"
            >
              Dịch: {viMode === "below" ? "Chèn dưới" : "Song song"}
            </button>

            {!submitted ? (
              <button
                type="button"
                onClick={handleSubmit}
                disabled={activeQuestions.length === 0}
                className="btn btn-amber shrink-0 whitespace-nowrap px-3.5 py-1.5 text-xs font-extrabold"
              >
                Nộp bài
              </button>
            ) : (
              <button
                type="button"
                onClick={() => resetSession()}
                className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-xl border border-slate-200 bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-200"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Làm lại</span>
              </button>
            )}
          </div>
        </div>
        </div>

      </div>

      {/* Chọn chủ điểm (chế độ "Chủ điểm"): đặt NGOÀI thanh dính để không chiếm nửa màn hình điện thoại */}
      {mode === "category" && !isPooled ? (
        <div className="-mt-3 mb-4 rounded-2xl border border-slate-200 bg-white/90 px-2.5 py-2 dark:border-slate-700 dark:bg-slate-900/90">
          <Et24CategoryChips
            label="Chọn chủ điểm"
            selected={selectedCategory}
            counts={categoryCounts}
            onPick={(cid) => {
              setSelectedCategory(cid);
              resetSession("category");
            }}
          />
        </div>
      ) : null}

      {/* Post-submit Result Summary */}
      {submitted && summaryBreakdown ? (() => {
        const wrongInAttempt = activeQuestions.length - correctCount;
        const weakCols =
          summaryBreakdown.weakCats.length === 1
            ? "grid-cols-1"
            : summaryBreakdown.weakCats.length === 2
            ? "md:grid-cols-2"
            : "md:grid-cols-2 xl:grid-cols-3";

        return (
          <div className="et24-result-card mb-8 rounded-3xl border-2 border-emerald-200 bg-gradient-to-br from-emerald-50/70 via-white to-indigo-50/50 p-3 shadow-sm sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-800">
                  <Target className="h-3.5 w-3.5" />
                  Kết quả {test.title}
                </span>
                <h2 className="mt-2 font-display text-xl font-extrabold sm:text-2xl text-slate-900">
                  Đúng {correctCount}/{activeQuestions.length} câu ({Math.round((correctCount / Math.max(1, activeQuestions.length)) * 100)}%)
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                  Thời gian làm bài: <strong>{formatClock(elapsedSec)}</strong>
                  {isFullMock ? (
                    <>
                      {" "}· Điểm Reading quy đổi ước tính:{" "}
                      <strong className="text-indigo-700">{estimatedRc} / 495</strong>{" "}
                      <span className="text-xs text-slate-500">(Mục tiêu 750 tổng cần ~380+ RC)</span>
                    </>
                  ) : (
                    <>
                      {" "}· RC ước tính:{" "}
                      <strong className="text-indigo-700">
                        ≈{" "}
                        {
                          projectRcScore({
                            5: partPerf(summaryBreakdown.byPart[5]),
                            6: partPerf(summaryBreakdown.byPart[6]),
                            7: partPerf(summaryBreakdown.byPart[7]),
                          }).rc
                        }{" "}
                        / 495
                      </strong>
                    </>
                  )}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {wrongInAttempt > 0 ? (
                  <button
                    type="button"
                    onClick={() => resetSession("wrong")}
                    className="btn btn-rose px-3.5 py-2 text-xs font-bold"
                  >
                    🎯 Ôn {wrongInAttempt} câu sai
                  </button>
                ) : null}
                <Link
                  to="/tien-do"
                  className="btn btn-indigo px-4 py-2 text-xs font-bold"
                >
                  Xem Dashboard 620 → 750
                </Link>
              </div>
            </div>

            {/* Điểm RC ước tính từ lượt này: độ chính xác + tốc độ từng Part (Part chưa làm tính giả định) */}
            <div className="mt-4">
              <RcEstimateCard
                parts={{
                  5: partPerf(summaryBreakdown.byPart[5]),
                  6: partPerf(summaryBreakdown.byPart[6]),
                  7: partPerf(summaryBreakdown.byPart[7]),
                }}
                bestFullRc={isFullMock ? estimatedRc : 0}
                heading={isFullMock ? "Điểm Reading của lượt Full 75p" : "Nếu thi thật 75 phút với kết quả này"}
              />
            </div>

            {/* Weak categories in this test */}
            {summaryBreakdown.weakCats.length > 0 ? (
              <div className="et24-weak-box mt-4 rounded-2xl border border-amber-200 bg-amber-50/70 p-4">
                <h3 className="flex items-center gap-1.5 text-sm font-extrabold text-amber-900">
                  <AlertTriangle className="h-4 w-4 text-amber-600" />
                  Chủ điểm sai nhiều cần ôn ngay
                </h3>
                <div className={`mt-3 grid gap-3 ${weakCols}`}>
                  {summaryBreakdown.weakCats.map(([cid, stats]) => {
                    const meta = ET24_CATEGORIES[cid];
                    return (
                      <div key={cid} className="flex flex-col justify-between rounded-xl border border-amber-200 bg-white p-3.5">
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-extrabold text-slate-900">{meta.name}</span>
                            <span className="shrink-0 rounded-full bg-rose-100 px-2 py-0.5 text-[11px] font-bold text-rose-700">
                              Sai {stats.wrong}/{stats.total}
                            </span>
                          </div>
                          <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-slate-600">
                            {meta.studyTips.slice(0, 2).map((tip) => (
                              <li key={tip}>{tip}</li>
                            ))}
                          </ul>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedCategory(cid);
                            resetSession("category");
                          }}
                          className="mt-3 self-start text-xs font-bold text-indigo-600 hover:underline"
                        >
                          Luyện chủ điểm này →
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : null}
          </div>
        );
      })() : null}

      {activeQuestions.length === 0 ? (
        <div className="card p-8 text-center text-sm text-slate-600">
          Không có câu hỏi nào trong chế độ lọc hiện tại. Hãy chọn Part khác hoặc bỏ lọc.
        </div>
      ) : null}

      {/* PART 5 */}
      {visiblePart5.length > 0 ? (
        <section className="mb-10 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl font-extrabold text-slate-900">
              Part 5 — Hoàn thành câu ({visiblePart5.length} câu)
            </h2>
            <span className="text-xs font-semibold text-slate-500">Mục tiêu: ≤ 22 giây/câu</span>
          </div>
          <div
            className={`grid gap-3 ${
              contentWidth === "narrow" || (viMode === "side" && (showVi || submitted || instantExplain))
                ? ""
                : "lg:grid-cols-2"
            }`}
          >
            {visiblePart5.map((q) => (
              <QuestionCard
                key={q.no}
                q={q}
                testTitle={test.title}
                picked={answers[q.no]}
                reveal={submitted || (instantExplain && Boolean(answers[q.no]))}
                showVi={showVi || submitted || (instantExplain && Boolean(answers[q.no]))}
                viSide={viMode === "side"}
                onPick={(opt) => handlePick(q.no, opt)}
                onOpenDict={setDictTerm}
              />
            ))}
          </div>
        </section>
      ) : null}

      {/* PART 6 */}
      {visiblePart6.length > 0 ? (
        <section className="mb-10 space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl font-extrabold text-slate-900">
              Part 6 — Hoàn thành đoạn văn ({visiblePart6.reduce((s, g) => s + g.questions.filter((q) => activeNoSet.has(q.no)).length, 0)} câu)
            </h2>
            <span className="text-xs font-semibold text-slate-500">Mục tiêu: ≤ 2 phút/đoạn</span>
          </div>
          {visiblePart6.map((g) => (
            <PassageGroupView
              key={g.id}
              group={g}
              testTitle={test.title}
              activeNoSet={activeNoSet}
              answers={answers}
              submitted={submitted}
              instantExplain={instantExplain}
              showVi={showVi}
              passagePct={passagePct}
              stacked={contentWidth === "narrow"}
              viSide={viMode === "side"}
              onPick={handlePick}
              onOpenDict={setDictTerm}
            />
          ))}
        </section>
      ) : null}

      {/* PART 7 */}
      {visiblePart7.length > 0 ? (
        <section className="space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl font-extrabold text-slate-900">
              Part 7 — Đọc hiểu ({visiblePart7.reduce((s, g) => s + g.questions.filter((q) => activeNoSet.has(q.no)).length, 0)} câu)
            </h2>
            <span className="text-xs font-semibold text-slate-500">Mục tiêu: ≤ 60 giây/câu</span>
          </div>
          {visiblePart7.map((g) => (
            <PassageGroupView
              key={g.id}
              group={g}
              testTitle={test.title}
              activeNoSet={activeNoSet}
              answers={answers}
              submitted={submitted}
              instantExplain={instantExplain}
              showVi={showVi}
              passagePct={passagePct}
              stacked={contentWidth === "narrow"}
              viSide={viMode === "side"}
              onPick={handlePick}
              onOpenDict={setDictTerm}
            />
          ))}
        </section>
      ) : null}
      </div>
      {dictTerm ? (
        <DictionaryModal term={dictTerm} onClose={() => setDictTerm(null)} />
      ) : null}
    </div>
  );
}

type ContentWidth = "narrow" | "medium" | "wide" | "full";
const CONTENT_MAX: Record<ContentWidth, string> = {
  narrow: "880px",
  medium: "1120px",
  wide: "1440px",
  full: "none",
};
const CONTENT_WIDTH_OPTIONS: { id: ContentWidth; label: string }[] = [
  { id: "narrow", label: "Hẹp" },
  { id: "medium", label: "Vừa" },
  { id: "wide", label: "Rộng" },
  { id: "full", label: "Full" },
];

function renderPassageHeader(header: string): ReactNode {
  const m = header.match(/^(Questions?\s+\d+(?:\s*[-–]\s*\d+)?)(\s+.*)$/i);
  if (!m) return header;
  return (
    <>
      <strong className="font-bold text-slate-900">{m[1]}</strong>
      <span className="font-normal text-slate-700">{m[2]}</span>
    </>
  );
}

function PassageGroupView({
  group,
  testTitle,
  activeNoSet,
  answers,
  submitted,
  instantExplain,
  showVi,
  passagePct,
  stacked,
  viSide,
  onPick,
  onOpenDict,
}: {
  group: Et24PassageGroup;
  testTitle: string;
  activeNoSet: Set<number>;
  answers: Record<number, "A" | "B" | "C" | "D">;
  submitted: boolean;
  instantExplain: boolean;
  showVi: boolean;
  passagePct: number;
  stacked: boolean;
  viSide: boolean;
  onPick: (qNo: number, opt: "A" | "B" | "C" | "D") => void;
  onOpenDict: (term: string) => void;
}) {
  const [localVi, setLocalVi] = useState(false);
  const displayVi = showVi || localVi;
  const qs = group.questions.filter((q) => activeNoSet.has(q.no));
  const blankFills = useMemo(() => buildBlankFills(group.questions), [group.questions]);
  const enSegments = useMemo(() => splitPassageSegments(group.enParagraphs), [group.enParagraphs]);
  const docAnchor = `doc-${group.questions[0]?.no ?? 0}`;
  // Cuộn tới văn bản / khối câu hỏi (scroll-margin trong .et24-doc-anchor chừa chỗ cho các thanh dính)
  const jumpTo = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
  const sideLayout = viSide && (showVi || localVi) && group.viParagraphs.length > 0;
  // Manh mối chỉ tô sáng trong đoạn văn khi câu tương ứng đã được chấm / xem đáp án
  const revealedClues = qs
    .filter((q) => submitted || (instantExplain && Boolean(answers[q.no])))
    .flatMap((q) => (q.clue ?? []).map((text) => ({ text, label: q.label ?? String(q.no) })));

  // Tên từng văn bản lấy từ câu dẫn ETS ("…the following article and e-mail") — khớp số văn bản thì dùng,
  // không thì đoán theo nội dung (documentKind)
  const headerDocNames = docNamesFromHeader(group.header);
  const docName = (i: number, seg: string[]) =>
    headerDocNames.length === enSegments.length && headerDocNames[i] ? headerDocNames[i]! : documentKind(seg);
  const qRange = shortQuestionRange(group.header);

  return (
    <div className="rounded-3xl border-2 border-slate-200 bg-white p-3 shadow-sm sm:p-5">
      {/* Đầu nhóm câu gọn 1 dòng: [Double] Q176–180 · article + e-mail … [Dịch]; câu dẫn đầy đủ chỉ hiện từ sm */}
      <div className="mb-3 flex items-center gap-2 border-b border-slate-100 pb-2.5 dark:border-slate-700">
        <PassageTypeChip kind={group.passageType} />
        <p className="min-w-0 flex-1 truncate text-sm text-slate-700 dark:text-slate-200 sm:whitespace-normal">
          <span className="sm:hidden">
            {qRange ? <strong className="font-bold text-slate-900 dark:text-white">{qRange}</strong> : null}
            {headerDocNames.length > 0 ? <span className="text-slate-500 dark:text-slate-400"> · {headerDocNames.join(" + ")}</span> : null}
          </span>
          <span className="hidden sm:inline">{renderPassageHeader(group.header)}</span>
        </p>
        {group.viParagraphs.length > 0 ? (
          <button
            type="button"
            onClick={() => setLocalVi((v) => !v)}
            aria-pressed={displayVi}
            title={displayVi ? "Ẩn bản dịch" : "Xem bản dịch"}
            className={`inline-flex shrink-0 items-center gap-1 rounded-lg border px-2 py-1 text-xs font-semibold ${
              displayVi
                ? "border-teal-300 bg-teal-50 text-teal-800 dark:border-teal-700 dark:bg-teal-950/60 dark:text-teal-200"
                : "border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-600 dark:text-slate-300 dark:hover:bg-slate-800"
            }`}
          >
            <BookOpen className="h-3.5 w-3.5" />
            <span>Dịch</span>
          </button>
        ) : null}
      </div>

      <div
        className={
          sideLayout
            ? "grid grid-cols-1 gap-5 xl:grid-cols-2 xl:[&>*:last-child]:col-span-2"
            : stacked
            ? "grid grid-cols-1 gap-5"
            : // grid-cols-1 = minmax(0,1fr): cột không bị chữ dài (e-mail, URL) đẩy rộng quá màn hình điện thoại
              "grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,var(--et24-split-l))_minmax(0,var(--et24-split-r))]"
        }
        style={
          {
            "--et24-split-l": `${passagePct}fr`,
            "--et24-split-r": `${100 - passagePct}fr`,
          } as CSSProperties
        }
      >
        {/* Left: Passage */}
        <div className="et24-passage-scale space-y-4 self-start">
          {enSegments.length > 1 ? (
            // Cụm 2–3 văn bản: thanh dính để nhảy nhanh giữa các văn bản và tới câu hỏi (chỉ màn hình nhỏ)
            <nav
              data-hscroll
              aria-label="Chuyển nhanh giữa các văn bản"
              className="sticky top-[calc(var(--et24-bar-h,0px)+0.25rem)] z-10 -mx-1 flex gap-1 overflow-x-auto rounded-xl border border-indigo-100 bg-white/95 p-1 text-xs shadow-sm backdrop-blur [scrollbar-width:none] dark:border-slate-700 dark:bg-slate-900/95 lg:hidden"
            >
              {enSegments.map((seg, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => jumpTo(`${docAnchor}-${i}`)}
                  className="shrink-0 rounded-lg bg-indigo-50 px-2 py-1 font-bold text-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-200"
                >
                  {i + 1}. {docName(i, seg)}
                </button>
              ))}
              <button
                type="button"
                onClick={() => jumpTo(`${docAnchor}-q`)}
                className="ml-auto shrink-0 rounded-lg bg-amber-100 px-2 py-1 font-bold text-amber-900 dark:bg-amber-900/50 dark:text-amber-100"
              >
                Câu hỏi ↓
              </button>
            </nav>
          ) : null}
          {enSegments.map((seg, sIdx) => (
            <div key={sIdx} id={`${docAnchor}-${sIdx}`} className="et24-doc-anchor">
              {enSegments.length > 1 ? (
                <p className="mb-1 text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  Văn bản {sIdx + 1}/{enSegments.length} · <span className="normal-case">{docName(sIdx, seg)}</span>
                </p>
              ) : null}
              <PassageDocumentSegment
                lines={seg}
                header={group.header}
                passageType={group.passageType}
                revealedClues={revealedClues}
              />
            </div>
          ))}
          {displayVi && !sideLayout && group.viParagraphs.length > 0 ? (
            <div className="et24-vi-box space-y-3 pt-1">
              <p className="et24-vi-label text-xs font-bold uppercase tracking-wide text-teal-700">
                Bản dịch tiếng Việt
              </p>
              {splitPassageSegments(group.viParagraphs).map((seg, sIdx) => (
                <PassageDocumentSegment
                  key={`vi-${sIdx}`}
                  lines={seg}
                  header={group.header}
                  passageType={group.passageType}
                  revealedClues={[]}
                  isVi
                />
              ))}
            </div>
          ) : null}
        </div>

        {sideLayout ? (
          <div className="et24-passage-scale et24-vi-box space-y-3 self-start">
            <p className="et24-vi-label text-xs font-bold uppercase tracking-wide text-teal-700">
              Bản dịch tiếng Việt
            </p>
            {splitPassageSegments(group.viParagraphs).map((seg, sIdx) => (
              <PassageDocumentSegment
                key={`vi-side-${sIdx}`}
                lines={seg}
                header={group.header}
                passageType={group.passageType}
                revealedClues={[]}
                isVi
              />
            ))}
          </div>
        ) : null}

        {/* Right: Questions */}
        <div id={`${docAnchor}-q`} className="et24-doc-anchor space-y-2.5">
          {qs.map((q) => (
            <QuestionCard
              key={q.no}
              q={q}
              testTitle={testTitle}
              picked={answers[q.no]}
              reveal={submitted || (instantExplain && Boolean(answers[q.no]))}
              showVi={displayVi || submitted || (instantExplain && Boolean(answers[q.no]))}
              viSide={sideLayout}
              blankFills={blankFills}
              onPick={(opt) => onPick(q.no, opt)}
              onOpenDict={onOpenDict}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

function QuestionCard({
  q,
  testTitle,
  picked,
  reveal,
  viSide = false,
  showVi,
  blankFills,
  onPick,
  onOpenDict,
}: {
  q: Et24Question;
  testTitle: string;
  picked?: "A" | "B" | "C" | "D" | undefined;
  reveal: boolean;
  viSide?: boolean;
  showVi: boolean;
  /** Đáp án các câu cùng nhóm, để điền vào ký hiệu ---(131)--- trong manh mối. */
  blankFills?: BlankFills;
  onPick: (opt: "A" | "B" | "C" | "D") => void;
  onOpenDict: (term: string) => void;
}) {
  const isCorrect = picked === q.answer;
  const catMeta = ET24_CATEGORIES[q.category];
  // Part 6: câu chứa chỗ trống đã nằm trong bài đọc → thẻ chỉ hiện "131 · Giới / Liên từ" như đề giấy
  const isP6 = q.part === 6;
  const hasViContent =
    showVi && ((!isP6 && Boolean(q.stemVi)) || q.options.some((opt) => Boolean(opt.textVi)));
  const answerOpt = q.options.find((o) => o.k === q.answer);
  const jumpToBlank = () => {
    const els = [...document.querySelectorAll<HTMLElement>(`[data-blank="${q.no}"]`)].filter(
      (el) => el.offsetParent !== null,
    );
    const el = els[0];
    if (!el) return;
    el.scrollIntoView({ behavior: "smooth", block: "center" });
    for (const b of els) {
      b.classList.add("et24-blank-flash");
      window.setTimeout(() => b.classList.remove("et24-blank-flash"), 1600);
    }
  };

  const renderOptionButton = (opt: Et24Question["options"][number]) => {
    const selected = picked === opt.k;
    const isAns = opt.k === q.answer;
    let cls =
      "border-slate-300 bg-white text-slate-900 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-100 dark:hover:border-slate-500 dark:hover:bg-slate-700";
    if (reveal) {
      if (isAns)
        cls = "border-emerald-500 bg-emerald-100/80 text-emerald-950 font-semibold dark:bg-emerald-950/50 dark:text-emerald-200";
      else if (selected && !isAns)
        cls = "border-rose-400 bg-rose-100/80 text-rose-900 dark:bg-rose-950/50 dark:text-rose-200";
    } else if (selected) {
      cls = "border-amber-400 bg-amber-50 text-amber-950 font-semibold dark:border-amber-400 dark:bg-amber-950/40 dark:text-amber-100";
    }

    return (
      <button
        key={opt.k}
        type="button"
        disabled={reveal}
        onClick={() => onPick(opt.k)}
        className={`read-opt flex min-h-[42px] items-start gap-2 rounded-xl border px-3 py-1.5 sm:min-h-0 text-left transition ${cls}`}
      >
        <span className="font-extrabold">({opt.k})</span>
        <span className="flex-1">
          <span>{opt.text}</span>
          {reveal && !isAns && q.traps?.[opt.k] ? (
            <span className="mt-1 block text-[11px] font-normal text-rose-700">
              <span className="font-bold">Bẫy:</span> {q.traps[opt.k]}
            </span>
          ) : null}
        </span>
        {reveal && isAns ? <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" /> : null}
        {reveal && selected && !isAns ? <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-600" /> : null}
      </button>
    );
  };

  return (
    <div
      className={`rounded-2xl border-2 p-2.5 transition sm:p-3.5 ${
        reveal
          ? isCorrect
            ? "border-emerald-300 bg-emerald-50/30"
            : "border-rose-300 bg-rose-50/30"
          : "border-slate-200 bg-white"
      }`}
    >
      <div className={
          hasViContent
            ? viSide
              ? "grid gap-x-4 gap-y-1.5 xl:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] xl:items-stretch"
              : "grid gap-y-1.5"
            : "space-y-2"
        }>
        {/* Row 1 Left: English question stem */}
        {isP6 ? (
          <div className={`min-w-0 ${hasViContent && viSide ? "xl:col-span-2" : ""}`}>
            <p className="read-q flex items-center gap-2 font-medium leading-[1.35] text-slate-900">
              <button
                type="button"
                onClick={jumpToBlank}
                title="Xem chỗ trống trong bài đọc"
                className="inline-block rounded-md bg-slate-900 px-1.5 py-0.5 text-xs font-extrabold text-white hover:bg-sky-700 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-sky-300"
              >
                {q.label ?? q.no}
              </button>
              <span className="text-sm font-semibold text-slate-600 dark:text-slate-300">{catMeta.shortName}</span>
            </p>
          </div>
        ) : (
        <div className="min-w-0">
          <p className="read-q font-medium leading-[1.35] text-slate-900">
            <span className="mr-1.5 inline-block rounded-md bg-slate-900 px-1.5 py-0.5 text-xs font-extrabold text-white">
              {q.label ?? q.no}
            </span>
            {reveal && q.part === 5 && q.clue ? highlightClues(q.stem, q.clue.map((text) => ({ text, label: "" }))) : q.stem}
            <span
              title={catMeta.name}
              className="ml-1.5 inline-block align-middle rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-semibold leading-none text-slate-600 dark:bg-slate-800 dark:text-slate-300"
            >
              {catMeta.shortName}
            </span>
          </p>
        </div>
        )}

        {/* Row 1 Right: Vietnamese question stem */}
        {hasViContent && !isP6 ? (
          <div className="et24-vi-box et24-vi-text min-w-0 flex items-start rounded-xl border border-teal-200/80 bg-teal-50/40 px-3 py-1.5 text-[13px] font-medium leading-snug text-slate-800 dark:border-teal-800/60 dark:bg-teal-950/30 dark:text-slate-100">
            <span>{q.stemVi ?? ""}</span>
          </div>
        ) : null}

        {/* Rows 2-5: Each option paired horizontally with its Vietnamese translation */}
        {hasViContent ? (
          q.options.map((opt) => (
            <div key={opt.k} className="contents">
              {renderOptionButton(opt)}
              <div className={`${viSide ? "ml-5 xl:ml-0" : "ml-5"} et24-vi-box et24-vi-text min-w-0 flex items-start gap-1.5 rounded-xl border border-teal-200/70 bg-teal-50/30 px-3 py-2 text-[13px] leading-relaxed text-slate-700 dark:border-teal-800/50 dark:bg-teal-950/25 dark:text-slate-200`}>
                <span className="shrink-0 font-bold text-slate-800 dark:text-slate-200">({opt.k})</span>
                <span>{opt.textVi ?? "—"}</span>
              </div>
            </div>
          ))
        ) : (
          <div className="flex flex-col gap-1.5">
            {q.options.map((opt) => renderOptionButton(opt))}
          </div>
        )}
      </div>

      {reveal ? (
        <div className="mt-2.5 rounded-xl border border-slate-200 bg-white/90 p-2.5 text-xs sm:mt-3 sm:p-3 text-slate-700 dark:border-slate-700 dark:bg-slate-900/90 dark:text-slate-200">
          <p className="font-bold text-slate-900 dark:text-white">
            Đáp án đúng: <span className="text-emerald-700 dark:text-emerald-400">({q.answer})</span>
            <span className="ml-2 font-medium text-slate-500 dark:text-slate-400">· {catMeta.name}</span>
          </p>
          {isP6 && /-{3,}|_{3,}/.test(q.stem) ? (
            <div className="mt-2 rounded-lg border border-sky-200 bg-sky-50/80 p-2 text-[13px] leading-relaxed dark:border-sky-800/70 dark:bg-sky-950/40">
              <p className="text-[11px] font-bold uppercase tracking-wider text-sky-800 dark:text-sky-300">Câu chứa chỗ trống</p>
              <p className="mt-0.5 text-slate-900 dark:text-slate-100">{fillBlank(q.stem, answerOpt?.text ?? "")}</p>
              {q.stemVi && /-{3,}|_{3,}/.test(q.stemVi) ? (
                <p className="mt-0.5 text-slate-600 dark:text-slate-300">{fillBlank(q.stemVi, answerOpt?.textVi ?? "")}</p>
              ) : null}
            </div>
          ) : null}
          {q.clue && q.clue.length > 0 ? (
            <div className="mt-2 rounded-lg border border-amber-200 bg-amber-50/70 p-2">
              <p className="font-bold text-amber-900">🔎 Manh mối {q.part === 5 ? "trong câu" : "trong bài"}</p>
              {q.clue.map((c) => (
                <p key={c} className="mt-0.5 italic text-slate-800">
                  “{q.part === 5 ? fillBlank(c, answerOpt?.text ?? "") : fillBlankMarkers(c, q.no, blankFills)}”
                </p>
              ))}
              {q.clueVi ? (
                <p className="mt-0.5 text-slate-600">
                  →{" "}
                  {q.part === 5
                    ? fillBlank(q.clueVi, answerOpt?.textVi ?? "")
                    : fillBlankMarkers(q.clueVi, q.no, blankFills, true)}
                </p>
              ) : null}
            </div>
          ) : null}
          {q.paraphrase ? (
            <p className="mt-2 text-slate-700">
              <span className="font-bold text-indigo-700">⇄ Paraphrase:</span> {q.paraphrase}
            </p>
          ) : null}
          {q.explanation ? (
            <div className="mt-2">
              <p className="font-bold text-slate-900">Vì sao chọn ({q.answer})</p>
              <p className="mt-0.5 whitespace-pre-line leading-relaxed text-slate-600">{q.explanation}</p>
            </div>
          ) : null}
          {q.traps && Object.keys(q.traps).length > 0 ? (
            <div className="mt-2">
              <p className="font-bold text-rose-800">Bẫy ở các phương án sai</p>
              <ul className="mt-0.5 space-y-0.5">
                {(["A", "B", "C", "D"] as const)
                  .filter((k) => k !== q.answer && q.traps?.[k])
                  .map((k) => (
                    <li key={k} className="text-slate-600">
                      <span className="font-bold">({k})</span> {q.traps?.[k]}
                    </li>
                  ))}
              </ul>
            </div>
          ) : null}
          <Et24VocabSection q={q} testTitle={testTitle} compact onOpenDict={onOpenDict} />
        </div>
      ) : null}
    </div>
  );
}

export type BlankFills = Record<number, { en: string; vi: string }>;

/** Đáp án (EN + VI) của từng câu, dùng để điền vào ký hiệu chỗ trống ---(131)--- trong manh mối. */
export function buildBlankFills(qs: Et24Question[]): BlankFills {
  const out: BlankFills = {};
  for (const q of qs) {
    const o = q.options.find((x) => x.k === q.answer);
    if (o) out[q.no] = { en: o.text, vi: o.textVi ?? o.text };
  }
  return out;
}

/**
 * Thay ký hiệu thô "---(131)---" trong manh mối bằng đáp án: chỗ trống của câu đang xem tô xanh,
 * chỗ trống câu khác gạch chân chấm (rê chuột thấy số câu). Câu điền cả câu (không có đáp án ngắn) vẫn được điền.
 */
export function fillBlankMarkers(text: string, currentNo: number, fills: BlankFills = {}, vi = false): ReactNode {
  const parts = text.split(/-{3}\(?(\d{3})\)?-{3}/);
  if (parts.length === 1) return text;
  return (
    <>
      {parts.map((p, i) => {
        if (i % 2 === 0) return p;
        const no = Number(p);
        const f = fills[no];
        const fill = f ? (vi ? f.vi : f.en) : "";
        return no === currentNo ? (
          <mark
            key={i}
            className="rounded bg-emerald-100 px-0.5 font-semibold not-italic text-emerald-900 dark:bg-emerald-900/60 dark:text-emerald-100"
          >
            {fill || "_____"}
          </mark>
        ) : (
          <span key={i} title={`Chỗ trống câu ${no}`} className="underline decoration-slate-400 decoration-dotted underline-offset-2">
            {fill || `(${no}) _____`}
          </span>
        );
      })}
    </>
  );
}

/** Kết quả 1 Part trong lượt làm bài → dữ liệu cho ước tính điểm RC. */
function partPerf(st: { total: number; correct: number; time: number; timed: number }): PartPerf {
  return { answered: st.total, correct: st.correct, avgSec: st.timed > 0 ? Math.round(st.time / st.timed) : null };
}

/** Điền đáp án đúng vào chỗ trống đầu tiên ("-------" hoặc "___") và tô nổi bật. */
export function fillBlank(text: string, answer: string): ReactNode {
  const m = text.match(/-{3,}|_{3,}/);
  if (!m || m.index === undefined) return text;
  const fill = answer.trim() || m[0];
  return (
    <>
      {text.slice(0, m.index)}
      <mark className="rounded bg-emerald-100 px-0.5 font-semibold text-emerald-900 dark:bg-emerald-900/60 dark:text-emerald-100">
        {fill}
      </mark>
      {text.slice(m.index + m[0].length)}
    </>
  );
}
