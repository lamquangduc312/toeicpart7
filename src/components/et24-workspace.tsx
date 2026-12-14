import { Link } from "@tanstack/react-router";
import {
  AlertTriangle,
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  Clock,
  Eye,
  Gauge,
  Maximize2,
  Minimize2,
  Moon,
  Paperclip,
  RotateCcw,
  Sun,
  Target,
  User,
  Users,
  XCircle,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  ET24_CATEGORIES,
  PACE_BENCHMARKS,
  estimateRcScore,
  type Et24CategoryId,
  type Et24PassageGroup,
  type Et24Question,
  type Et24Test,
} from "@/lib/et24";
import { recordEt24AnswersBatch, recordEt24Round, useProgress, type Et24AnswerEntry } from "@/lib/progress";

export type Et24Mode = "full" | "part5" | "part6" | "part7" | "wrong" | "category";

interface Et24WorkspaceProps {
  test: Et24Test;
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
  initialMode,
  initialCategory,
}: Et24WorkspaceProps) {
  const store = useProgress();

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
  const [darkMode, setDarkMode] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const lastPickTimeRef = useRef(0);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      if (window.localStorage.getItem("et24-dark-mode") === "1") setDarkMode(true);
    } catch {
      // ignore storage errors
    }
  }, []);

  const toggleDarkMode = () => {
    setDarkMode((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem("et24-dark-mode", next ? "1" : "0");
      } catch {
        // ignore storage errors
      }
      return next;
    });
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

  // Câu sai đã lưu: tra theo đề gốc + số câu gốc (bộ luyện chủ điểm gộp câu từ nhiều đề)
  const wrongSet = useMemo(() => {
    const wrongKeys = new Set<string>();
    for (const rec of Object.values(store.questions)) {
      if (rec.slug.startsWith("et24:") && !rec.correct) wrongKeys.add(`${rec.slug}#${rec.questionNo}`);
    }
    const s = new Set<number>();
    for (const q of allQuestions) {
      if (wrongKeys.has(`et24:${q.srcTestId ?? test.id}#${q.srcNo ?? q.no}`)) s.add(q.no);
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
    for (const [srcId, entries] of byTest) recordEt24AnswersBatch(srcId, entries);
    // Điểm RC chỉ có ý nghĩa khi làm trọn đề 100 câu; các chế độ luyện lẻ chỉ lưu tỷ lệ đúng.
    const rcScore = isFullMock ? estimateRcScore(correctCount, activeQuestions.length) : 0;
    recordEt24Round(test.id, mode, correctCount, activeQuestions.length, rcScore, elapsedSec);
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
          ? "fixed inset-0 z-50 overflow-y-auto px-3 pb-16 pt-4 sm:px-6 lg:px-8"
          : "mx-auto w-full max-w-[1440px] px-3 pb-16 pt-4 sm:px-6 lg:px-8"
      }${!darkMode && isFullscreen ? " bg-[#fff9ef]" : ""}`}
    >
      <div className={isFullscreen ? "mx-auto w-full max-w-[1600px]" : ""}>
      {/* Top sticky control bar */}
      <div
        className={`et24-sticky-bar sticky ${
          isFullscreen ? "top-0" : "top-[var(--header-h,0px)]"
        } z-20 mb-6 rounded-2xl border-2 border-amber-200 bg-white/95 p-3 shadow-sm backdrop-blur`}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Link
              to="/et24"
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
              title="Quay lại danh sách đề ET24"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <div>
              <h1 className="font-display text-base font-extrabold text-slate-900 sm:text-lg">
                {test.title}
              </h1>
              <p className="text-xs text-slate-500">
                Đã chọn {answeredCount}/{activeQuestions.length} câu
              </p>
            </div>
          </div>

          {/* Mode pills */}
          <div className="flex flex-wrap items-center gap-1.5">
            {!isPooled && test.part5.length > 0 && test.part6.length > 0 && test.part7.length > 0 ? (
              <button
                type="button"
                onClick={() => resetSession("full")}
                className={`rounded-xl px-2.5 py-1.5 text-xs font-bold transition ${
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
                className={`rounded-xl px-2.5 py-1.5 text-xs font-bold transition ${
                  mode === "part5"
                    ? "bg-indigo-600 text-white"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                }`}
              >
                Part 5 ({test.part5.length})
              </button>
            ) : null}
            {test.part6.length > 0 ? (
              <button
                type="button"
                onClick={() => resetSession("part6")}
                className={`rounded-xl px-2.5 py-1.5 text-xs font-bold transition ${
                  mode === "part6"
                    ? "bg-indigo-600 text-white"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                }`}
              >
                Part 6 ({test.part6.reduce((s, g) => s + g.questions.length, 0)})
              </button>
            ) : null}
            {test.part7.length > 0 ? (
              <button
                type="button"
                onClick={() => resetSession("part7")}
                className={`rounded-xl px-2.5 py-1.5 text-xs font-bold transition ${
                  mode === "part7"
                    ? "bg-indigo-600 text-white"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                }`}
              >
                Part 7 ({test.part7.reduce((s, g) => s + g.questions.length, 0)})
              </button>
            ) : null}
            {wrongSet.size > 0 ? (
              <button
                type="button"
                onClick={() => resetSession("wrong")}
                className={`rounded-xl px-2.5 py-1.5 text-xs font-bold transition ${
                  mode === "wrong"
                    ? "bg-rose-600 text-white"
                    : "bg-rose-50 text-rose-700 hover:bg-rose-100"
                }`}
              >
                Câu sai ({wrongSet.size})
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => resetSession("category")}
              className={`rounded-xl px-2.5 py-1.5 text-xs font-bold transition ${
                mode === "category"
                  ? "bg-teal-600 text-white"
                  : "bg-teal-50 text-teal-700 hover:bg-teal-100"
              }`}
            >
              {isPooled ? `Cả lượt (${allQuestions.length})` : "Theo chủ điểm"}
            </button>
          </div>

          {/* Timer + Pace + Submit */}
          <div className="flex flex-wrap items-center gap-2">
            <div
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold ${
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
                className={`hidden items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold sm:inline-flex ${
                  avgSecPerQ <= targetSec
                    ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                    : "border-amber-200 bg-amber-50 text-amber-800"
                }`}
                title={`Mục tiêu tốc độ: ≤ ${targetSec}s/câu`}
              >
                <Gauge className="h-3.5 w-3.5" />
                <span>
                  {avgSecPerQ}s/câu (mục tiêu ≤{targetSec}s)
                </span>
              </div>
            ) : null}

            <button
              type="button"
              onClick={() => setShowVi((v) => !v)}
              title="Bật/tắt bản dịch tiếng Việt cho toàn bộ bài làm"
              className={`inline-flex items-center gap-1 whitespace-nowrap rounded-xl border px-2.5 py-1.5 text-xs font-semibold ${
                showVi
                  ? "border-indigo-300 bg-indigo-50 text-indigo-700"
                  : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
              }`}
            >
              <BookOpen className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{showVi ? "Ẩn dịch" : "Dịch toàn bộ"}</span>
            </button>

            <button
              type="button"
              onClick={toggleDarkMode}
              title={darkMode ? "Chuyển sang nền sáng" : "Chuyển sang nền tối (dễ nhìn ban đêm)"}
              aria-label={darkMode ? "Chuyển sang nền sáng" : "Chuyển sang nền tối"}
              className="inline-flex items-center gap-1 whitespace-nowrap rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
            >
              {darkMode ? <Sun className="h-3.5 w-3.5 text-amber-400" /> : <Moon className="h-3.5 w-3.5" />}
            </button>

            <button
              type="button"
              onClick={() => void toggleFullscreen()}
              title={isFullscreen ? "Thoát toàn màn hình (Esc)" : "Mở toàn màn hình tập trung làm bài"}
              aria-label={isFullscreen ? "Thoát toàn màn hình" : "Mở toàn màn hình"}
              className={`inline-flex items-center gap-1 whitespace-nowrap rounded-xl border px-2.5 py-1.5 text-xs font-semibold ${
                isFullscreen
                  ? "border-indigo-300 bg-indigo-50 text-indigo-700"
                  : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
              }`}
            >
              {isFullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
              <span className="hidden md:inline">{isFullscreen ? "Thu nhỏ" : "Toàn màn hình"}</span>
            </button>

            {mode !== "full" ? (
              <button
                type="button"
                onClick={() => setInstantExplain((v) => !v)}
                className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs font-semibold ${
                  instantExplain
                    ? "border-indigo-300 bg-indigo-50 text-indigo-700"
                    : "border-slate-200 bg-white text-slate-600"
                }`}
              >
                <Eye className="h-3.5 w-3.5" />
                <span>Đáp án ngay</span>
              </button>
            ) : null}

            {!submitted ? (
              <button
                type="button"
                onClick={handleSubmit}
                disabled={activeQuestions.length === 0}
                className="btn btn-indigo px-4 py-1.5 text-xs font-bold"
              >
                Nộp bài & Chấm điểm
              </button>
            ) : (
              <button
                type="button"
                onClick={() => resetSession()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-200"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Làm lại</span>
              </button>
            )}
          </div>
        </div>

        {/* Category selector when in category mode */}
        {mode === "category" && !isPooled ? (
          <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-2.5">
            <span className="text-xs font-bold text-slate-600">Chọn chủ điểm:</span>
            {(Object.keys(ET24_CATEGORIES) as Et24CategoryId[]).map((cid) => {
              const count = allQuestions.filter((q) => q.category === cid).length;
              if (count === 0) return null;
              return (
                <button
                  key={cid}
                  type="button"
                  onClick={() => {
                    setSelectedCategory(cid);
                    resetSession("category");
                  }}
                  className={`rounded-lg px-2 py-1 text-[11px] font-semibold transition ${
                    selectedCategory === cid
                      ? "bg-teal-600 text-white"
                      : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                  }`}
                >
                  {ET24_CATEGORIES[cid].name} ({count})
                </button>
              );
            })}
          </div>
        ) : null}
      </div>

      {/* Post-submit Result Summary */}
      {submitted && summaryBreakdown ? (
        <div className="mb-8 rounded-3xl border-2 border-emerald-200 bg-gradient-to-br from-emerald-50/70 via-white to-indigo-50/50 p-5 shadow-sm sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-800">
                <Target className="h-3.5 w-3.5" />
                Kết quả {test.title}
              </span>
              <h2 className="mt-2 font-display text-2xl font-extrabold text-slate-900">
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
                  <span className="block text-xs text-slate-500">
                    Điểm RC quy đổi chỉ tính khi làm trọn đề ở chế độ Full 75p.
                  </span>
                )}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setShowVi((v) => !v)}
                className="rounded-xl border border-indigo-200 bg-white px-3.5 py-2 text-xs font-bold text-indigo-700 hover:bg-indigo-50"
              >
                {showVi ? "Ẩn dịch tiếng Việt" : "Hiện dịch song ngữ Anh–Việt"}
              </button>
              <Link
                to="/tien-do"
                className="btn btn-indigo px-4 py-2 text-xs font-bold"
              >
                Xem Dashboard 620 → 750
              </Link>
            </div>
          </div>

          {/* Part accuracy + pace */}
          <div className="mt-5 grid gap-3 sm:grid-cols-3">
            {([5, 6, 7] as const).map((p) => {
              const st = summaryBreakdown.byPart[p];
              if (st.total === 0) return null;
              const acc = Math.round((st.correct / st.total) * 100);
              const avg = st.timed > 0 ? Math.round(st.time / st.timed) : null;
              const bench = PACE_BENCHMARKS[p];
              return (
                <div key={p} className="rounded-2xl border border-slate-200 bg-white p-3.5">
                  <div className="flex items-center justify-between">
                    <span className="font-display text-sm font-extrabold text-slate-800">Part {p}</span>
                    <span className="text-xs font-bold text-indigo-600">
                      {st.correct}/{st.total} ({acc}%)
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-500">
                    Tốc độ TB:{" "}
                    {avg !== null ? (
                      <span className={avg <= bench.targetSec ? "font-bold text-emerald-600" : "font-bold text-amber-600"}>
                        {avg}s/câu (mục tiêu ≤{bench.targetSec}s)
                      </span>
                    ) : (
                      "Chưa đo"
                    )}
                  </p>
                </div>
              );
            })}
          </div>

          {/* Weak categories in this test */}
          {summaryBreakdown.weakCats.length > 0 ? (
            <div className="mt-5 rounded-2xl border border-amber-200 bg-amber-50/70 p-4">
              <h3 className="flex items-center gap-1.5 text-sm font-extrabold text-amber-900">
                <AlertTriangle className="h-4 w-4 text-amber-600" />
                Chủ điểm sai nhiều cần ôn ngay
              </h3>
              <div className="mt-3 grid gap-3 md:grid-cols-2">
                {summaryBreakdown.weakCats.map(([cid, stats]) => {
                  const meta = ET24_CATEGORIES[cid];
                  return (
                    <div key={cid} className="rounded-xl border border-amber-200 bg-white p-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-extrabold text-slate-900">{meta.name}</span>
                        <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[11px] font-bold text-rose-700">
                          Sai {stats.wrong}/{stats.total}
                        </span>
                      </div>
                      <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-slate-600">
                        {meta.studyTips.slice(0, 2).map((tip) => (
                          <li key={tip}>{tip}</li>
                        ))}
                      </ul>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : null}
        </div>
      ) : null}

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
          <div className="grid gap-4 lg:grid-cols-2">
            {visiblePart5.map((q) => (
              <QuestionCard
                key={q.no}
                q={q}
                picked={answers[q.no]}
                reveal={submitted || (instantExplain && Boolean(answers[q.no]))}
                showVi={showVi || submitted || (instantExplain && Boolean(answers[q.no]))}
                onPick={(opt) => handlePick(q.no, opt)}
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
              activeNoSet={activeNoSet}
              answers={answers}
              submitted={submitted}
              instantExplain={instantExplain}
              showVi={showVi}
              onPick={handlePick}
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
              activeNoSet={activeNoSet}
              answers={answers}
              submitted={submitted}
              instantExplain={instantExplain}
              showVi={showVi}
              onPick={handlePick}
            />
          ))}
        </section>
      ) : null}
      </div>
    </div>
  );
}

function isCenteredPassageHeading(p: string, idx: number): boolean {
  const trimmed = p.trim();
  if (!trimmed || trimmed.length > 60) return false;
  if (/^(To|From|Date|Subject|Attachment):/i.test(trimmed)) return false;
  if (idx !== 0) return false;
  return /[A-Z]/.test(trimmed) && !/[a-z]/.test(trimmed);
}

function isBoldSubheading(p: string): boolean {
  const trimmed = p.trim();
  if (!trimmed || trimmed.length > 60) return false;
  return /[A-Z]/.test(trimmed) && !/[a-z]/.test(trimmed);
}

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

const EMAIL_HEADER_RE = /^(To|From|Date|Sent|Subject|Re|Cc|Bcc|Attachments?):\s*(.*)$/i;
const CHAT_LINE_RE = /^([^:()[\]]+?)\s+([(\[]?\d{1,2}:\d{2}(?:\s*(?:A\.?M\.?|P\.?M\.?))?[)\]]?)\s*:\s*(.+)$/i;
const PAIR_ROW_RE = /^(.+?)\s+—\s+(.+)$/;
const WEB_URL_RE = /^(?:https?:\/\/|www\.)\S+$/i;

function splitPassageSegments(paragraphs: string[]): string[][] {
  const segments: string[][] = [];
  let cur: string[] = [];
  for (const p of paragraphs) {
    if (/^─+$/.test(p.trim())) {
      if (cur.length > 0) {
        segments.push(cur);
        cur = [];
      }
    } else {
      cur.push(p);
    }
  }
  if (cur.length > 0) segments.push(cur);
  return segments;
}

function parseEmailSegment(lines: string[]): {
  headers: { label: string; value: string; isAttachment: boolean }[];
  body: string[];
} | null {
  const headers: { label: string; value: string; isAttachment: boolean }[] = [];
  let idx = 0;
  if (lines.length > 0 && lines[0]!.includes("|") && EMAIL_HEADER_RE.test(lines[0]!.split("|")[0]!.trim())) {
    const parts = lines[0]!.split("|").map((s) => s.trim());
    if (parts.every((part) => EMAIL_HEADER_RE.test(part))) {
      for (const part of parts) {
        const m = part.match(EMAIL_HEADER_RE)!;
        const key = m[1]!;
        headers.push({
          label: `${key}:`,
          value: m[2] ?? "",
          isAttachment: /^attachments?$/i.test(key),
        });
      }
      if (headers.length >= 2) return { headers, body: lines.slice(1) };
      headers.length = 0;
    }
  }
  while (idx < lines.length) {
    const m = lines[idx]!.trim().match(EMAIL_HEADER_RE);
    if (!m) break;
    const key = m[1]!;
    headers.push({
      label: `${key}:`,
      value: m[2] ?? "",
      isAttachment: /^attachments?$/i.test(key),
    });
    idx++;
  }
  if (headers.length < 2) return null;
  return { headers, body: lines.slice(idx) };
}

function parseChatSegment(lines: string[]): { sender?: string; time?: string; text: string }[] | null {
  if (lines.length < 2) return null;
  const parsed = lines.map((line) => {
    const m = line.trim().match(CHAT_LINE_RE);
    if (!m) return { text: line };
    return { sender: m[1]!.trim(), time: m[2]!.trim(), text: m[3]!.trim() };
  });
  const matchedCount = parsed.filter((x) => x.sender).length;
  if (matchedCount < 2 || matchedCount < Math.ceil(lines.length * 0.7)) return null;
  return parsed;
}

function renderScheduleCell(raw: string, revealedClues: ClueMark[]): ReactNode {
  const hasUnderline = /\(underlined\)/i.test(raw);
  const clean = raw.replace(/\s*\(underlined\)/gi, "").trim();
  const content = highlightClues(clean, revealedClues);
  return hasUnderline ? <span className="underline decoration-1 underline-offset-4">{content}</span> : content;
}

function renderDocumentBody(lines: string[], revealedClues: ClueMark[], isVi = false): ReactNode {
  const blocks: ReactNode[] = [];
  let i = 0;
  while (i < lines.length) {
    const cur = lines[i]!;
    if (PAIR_ROW_RE.test(cur.trim()) && !/^—\s*\[\d+\]\s*—$/.test(cur.trim())) {
      const rows: { left: string; right: string; raw: string }[] = [];
      while (i < lines.length) {
        const line = lines[i]!.trim();
        const m = line.match(PAIR_ROW_RE);
        if (!m || /^—\s*\[\d+\]\s*—$/.test(line)) break;
        rows.push({ left: m[1]!.trim(), right: m[2]!.trim(), raw: line });
        i++;
      }
      if (rows.length >= 2) {
        const firstIsHeader = !/\d/.test(rows[0]!.left) && !/\d/.test(rows[0]!.right);
        blocks.push(
          <div
            key={`tbl-${i}`}
            className="mx-auto my-2 grid w-fit grid-cols-[auto_auto_auto] items-center gap-x-5 gap-y-1 text-[15px]"
          >
            {rows.map((r, rIdx) => {
              const isHdr = firstIsHeader && rIdx === 0;
              return (
                <div key={rIdx} className="contents">
                  <div className={isHdr ? "font-bold text-slate-900" : "text-center text-slate-900"}>
                    {renderScheduleCell(r.left, revealedClues)}
                  </div>
                  <div className="text-center text-slate-600">{isHdr ? "" : "—"}</div>
                  <div className={isHdr ? "font-bold text-slate-900" : "text-center text-slate-900"}>
                    {renderScheduleCell(r.right, revealedClues)}
                  </div>
                </div>
              );
            })}
          </div>,
        );
        continue;
      }
      // Single row only -> render normally
      blocks.push(
        <p key={`p-${i - 1}`} className={isCenteredPassageHeading(cur, i - 1) ? "text-center font-semibold tracking-wide" : undefined}>
          {highlightClues(cur, revealedClues)}
        </p>,
      );
      continue;
    }

    const trimmedCur = cur.trim();
    const bulletColon = trimmedCur.match(/^((?:•\s*)?[^:]{3,65}:)\s+(.+)$/);
    const isTitleLine =
      i === 0 && trimmedCur.length <= 80 && !/[.,;]$/.test(trimmedCur) && !EMAIL_HEADER_RE.test(trimmedCur);

    if (bulletColon && !/^https?:/i.test(bulletColon[1]!) && !EMAIL_HEADER_RE.test(trimmedCur)) {
      blocks.push(
        <p key={`p-${i}`} className={trimmedCur.startsWith("•") ? "pl-2" : undefined}>
          <strong className="font-bold text-slate-950">{renderPassageText(bulletColon[1]!, revealedClues, isVi)}</strong>{" "}
          {renderPassageText(bulletColon[2]!, revealedClues, isVi)}
        </p>,
      );
      i++;
      continue;
    }

    blocks.push(
      <p
        key={`p-${i}`}
        className={
          isCenteredPassageHeading(cur, i)
            ? "text-center font-semibold tracking-wide"
            : isBoldSubheading(cur)
            ? "font-bold tracking-wide text-slate-950"
            : isTitleLine
            ? "font-bold text-slate-950"
            : undefined
        }
      >
        {renderPassageText(cur, revealedClues, isVi)}
      </p>,
    );
    i++;
  }
  return blocks;
}

function PassageDocumentSegment({
  lines,
  header,
  passageType,
  revealedClues,
  isVi = false,
}: {
  lines: string[];
  header: string;
  passageType: Et24PassageGroup["passageType"];
  revealedClues: ClueMark[];
  isVi?: boolean;
}) {
  if (passageType === "part6") {
    return (
      <div className="space-y-3 border border-slate-400 bg-white p-5 text-[15px] leading-relaxed text-slate-900 shadow-xs">
        {renderDocumentBody(lines, revealedClues, isVi)}
      </div>
    );
  }

  const email = parseEmailSegment(lines);
  if (email) {
    return (
      <div className="overflow-hidden border border-slate-400 bg-slate-200/80 shadow-xs">
        <div className="flex items-center justify-between border-b border-slate-400 bg-slate-300/75 px-2.5 py-1 text-xs font-bold text-slate-900">
          <span className="inline-block h-3 w-3 border border-slate-500 bg-slate-200" aria-hidden="true" />
          <span className="tracking-wide">*E-mail*</span>
          <span className="inline-block h-3 w-3 border border-slate-500 bg-slate-200" aria-hidden="true" />
        </div>

        <div className="grid grid-cols-[auto_1fr] items-center gap-x-3 gap-y-1.5 px-3 py-2.5 text-sm">
          {email.headers.map((h, i) => (
            <div key={i} className="contents">
              <span className="font-medium text-slate-800">{h.label}</span>
              <div className="flex items-center gap-1.5 border border-slate-400 bg-white px-2.5 py-0.5 text-slate-900">
                {h.isAttachment ? <Paperclip className="h-3.5 w-3.5 shrink-0 text-slate-500" /> : null}
                <span className="min-w-0 break-words">{highlightClues(h.value, revealedClues)}</span>
              </div>
            </div>
          ))}
        </div>

        <div className="mx-2.5 mb-2.5 space-y-3 border border-slate-400 bg-white p-4 text-[15px] leading-relaxed text-slate-900">
          {renderDocumentBody(email.body, revealedClues)}
        </div>
      </div>
    );
  }

  const chat = parseChatSegment(lines);
  if (chat) {
    const isOnlineChat =
      /online\s+chat|chat\s+discussion/i.test(header) ||
      chat.some((m) => m.time && !/^[(\[]/.test(m.time));

    if (isOnlineChat) {
      return (
        <div className="overflow-hidden border border-slate-500 bg-white shadow-xs">
          <div className="flex items-center gap-0 border-b border-slate-500 bg-white px-4 py-2" aria-hidden="true">
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-slate-900 text-white">
              <User className="h-3.5 w-3.5" />
            </span>
            <span className="h-0.5 w-3 bg-slate-900" />
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-slate-900 text-white">
              <Users className="h-3.5 w-3.5" />
            </span>
            <span className="h-0.5 w-3 bg-slate-900" />
            <span className="flex h-6 w-6 items-center justify-center rounded-full border border-slate-900 bg-white text-slate-900">
              <Users className="h-3.5 w-3.5" />
            </span>
          </div>

          <div className="grid grid-cols-[1fr_14px]">
            <div className="space-y-3 p-4 text-[15px] leading-relaxed text-slate-900">
              {chat.map((msg, idx) => (
                <div key={idx}>
                  {msg.sender ? (
                    <div className="font-bold text-slate-900">
                      {msg.sender} {msg.time}
                    </div>
                  ) : null}
                  <div>{highlightClues(msg.text, revealedClues)}</div>
                </div>
              ))}
            </div>
            <div className="flex flex-col justify-between border-l border-slate-500 bg-slate-50" aria-hidden="true">
              <span className="h-3.5 border-b border-slate-400" />
              <span className="h-3.5 border-t border-slate-400" />
            </div>
          </div>
        </div>
      );
    }

    return (
      <div className="mx-auto max-w-md rounded-[2rem] border-[3px] border-slate-800 bg-white px-3.5 py-3 shadow-sm">
        <div className="mb-2.5 flex flex-col items-center gap-1.5" aria-hidden="true">
          <span className="h-2 w-2 rounded-full bg-slate-800" />
          <span className="h-1.5 w-12 rounded-full bg-slate-800" />
        </div>

        <div className="space-y-3.5 border-2 border-slate-700 bg-white p-4 text-[15px] leading-relaxed text-slate-900">
          {chat.map((msg, idx) => (
            <div key={idx}>
              {msg.sender ? (
                <div className="font-bold text-slate-900">
                  {msg.sender} {msg.time}
                </div>
              ) : null}
              <div>{highlightClues(msg.text, revealedClues)}</div>
            </div>
          ))}
        </div>

        <div className="mt-2.5 flex justify-center" aria-hidden="true">
          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-800">
            <span className="h-3 w-3 rounded-[2px] border border-white" />
          </div>
        </div>
      </div>
    );
  }

  // Web page browser frame (starts with URL)
  if (lines.length >= 2 && WEB_URL_RE.test(lines[0]!.trim())) {
    const url = lines[0]!.trim();
    return (
      <div className="overflow-hidden border border-slate-500 bg-slate-200/85 shadow-xs">
        <div className="border-b border-slate-400 bg-slate-200/90 px-3 py-2">
          <div className="rounded-md border border-slate-400 bg-white px-3 py-1 text-sm text-slate-900">
            {highlightClues(url, revealedClues)}
          </div>
        </div>
        <div className="m-2 space-y-3 border border-slate-400 bg-white p-4 text-[15px] leading-relaxed text-slate-900">
          {renderDocumentBody(lines.slice(1), revealedClues)}
        </div>
      </div>
    );
  }

  // Ticket / Pass frame
  const isTicket =
    /\bticket\b/i.test(header) ||
    lines.some((l) => /^(Date of Issuance|Passenger Name|Boarding Pass|Departing|Ticket No)/i.test(l.trim()));
  if (isTicket) {
    return (
      <div className="mx-auto max-w-lg rounded-2xl border-[4px] border-slate-900 bg-white p-5 text-[15px] leading-relaxed text-slate-900 shadow-xs">
        <div className="space-y-2.5">
          {lines.map((line, idx) => {
            const trimmed = line.trim();
            if (idx === 0 && trimmed.length <= 60 && !trimmed.includes(":")) {
              return (
                <p key={idx} className="pb-1 text-center font-display text-lg font-extrabold text-slate-950">
                  {highlightClues(line, revealedClues)}
                </p>
              );
            }
            const kv = trimmed.match(/^([^:]{2,32}:)\s+(.+)$/);
            if (kv) {
              return (
                <div key={idx} className="grid grid-cols-[auto_1fr] gap-x-3">
                  <span className="font-medium text-slate-800">{highlightClues(kv[1]!, revealedClues)}</span>
                  <span className="text-slate-900">{highlightClues(kv[2]!, revealedClues)}</span>
                </div>
              );
            }
            return (
              <p key={idx} className="pt-1 text-slate-900">
                {highlightClues(line, revealedClues)}
              </p>
            );
          })}
        </div>
      </div>
    );
  }

  // Online forum posting frame
  const forumMetaIdx = lines.findIndex((l) => /Posted on:/i.test(l) && /Posted by:/i.test(l));
  if (forumMetaIdx >= 0) {
    const metaParts = lines[forumMetaIdx]!.split("|").map((s) => s.trim());
    return (
      <div className="overflow-hidden border border-slate-500 bg-white shadow-xs">
        <div className="h-2.5 border-b border-slate-500 bg-slate-300" aria-hidden="true" />
        <div className="space-y-3 p-4 text-[15px] leading-relaxed text-slate-900">
          {lines.slice(0, forumMetaIdx).map((t, idx) => (
            <p key={idx} className="font-bold text-slate-950">
              {highlightClues(t, revealedClues)}
            </p>
          ))}
          <div className="flex flex-wrap gap-x-6 gap-y-1 text-sm text-slate-900">
            {metaParts.map((part, pIdx) => {
              const kv = part.match(/^([^:]+:)\s*(.+)$/);
              if (!kv) return <span key={pIdx}>{highlightClues(part, revealedClues)}</span>;
              return (
                <span key={pIdx}>
                  <strong className="font-bold">{kv[1]}</strong> {highlightClues(kv[2]!, revealedClues)}
                </span>
              );
            })}
          </div>
          {renderDocumentBody(lines.slice(forumMetaIdx + 1), revealedClues)}
        </div>
      </div>
    );
  }

  // Newspaper / Magazine article with "Title — By Author"
  const articleMatch = lines.length >= 2 ? lines[0]!.trim().match(/^(.+?)\s+—\s+(By\s+.+)$/i) : null;
  if (articleMatch) {
    return (
      <div className="bg-white p-5 text-[15px] leading-relaxed text-slate-900">
        <p className="pb-1.5 text-center font-display text-lg font-extrabold text-slate-950">
          {highlightClues(articleMatch[1]!, revealedClues)}
        </p>
        <div className="border-t-2 border-slate-900 pt-1.5">
          <p className="pb-3 italic text-slate-800">{highlightClues(articleMatch[2]!, revealedClues)}</p>
          <div className="space-y-3">{renderDocumentBody(lines.slice(1), revealedClues)}</div>
        </div>
        <div className="mt-4 border-t-2 border-slate-900" aria-hidden="true" />
      </div>
    );
  }

  // Invoice frame (e.g. Q196-200)
  const hasInvoiceSummary = lines.some((l) => /\b(Subtotal|Grand Total)\s+—/i.test(l));
  if (hasInvoiceSummary) {
    const headerLine = lines[0] ?? "";
    const hdrMatch = headerLine.match(/^(.+?)\s+—\s+(.+)$/);
    const company = hdrMatch ? hdrMatch[1]!.trim() : headerLine;
    const metaParts = hdrMatch ? hdrMatch[2]!.split("|").map((s) => s.trim()) : [];

    const itemRows: { item: string; price: string }[] = [];
    const summaryRows: { label: string; amount: string }[] = [];
    const footerLines: string[] = [];

    for (const line of lines.slice(1)) {
      const trimmed = line.trim();
      if (/\b(Subtotal|Grand Total)\s+—/i.test(trimmed)) {
        for (const part of trimmed.split("|").map((s) => s.trim())) {
          const m = part.match(PAIR_ROW_RE);
          if (m) summaryRows.push({ label: m[1]!.trim(), amount: m[2]!.trim() });
        }
      } else if (PAIR_ROW_RE.test(trimmed)) {
        const m = trimmed.match(PAIR_ROW_RE)!;
        itemRows.push({ item: m[1]!.trim(), price: m[2]!.trim() });
      } else {
        footerLines.push(line);
      }
    }

    return (
      <div className="overflow-hidden border border-slate-400 bg-white shadow-xs">
        <div className="border-b-4 border-slate-300 p-5 text-[15px] text-slate-900">
          <p className="font-display text-lg font-extrabold text-slate-950">
            {highlightClues(company, revealedClues)}
          </p>
          {metaParts.length > 0 ? (
            <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-sm">
              {metaParts.map((part, idx) => {
                const kv = part.match(/^([^:]+:)\s*(.+)$/);
                if (!kv) return <span key={idx}>{highlightClues(part, revealedClues)}</span>;
                return (
                  <span key={idx}>
                    <strong className="font-bold">{kv[1]}</strong> {highlightClues(kv[2]!, revealedClues)}
                  </span>
                );
              })}
            </div>
          ) : null}

          <div className="mt-4 w-full max-w-md text-[15px]">
            <div className="grid grid-cols-[1fr_auto] gap-x-6 pb-1 font-bold text-slate-950">
              <span>Item</span>
              <span className="text-right">Price</span>
            </div>
            <div className="space-y-1">
              {itemRows.map((r, idx) => (
                <div key={idx} className="grid grid-cols-[1fr_auto] gap-x-6">
                  <span>{highlightClues(r.item, revealedClues)}</span>
                  <span className="text-right tabular-nums">{highlightClues(r.price, revealedClues)}</span>
                </div>
              ))}
            </div>

            {summaryRows.length > 0 ? (
              <div className="mt-1.5 space-y-1 border-t border-slate-300 pt-1.5">
                {summaryRows.map((s, idx) => {
                  const isGrand = /^grand total$/i.test(s.label);
                  const isDiscount = /^discount/i.test(s.label);
                  return (
                    <div
                      key={idx}
                      className={`grid grid-cols-[1fr_auto] gap-x-6 ${
                        isGrand ? "border-t border-slate-300 pt-1 font-semibold" : ""
                      } ${isDiscount ? "pt-2" : ""}`}
                    >
                      <span className={isDiscount || /^delivery/i.test(s.label) || isGrand ? "pl-10" : ""}>
                        {highlightClues(s.label, revealedClues)}
                      </span>
                      <span className="text-right tabular-nums">{highlightClues(s.amount, revealedClues)}</span>
                    </div>
                  );
                })}
              </div>
            ) : null}
          </div>
        </div>

        {footerLines.length > 0 ? (
          <div className="bg-slate-50 px-5 py-2.5 text-sm text-slate-900">
            {footerLines.map((f, idx) => (
              <p key={idx} className="border-b border-slate-300 pb-0.5 last:border-b-0 last:pb-0">
                {highlightClues(f, revealedClues)}
              </p>
            ))}
          </div>
        ) : null}
      </div>
    );
  }

  const isUnboxed =
    passageType === "single" && /\b(notice|product\s+review|review|article|letter|memo)\b/i.test(header);

  return (
    <div
      className={
        isUnboxed
          ? "space-y-3 bg-white p-5 text-[15px] leading-relaxed text-slate-900"
          : "space-y-3 border border-slate-400 bg-white p-5 text-[15px] leading-relaxed text-slate-900 shadow-xs"
      }
    >
      {renderDocumentBody(lines, revealedClues)}
    </div>
  );
}

function PassageGroupView({
  group,
  activeNoSet,
  answers,
  submitted,
  instantExplain,
  showVi,
  onPick,
}: {
  group: Et24PassageGroup;
  activeNoSet: Set<number>;
  answers: Record<number, "A" | "B" | "C" | "D">;
  submitted: boolean;
  instantExplain: boolean;
  showVi: boolean;
  onPick: (qNo: number, opt: "A" | "B" | "C" | "D") => void;
}) {
  const [localVi, setLocalVi] = useState(false);
  const displayVi = showVi || localVi;
  const qs = group.questions.filter((q) => activeNoSet.has(q.no));
  // Manh mối chỉ tô sáng trong đoạn văn khi câu tương ứng đã được chấm / xem đáp án
  const revealedClues = qs
    .filter((q) => submitted || (instantExplain && Boolean(answers[q.no])))
    .flatMap((q) => (q.clue ?? []).map((text) => ({ text, label: q.label ?? String(q.no) })));

  const badgeLabel =
    group.passageType === "part6"
      ? "Part 6"
      : group.passageType === "triple"
      ? "Đoạn ba (Triple)"
      : group.passageType === "double"
      ? "Đoạn kép (Double)"
      : "Đoạn đơn (Single)";

  return (
    <div className="rounded-3xl border-2 border-slate-200 bg-white p-4 shadow-sm sm:p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-full bg-indigo-100 px-2.5 py-0.5 text-xs font-bold text-indigo-700">
            {badgeLabel}
          </span>
          <span className="text-sm text-slate-700">{renderPassageHeader(group.header)}</span>
        </div>
        {group.viParagraphs.length > 0 ? (
          <button
            type="button"
            onClick={() => setLocalVi((v) => !v)}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-50"
          >
            <BookOpen className="h-3.5 w-3.5" />
            <span>{displayVi ? "Ẩn bản dịch" : "Xem bản dịch"}</span>
          </button>
        ) : null}
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        {/* Left: Passage */}
        <div className="space-y-4 self-start">
          {splitPassageSegments(group.enParagraphs).map((seg, sIdx) => (
            <PassageDocumentSegment
              key={sIdx}
              lines={seg}
              header={group.header}
              passageType={group.passageType}
              revealedClues={revealedClues}
            />
          ))}
          {displayVi && group.viParagraphs.length > 0 ? (
            <div className="et24-vi-box space-y-3 pt-1">
              <p className="et24-vi-label text-xs font-bold uppercase tracking-wide text-indigo-600">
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

        {/* Right: Questions */}
        <div className="space-y-4">
          {qs.map((q) => (
            <QuestionCard
              key={q.no}
              q={q}
              picked={answers[q.no]}
              reveal={submitted || (instantExplain && Boolean(answers[q.no]))}
              showVi={displayVi || submitted || (instantExplain && Boolean(answers[q.no]))}
              onPick={(opt) => onPick(q.no, opt)}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

interface ClueMark {
  text: string;
  label: string;
}

/** Hiển thị đoạn văn: giữ highlight manh mối, đồng thời format ô trống Part 6 `---(131)---` (hoặc `(131: ...)` trong bản dịch). */
function renderPassageText(text: string, clues: ClueMark[], isVi = false): ReactNode {
  if (isVi) {
    const parts = text.split(/(\(\d+:\s*[^)]+\))/g);
    if (parts.length === 1) return text;
    return parts.map((part, idx) =>
      /^\(\d+:\s*[^)]+\)$/.test(part) ? (
        <span key={idx} className="rounded bg-indigo-50 px-1 py-0.5 font-semibold text-indigo-800">
          {part}
        </span>
      ) : (
        <span key={idx}>{part}</span>
      ),
    );
  }

  const parts = text.split(/(---\(\d+\)---)/g);
  if (parts.length === 1) return highlightClues(text, clues);
  return parts.map((part, idx) => {
    const m = part.match(/^---\((\d+)\)---$/);
    if (!m) return <span key={idx}>{highlightClues(part, clues)}</span>;
    return (
      <span key={idx} className="mx-1 inline-flex flex-col items-center align-text-top leading-none">
        <span className="tracking-tight text-slate-900">-------</span>
        <span className="mt-0.5 text-[11px] font-bold text-slate-900">{m[1]}.</span>
      </span>
    );
  });
}

/** Tô vàng các đoạn manh mối (khớp nguyên văn, không phân biệt hoa thường) trong một đoạn văn. */
function highlightClues(text: string, clues: ClueMark[]): ReactNode {
  if (clues.length === 0) return text;
  const lower = text.toLowerCase();
  const ranges: { start: number; end: number; label: string }[] = [];
  for (const c of clues) {
    const needle = c.text.toLowerCase();
    if (!needle) continue;
    let from = 0;
    for (;;) {
      const i = lower.indexOf(needle, from);
      if (i < 0) break;
      ranges.push({ start: i, end: i + needle.length, label: c.label });
      from = i + needle.length;
    }
  }
  if (ranges.length === 0) return text;
  ranges.sort((a, b) => a.start - b.start);
  const out: ReactNode[] = [];
  let pos = 0;
  ranges.forEach((r, i) => {
    if (r.start < pos) return; // bỏ phần chồng lấn
    if (r.start > pos) out.push(text.slice(pos, r.start));
    out.push(
      <mark
        key={i}
        title={`Manh mối câu ${r.label}`}
        className="rounded bg-amber-200/80 px-0.5 text-slate-900"
      >
        {text.slice(r.start, r.end)}
        <sup className="ml-0.5 text-[9px] font-bold text-amber-800">{r.label}</sup>
      </mark>,
    );
    pos = r.end;
  });
  if (pos < text.length) out.push(text.slice(pos));
  return out;
}

function QuestionCard({
  q,
  picked,
  reveal,
  showVi,
  onPick,
}: {
  q: Et24Question;
  picked?: "A" | "B" | "C" | "D" | undefined;
  reveal: boolean;
  showVi: boolean;
  onPick: (opt: "A" | "B" | "C" | "D") => void;
}) {
  const isCorrect = picked === q.answer;
  const catMeta = ET24_CATEGORIES[q.category];

  return (
    <div
      className={`rounded-2xl border-2 p-4 transition ${
        reveal
          ? isCorrect
            ? "border-emerald-300 bg-emerald-50/30"
            : "border-rose-300 bg-rose-50/30"
          : "border-slate-200 bg-white"
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <p className="text-[15px] font-medium leading-relaxed text-slate-900">
          <span className="mr-1.5 inline-block rounded-md bg-slate-900 px-1.5 py-0.5 text-xs font-extrabold text-white">
            {q.label ?? q.no}
          </span>
          {reveal && q.part === 5 && q.clue ? highlightClues(q.stem, q.clue.map((text) => ({ text, label: "" }))) : q.stem}
        </p>
        <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600">
          {catMeta.name}
        </span>
      </div>

      {showVi && q.stemVi ? (
        <p className="et24-vi-text mt-2 rounded-lg border border-slate-200 bg-slate-50/80 px-3 py-1.5 text-[13px] leading-relaxed text-slate-700">
          <span className="et24-vi-label mr-1.5 font-bold text-indigo-700">Dịch:</span>
          {q.stemVi}
        </p>
      ) : null}

      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        {q.options.map((opt) => {
          const selected = picked === opt.k;
          const isAns = opt.k === q.answer;
          let cls = "border-slate-300 bg-white text-slate-900 hover:bg-slate-50";
          if (reveal) {
            if (isAns) cls = "border-emerald-500 bg-emerald-100/80 text-emerald-950 font-semibold";
            else if (selected && !isAns) cls = "border-rose-400 bg-rose-100/80 text-rose-900";
          } else if (selected) {
            cls = "border-indigo-500 bg-indigo-50 text-indigo-950 font-semibold";
          }

          return (
            <button
              key={opt.k}
              type="button"
              disabled={reveal}
              onClick={() => onPick(opt.k)}
              className={`flex items-start gap-2 rounded-xl border px-3 py-2.5 text-left text-sm transition ${cls}`}
            >
              <span className="font-extrabold">({opt.k})</span>
              <span className="flex-1">
                <span>{opt.text}</span>
                {showVi && opt.textVi ? (
                  <span className="et24-vi-text mt-0.5 block text-xs font-normal text-slate-600">
                    {opt.textVi}
                  </span>
                ) : null}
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
        })}
      </div>

      {reveal ? (
        <div className="mt-3 rounded-xl border border-slate-200 bg-white/90 p-3 text-xs text-slate-700">
          <p className="font-bold text-slate-900">
            Đáp án đúng: <span className="text-emerald-700">({q.answer})</span>
          </p>
          {q.clue && q.clue.length > 0 ? (
            <div className="mt-2 rounded-lg border border-amber-200 bg-amber-50/70 p-2">
              <p className="font-bold text-amber-900">🔎 Manh mối {q.part === 5 ? "trong câu" : "trong bài"}</p>
              {q.clue.map((c) => (
                <p key={c} className="mt-0.5 italic text-slate-800">“{c}”</p>
              ))}
              {q.clueVi ? <p className="mt-0.5 text-slate-600">→ {q.clueVi}</p> : null}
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
          {q.vocab && q.vocab.length > 0 ? (
            <div className="mt-2">
              <p className="font-bold text-teal-800">📚 Từ vựng & collocation</p>
              <table className="mt-1 w-full border-collapse text-[11px]">
                <tbody>
                  {q.vocab.map((v) => (
                    <tr key={v.term} className="border-t border-slate-100 align-top">
                      <td className="py-1 pr-2 font-bold text-slate-900">{v.term}</td>
                      <td className="py-1 pr-2 text-slate-700">{v.meaning}</td>
                      <td className="py-1 italic text-slate-500">{v.colloc ?? ""}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
