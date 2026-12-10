import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { MistakesModal } from "@/components/mistakes-modal";
import { ScoreRange, TONES, TOPIC_TONE } from "@/components/score-level";
import { HighlightText } from "@/components/vocab-studio";
import { optionKey, typingTarget } from "@/lib/keys";
import {
  getTopicProgress,
  recordAnswer,
  recordLessonRound,
  useProgress,
} from "@/lib/progress";
import { passageItems, type Answer, type Lesson, type ParsedTopic, type Question } from "@/lib/topic-parser";

interface PracticeWorkspaceProps {
  slug: string;
  topicName: string;
  topic: ParsedTopic;
  initialFixMode?: boolean;
  initialLesson?: number | undefined;
  highlightTerm?: string | undefined;
  onOpenVocabForLesson?: ((lessonIdx: number) => void) | undefined;
}

export function PracticeWorkspace({
  slug,
  topicName,
  topic,
  initialFixMode = false,
  initialLesson,
  highlightTerm,
  onOpenVocabForLesson,
}: PracticeWorkspaceProps) {
  const store = useProgress();
  const topicProg = useMemo(() => getTopicProgress(store, slug), [store, slug]);

  const [lessonIdx, setLessonIdx] = useState(() =>
    initialLesson !== undefined && initialLesson >= 0 && initialLesson < topic.lessons.length
      ? initialLesson
      : 0
  );
  const [fixMode, setFixMode] = useState(initialFixMode);
  const [showMistakesModal, setShowMistakesModal] = useState(false);

  useEffect(() => {
    if (initialLesson !== undefined && initialLesson >= 0 && initialLesson < topic.lessons.length) {
      setLessonIdx(initialLesson);
      setFixMode(false);
    }
  }, [initialLesson, topic.lessons.length]);

  // Snapshot danh sách câu sai khi bắt đầu phiên ôn lỗi để danh sách không nhảy lung tung khi vừa làm đúng
  const [fixQueue, setFixQueue] = useState<{ lessonIdx: number; questionNo: string }[]>([]);
  const [fixIdx, setFixIdx] = useState(0);

  const startFixMode = useCallback(() => {
    const items = getTopicProgress(store, slug).wrongItems.map((w) => ({
      lessonIdx: w.lessonIdx,
      questionNo: w.questionNo,
    }));
    if (items.length === 0) return;
    setFixQueue(items);
    setFixIdx(0);
    setFixMode(true);
    setShowMistakesModal(false);
  }, [store, slug]);

  useEffect(() => {
    if (initialFixMode && topicProg.wrongItems.length > 0 && fixQueue.length === 0) {
      setFixQueue(
        topicProg.wrongItems.map((w) => ({
          lessonIdx: w.lessonIdx,
          questionNo: w.questionNo,
        }))
      );
      setFixIdx(0);
      setFixMode(true);
    }
  }, [initialFixMode, topicProg.wrongItems, fixQueue.length]);

  const currentLesson = topic.lessons[lessonIdx];
  const tone = TOPIC_TONE[topicProg.level];

  const fixItem = fixQueue[Math.min(fixIdx, fixQueue.length - 1)];
  if (fixMode && fixItem) {
    const fixLesson = topic.lessons[fixItem.lessonIdx];
    const fixQuestion = fixLesson?.questions.find((q) => q.no === fixItem.questionNo);
    const fixAnswer = fixLesson?.answers.find((a) => a.no === fixItem.questionNo);

    return (
      <div className="space-y-4">
        <div className="sticky top-0 z-20 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-300 bg-rose-50/95 px-4 py-2.5 backdrop-blur dark:border-rose-900 dark:bg-rose-950/80">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setFixMode(false)}
              className="rounded-md border border-border bg-background px-2.5 py-1 text-xs font-semibold hover:bg-secondary"
            >
              ← Quay lại bài học
            </button>
            <span className="font-display text-sm font-extrabold text-rose-800 dark:text-rose-200 sm:text-base">
              🎯 Ôn câu sai · Câu {fixIdx + 1}/{fixQueue.length}
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={fixIdx === 0}
              onClick={() => setFixIdx((v) => Math.max(0, v - 1))}
              className="rounded-md border border-border bg-background px-2.5 py-1 text-xs font-semibold disabled:opacity-40"
            >
              ‹ Trước
            </button>
            <button
              type="button"
              disabled={fixIdx >= fixQueue.length - 1}
              onClick={() => setFixIdx((v) => Math.min(fixQueue.length - 1, v + 1))}
              className="rounded-md border border-border bg-background px-2.5 py-1 text-xs font-semibold disabled:opacity-40"
            >
              Sau ›
            </button>
          </div>
        </div>

        {fixLesson && fixQuestion ? (
          <SplitQuestionSession
            slug={slug}
            lesson={fixLesson}
            questions={[fixQuestion]}
            answers={fixAnswer ? [fixAnswer] : fixLesson.answers}
            activeQIdx={0}
            onSelectQIdx={() => {}}
            onAnswered={(qNo, opt, ok) => recordAnswer(slug, fixItem.lessonIdx, qNo, opt, ok)}
            onNextLesson={() => {
              if (fixIdx < fixQueue.length - 1) setFixIdx(fixIdx + 1);
              else setFixMode(false);
            }}
            nextLabel={fixIdx < fixQueue.length - 1 ? "Câu sai tiếp theo →" : "Hoàn tất ôn lỗi ✓"}
          />
        ) : null}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Thanh điều khiển dính trên cùng kiểu toanlop5 */}
      <div className="sticky top-0 z-20 rounded-xl border border-border bg-card/95 p-3 shadow-sm backdrop-blur">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${TONES[tone.tone].card} ${TONES[tone.tone].text}`}
            >
              {tone.label}
              {topicProg.accuracy !== null ? ` · ${Math.round(topicProg.accuracy * 100)}%` : ""}
            </span>
            <span className="text-xs text-muted-foreground">
              Đã làm {topicProg.answered} câu ({topicProg.correct} đúng)
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {topicProg.everWrongItems.length > 0 ? (
              <button
                type="button"
                onClick={() => setShowMistakesModal(true)}
                className="rounded-md border border-border bg-background px-2.5 py-1 text-xs font-semibold hover:bg-secondary"
              >
                👀 Xem lỗi ({topicProg.everWrongItems.length})
              </button>
            ) : null}
            {topicProg.wrongItems.length > 0 ? (
              <button
                type="button"
                onClick={startFixMode}
                className="rounded-md bg-rose-600 px-3 py-1 text-xs font-semibold text-white shadow-sm transition hover:bg-rose-500"
              >
                🎯 Ôn {topicProg.wrongItems.length} câu sai
              </button>
            ) : null}
          </div>
        </div>

        {/* Thanh chọn bài học */}
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {topic.lessons.map((l, k) => {
            const round = store.rounds[`${slug}:${k}`];
            const hasWrong = topicProg.wrongItems.some((w) => w.lessonIdx === k);
            const isActive = k === lessonIdx;
            return (
              <button
                key={k}
                type="button"
                onClick={() => setLessonIdx(k)}
                className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-medium transition sm:text-sm ${
                  isActive
                    ? "border-primary bg-primary text-primary-foreground shadow-sm"
                    : hasWrong
                    ? "border-rose-300 bg-rose-50/70 text-rose-800 hover:bg-rose-100 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-200"
                    : round
                    ? "border-emerald-300 bg-emerald-50/70 text-emerald-800 hover:bg-emerald-100 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-200"
                    : "border-border bg-background hover:bg-secondary"
                }`}
              >
                <span>
                  {String(l.n).padStart(2, "0")} · {l.label}
                </span>
                {hasWrong ? (
                  <span title="Còn câu sai">●</span>
                ) : round ? (
                  <span title={`Điểm gần nhất: ${round.last}/10`}>✓</span>
                ) : null}
              </button>
            );
          })}
        </div>
      </div>

      {currentLesson ? (
        <LessonPracticeView
          key={lessonIdx}
          slug={slug}
          lessonIdx={lessonIdx}
          lesson={currentLesson}
          roundSummary={store.rounds[`${slug}:${lessonIdx}`]}
          hasNextLesson={lessonIdx < topic.lessons.length - 1}
          highlightTerm={highlightTerm}
          onOpenVocab={onOpenVocabForLesson ? () => onOpenVocabForLesson(lessonIdx) : undefined}
          onNextLesson={() => {
            setLessonIdx((v) => Math.min(topic.lessons.length - 1, v + 1));
            window.scrollTo({ top: 0, behavior: "smooth" });
          }}
        />
      ) : null}

      {showMistakesModal ? (
        <MistakesModal
          topicName={topicName}
          lessons={topic.lessons}
          records={topicProg.everWrongItems}
          onFix={startFixMode}
          onClose={() => setShowMistakesModal(false)}
        />
      ) : null}
    </div>
  );
}

function LessonPracticeView({
  slug,
  lessonIdx,
  lesson,
  roundSummary,
  hasNextLesson,
  highlightTerm,
  onOpenVocab,
  onNextLesson,
}: {
  slug: string;
  lessonIdx: number;
  lesson: Lesson;
  roundSummary?: { best: number; worst: number; last: number; count: number } | undefined;
  hasNextLesson: boolean;
  highlightTerm?: string | undefined;
  onOpenVocab?: (() => void) | undefined;
  onNextLesson: () => void;
}) {
  const [activeQIdx, setActiveQIdx] = useState(0);

  return (
    <article className="space-y-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-border pb-3">
        <div>
          <h2 className="font-display text-xl font-extrabold sm:text-2xl">{lesson.vi}</h2>
          <p className="text-sm text-muted-foreground">{lesson.src}</p>
        </div>
        <ScoreRange summary={roundSummary} />
      </div>

      {lesson.questions.length > 0 ? (
        <SplitQuestionSession
          slug={slug}
          lesson={lesson}
          questions={lesson.questions}
          answers={lesson.answers}
          activeQIdx={activeQIdx}
          onSelectQIdx={setActiveQIdx}
          onAnswered={(qNo, opt, ok) => recordAnswer(slug, lessonIdx, qNo, opt, ok)}
          onCompleteRound={(correct, total) => recordLessonRound(slug, lessonIdx, correct, total)}
          highlightTerm={highlightTerm}
          onOpenVocab={onOpenVocab}
          onNextLesson={hasNextLesson ? onNextLesson : undefined}
          nextLabel="Sang bài tiếp theo →"
        />
      ) : null}

      {/* Các phần phân tích chuyên sâu bên dưới */}
      <div className="space-y-3 pt-2">
        <h3 className="font-display text-lg font-extrabold text-foreground">
          Phân tích chuyên sâu & Ghi nhớ
        </h3>
        {lesson.parts.map((pt, k) => (
          <details
            key={k}
            className="rounded-xl border border-border bg-card p-4"
            open={k === 1}
          >
            <summary className="cursor-pointer font-display text-base font-extrabold sm:text-lg">
              {pt.n ? `Phần ${pt.n}: ` : ""}
              {pt.title}
            </summary>
            <div className="mt-3">
              <Lines items={pt.items} />
            </div>
            {pt.subs.map((s) => (
              <div key={s.id} className="mt-4 border-t border-border/60 pt-3">
                <h4 className="font-semibold text-primary">
                  {s.id}. {s.title}
                </h4>
                <div className="mt-2">
                  <Lines items={s.items} />
                </div>
              </div>
            ))}
          </details>
        ))}
      </div>
    </article>
  );
}

/** Giao diện 2 cột (Bài đọc trái · Câu hỏi phải) kèm phím tắt 1-4 / A-D / ← → / Enter. */
function SplitQuestionSession({
  lesson,
  questions,
  answers,
  activeQIdx,
  onSelectQIdx,
  onAnswered,
  onCompleteRound,
  highlightTerm,
  onOpenVocab,
  onNextLesson,
  nextLabel = "Bài tiếp theo →",
}: {
  slug: string;
  lesson: Lesson;
  questions: Question[];
  answers: Answer[];
  activeQIdx: number;
  onSelectQIdx: (idx: number) => void;
  onAnswered: (qNo: string, opt: string, ok: boolean) => void;
  onCompleteRound?: ((correct: number, total: number) => void) | undefined;
  highlightTerm?: string | undefined;
  onOpenVocab?: (() => void) | undefined;
  onNextLesson?: (() => void) | undefined;
  nextLabel?: string;
}) {
  const [picked, setPicked] = useState<Record<string, string>>({});
  const [viewAll, setViewAll] = useState(false);
  const [showTranslation, setShowTranslation] = useState(false);
  const [roundSaved, setRoundSaved] = useState(false);
  const feedbackRef = useRef<HTMLDivElement>(null);
  const passageRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!highlightTerm || !passageRef.current) return;
    const mark = passageRef.current.querySelector("mark");
    if (mark) {
      mark.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }, [highlightTerm, lesson.n]);

  const part1 = lesson.parts[0];
  const passageRaw = useMemo(() => {
    if (!part1) return [];
    const sub11 = part1.subs.find((s) => s.id === "1.1");
    const items = sub11 ? sub11.items : part1.items;
    return passageItems(items);
  }, [part1]);

  const translationRaw = useMemo(() => {
    if (!part1) return [];
    const sub13 = part1.subs.find((s) => s.id === "1.3");
    return sub13 ? sub13.items : [];
  }, [part1]);

  const activeQ = questions[activeQIdx] ?? questions[0];

  const handlePick = useCallback(
    (q: Question, optKey: string) => {
      if (picked[q.no]) return;
      const ans = answers.find((a) => a.no === q.no);
      const isRight = ans ? optKey === ans.k : false;
      const next = { ...picked, [q.no]: optKey };
      setPicked(next);
      onAnswered(q.no, optKey, isRight);

      // Nếu đã làm xong toàn bộ câu hỏi trong bài → lưu điểm lượt làm
      if (!roundSaved && Object.keys(next).length === questions.length && onCompleteRound) {
        const correctCount = questions.filter((item) => {
          const a = answers.find((x) => x.no === item.no);
          return a && next[item.no] === a.k;
        }).length;
        onCompleteRound(correctCount, questions.length);
        setRoundSaved(true);
      }

      // Tự cuộn tới phần giải thích (kiểu toanlop5)
      requestAnimationFrame(() => {
        feedbackRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
      });
    },
    [picked, answers, onAnswered, roundSaved, questions, onCompleteRound]
  );

  // Phím tắt 1-4 / A-D, ← →, Enter
  useEffect(() => {
    if (viewAll || !activeQ) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (typingTarget(e.target) || e.ctrlKey || e.metaKey || e.altKey) return;
      const idx = optionKey(e.key, activeQ.options.length);
      const opt = idx >= 0 ? activeQ.options[idx] : undefined;
      if (opt && !picked[activeQ.no]) {
        e.preventDefault();
        handlePick(activeQ, opt.k);
        return;
      }
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        onSelectQIdx(Math.max(0, activeQIdx - 1));
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        onSelectQIdx(Math.min(questions.length - 1, activeQIdx + 1));
      } else if (e.key === "Enter" && picked[activeQ.no]) {
        e.preventDefault();
        if (activeQIdx < questions.length - 1) {
          onSelectQIdx(activeQIdx + 1);
        } else if (onNextLesson) {
          onNextLesson();
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [viewAll, activeQ, activeQIdx, picked, questions.length, handlePick, onSelectQIdx, onNextLesson]);

  const answeredCount = Object.keys(picked).length;
  const correctCount = questions.filter((q) => {
    const a = answers.find((x) => x.no === q.no);
    return a && picked[q.no] === a.k;
  }).length;
  const allDone = answeredCount === questions.length && questions.length > 0;

  const visibleQuestions = viewAll ? questions : activeQ ? [activeQ] : [];

  return (
    <div className="grid gap-5 lg:grid-cols-12 lg:items-start">
      {/* Cột trái: Bài đọc ETS gốc (cuộn độc lập trên màn hình lớn) */}
      <div className="rounded-xl border border-border bg-card lg:sticky lg:top-28 lg:col-span-7">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-muted/40 px-4 py-2.5">
          <span className="font-display text-sm font-extrabold text-primary">
            📜 Bài đọc gốc ETS ({lesson.qr || `Bài ${lesson.n}`})
          </span>
          {translationRaw.length > 0 ? (
            <button
              type="button"
              onClick={() => setShowTranslation((v) => !v)}
              className={`rounded-md border px-2.5 py-1 text-xs font-semibold transition ${
                showTranslation
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-background hover:bg-secondary"
              }`}
            >
              {showTranslation ? "Ẩn bản dịch" : "🌐 Xem dịch song ngữ"}
            </button>
          ) : null}
        </div>
        <div ref={passageRef} className="max-h-[55vh] overflow-y-auto p-4 lg:max-h-[calc(100vh-14rem)]">
          <Lines items={passageRaw} highlightTerm={highlightTerm} />
          {showTranslation && translationRaw.length > 0 ? (
            <div className="mt-5 border-t border-dashed border-border pt-4">
              <p className="mb-2 text-xs font-bold uppercase tracking-wider text-primary">
                Bản dịch song ngữ (1.3)
              </p>
              <Lines items={translationRaw} />
            </div>
          ) : null}
        </div>
      </div>

      {/* Cột phải: Câu hỏi & giải thích */}
      <div className="space-y-4 lg:col-span-5">
        <div className="rounded-xl border border-border bg-card p-4 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
            <div>
              <h3 className="font-display text-base font-extrabold">
                Luyện đề ({answeredCount}/{questions.length})
              </h3>
              <p className="text-[11px] text-muted-foreground">
                Phím tắt: 1–4 hoặc A–D chọn · ← → chuyển câu · Enter câu tiếp
              </p>
            </div>
            {questions.length > 1 ? (
              <button
                type="button"
                onClick={() => setViewAll((v) => !v)}
                className="rounded-md border border-border bg-secondary/60 px-2.5 py-1 text-xs font-medium hover:bg-secondary"
              >
                {viewAll ? "Chế độ từng câu" : "Hiện tất cả"}
              </button>
            ) : null}
          </div>

          {/* Dải số câu hỏi */}
          {!viewAll && questions.length > 1 ? (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-1.5">
                {questions.map((q, idx) => {
                  const p = picked[q.no];
                  const ans = answers.find((a) => a.no === q.no);
                  const isOk = p && ans && p === ans.k;
                  const isBad = p && ans && p !== ans.k;
                  const isCur = idx === activeQIdx;
                  return (
                    <button
                      key={q.no}
                      type="button"
                      onClick={() => onSelectQIdx(idx)}
                      className={`rounded-md border px-2.5 py-1 text-xs font-bold transition ${
                        isCur
                          ? "border-primary bg-primary text-primary-foreground ring-2 ring-primary/25"
                          : isOk
                          ? "border-emerald-500 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300"
                          : isBad
                          ? "border-rose-400 bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300"
                          : "border-border bg-background hover:bg-secondary"
                      }`}
                    >
                      {q.no}
                    </button>
                  );
                })}
              </div>
              <div className="flex gap-1">
                <button
                  type="button"
                  disabled={activeQIdx === 0}
                  onClick={() => onSelectQIdx(Math.max(0, activeQIdx - 1))}
                  className="rounded border border-border px-2 py-1 text-xs font-semibold disabled:opacity-40"
                >
                  ‹
                </button>
                <button
                  type="button"
                  disabled={activeQIdx >= questions.length - 1}
                  onClick={() => onSelectQIdx(Math.min(questions.length - 1, activeQIdx + 1))}
                  className="rounded border border-border px-2 py-1 text-xs font-semibold disabled:opacity-40"
                >
                  ›
                </button>
              </div>
            </div>
          ) : null}

          {visibleQuestions.map((q) => {
            const ans = answers.find((a) => a.no === q.no);
            const p = picked[q.no];
            const isRight = p && ans && p === ans.k;
            return (
              <div key={q.no} className="mt-4">
                <p className="font-semibold leading-snug text-foreground">
                  {q.no}. {q.stem}
                </p>
                <div className="mt-2.5 grid gap-2">
                  {q.options.map((o) => {
                    const state = p
                      ? o.k === ans?.k
                        ? "border-emerald-500 bg-emerald-50 text-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-200"
                        : o.k === p
                        ? "border-rose-400 bg-rose-50 text-rose-900 dark:bg-rose-950/30 dark:text-rose-200"
                        : "border-border opacity-70"
                      : "border-border hover:border-primary/60 hover:bg-secondary/60";
                    return (
                      <button
                        key={o.k}
                        type="button"
                        disabled={!!p}
                        onClick={() => handlePick(q, o.k)}
                        className={`rounded-lg border px-3 py-2 text-left text-sm transition ${state}`}
                      >
                        <span className="font-bold">({o.k})</span> {o.t}
                      </button>
                    );
                  })}
                </div>

                {p && ans ? (
                  <div
                    ref={feedbackRef}
                    className={`mt-3 space-y-1.5 rounded-lg border p-3 text-sm ${
                      isRight
                        ? "border-emerald-300 bg-emerald-50/70 dark:border-emerald-900 dark:bg-emerald-950/25"
                        : "border-rose-300 bg-rose-50/70 dark:border-rose-900 dark:bg-rose-950/25"
                    }`}
                  >
                    <p className="font-bold">
                      {isRight ? "🎉 Chính xác!" : `❌ Chưa đúng — Đáp án đúng: (${ans.k})`}
                    </p>
                    {ans.trace ? (
                      <p>
                        <b>Dấu vết:</b> {ans.trace}
                      </p>
                    ) : null}
                    {ans.para.length ? (
                      <p>
                        <b>Paraphrase:</b> {ans.para.join(" • ")}
                      </p>
                    ) : null}
                    {ans.expl ? (
                      <p>
                        <b>Giải thích:</b> {ans.expl}
                      </p>
                    ) : null}
                    {ans.wrong.length ? (
                      <div className="space-y-1 border-t border-border/60 pt-1.5 text-xs">
                        {ans.wrong.map((w) => (
                          <p key={w.k}>
                            <b>({w.k})</b> {w.why}{" "}
                            {w.trap ? <span className="italic text-muted-foreground">— {w.trap}</span> : null}
                          </p>
                        ))}
                      </div>
                    ) : null}
                  </div>
                ) : null}
              </div>
            );
          })}

          {/* Tổng kết khi làm xong cả bài */}
          {allDone ? (
            <div className="mt-5 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-primary/30 bg-primary/5 p-3">
              <div className="text-sm font-bold">
                Hoàn thành: {correctCount}/{questions.length} câu đúng (
                {Math.round((correctCount / questions.length) * 100)}%)
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setPicked({});
                    setRoundSaved(false);
                    onSelectQIdx(0);
                  }}
                  className="rounded-md border border-border bg-background px-3 py-1.5 text-xs font-semibold hover:bg-secondary"
                >
                  Làm lại
                </button>
                {onOpenVocab ? (
                  <button
                    type="button"
                    onClick={onOpenVocab}
                    className="rounded-md border border-primary/40 bg-primary/10 px-3 py-1.5 text-xs font-semibold text-primary hover:bg-primary hover:text-primary-foreground"
                  >
                    📚 Học từ mới Bài {lesson.n}
                  </button>
                ) : null}
                {onNextLesson ? (
                  <button
                    type="button"
                    onClick={onNextLesson}
                    className="rounded-md bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground hover:bg-primary/90"
                  >
                    {nextLabel}
                  </button>
                ) : null}
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function Lines({ items, highlightTerm }: { items: unknown[]; highlightTerm?: string | undefined }) {
  return (
    <div className="space-y-2">
      {items.map((x, k) =>
        typeof x === "string" ? (
          <p key={k} className="text-sm leading-relaxed">
            {highlightTerm ? <HighlightText text={x} query={highlightTerm} /> : x}
          </p>
        ) : (
          <div key={k} className="overflow-x-auto">
            <table className="w-full border-collapse text-sm">
              <tbody>
                {(x as { rows: string[][][] }).rows.map((r, a) => (
                  <tr key={a}>
                    {r.map((c, b) => (
                      <td key={b} className="border border-border p-2 align-top">
                        {c.map((s, z) => (
                          <div key={z}>{s}</div>
                        ))}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      )}
    </div>
  );
}
