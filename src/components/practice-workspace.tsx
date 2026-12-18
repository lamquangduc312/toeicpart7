import { Maximize2, Minimize2 } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { DictionaryModal, AddVocabModal } from "@/components/dictionary-drawer";
import { MistakesModal } from "@/components/mistakes-modal";
import { ScoreRange, TONES, TOPIC_TONE } from "@/components/score-level";
import { HighlightText } from "@/components/vocab-studio";
import { speakEnglish } from "@/lib/dictionary";
import { optionKey, typingTarget } from "@/lib/keys";
import { ReadSizeControl } from "@/lib/read-size";
import {
  getTopicProgress,
  recordAnswer,
  recordLessonRound,
  useProgress,
} from "@/lib/progress";
import { PassageDocumentSegment, splitPassageSegments, type ClueMark } from "@/components/et24-passage-frame";
import { compactLessonSource, PASSAGE_KIND_DOT, PASSAGE_KIND_LABEL, passageKindFromText, PassageTypeChip } from "@/components/passage-type";
import { passageItems, type Answer, type Lesson, type Part, type ParsedTopic, type Question } from "@/lib/topic-parser";

type TopicContentWidth = "narrow" | "medium" | "wide" | "full";
const TOPIC_WIDTH_OPTIONS: { id: TopicContentWidth; label: string }[] = [
  { id: "narrow", label: "Hẹp" },
  { id: "medium", label: "Vừa" },
  { id: "wide", label: "Rộng" },
  { id: "full", label: "Full" },
];

interface PracticeWorkspaceProps {
  slug: string;
  topicName: string;
  topic: ParsedTopic;
  initialFixMode?: boolean;
  initialLesson?: number | undefined;
  highlightTerm?: string | undefined;
  contentWidth?: TopicContentWidth | undefined;
  onChangeContentWidth?: ((w: TopicContentWidth) => void) | undefined;
  isFullscreen?: boolean | undefined;
  onToggleFullscreen?: (() => void) | undefined;
  onOpenVocabForLesson?: ((lessonIdx: number) => void) | undefined;
}

/**
 * Đo chiều cao thanh điều khiển dính (thanh làm bài / thanh ôn câu sai) → biến CSS --practice-bar-h,
 * để khung bài đọc dính ngay bên dưới thanh thay vì bị thanh che.
 */
function usePracticeBarRef() {
  const roRef = useRef<ResizeObserver | null>(null);
  useEffect(
    () => () => {
      roRef.current?.disconnect();
      document.documentElement.style.removeProperty("--practice-bar-h");
    },
    []
  );
  return useCallback((el: HTMLDivElement | null) => {
    roRef.current?.disconnect();
    if (!el) return;
    const set = () =>
      document.documentElement.style.setProperty("--practice-bar-h", `${el.offsetHeight}px`);
    set();
    roRef.current = new ResizeObserver(set);
    roRef.current.observe(el);
  }, []);
}

export function PracticeWorkspace({
  slug,
  topicName,
  topic,
  initialFixMode = false,
  initialLesson,
  highlightTerm,
  contentWidth = "medium",
  onChangeContentWidth,
  isFullscreen = false,
  onToggleFullscreen,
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
  const barRef = usePracticeBarRef();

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
        <div ref={barRef} className="sticky top-[var(--header-h,0px)] z-20 flex flex-wrap items-center justify-between gap-2 rounded-2xl border-2 border-rose-200 bg-rose-50/95 px-4 py-2.5 backdrop-blur dark:border-rose-900 dark:bg-rose-950/80">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setFixMode(false)}
              className="btn btn-sm btn-white"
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
              className="btn btn-sm btn-white disabled:opacity-40"
            >
              ‹ Trước
            </button>
            <button
              type="button"
              disabled={fixIdx >= fixQueue.length - 1}
              onClick={() => setFixIdx((v) => Math.min(fixQueue.length - 1, v + 1))}
              className="btn btn-sm btn-white disabled:opacity-40"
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
    <div className="space-y-4 sm:space-y-6">
      {/* Thanh điều khiển dính trên cùng kiểu toanlop5 */}
      <div ref={barRef} className="sticky top-[var(--header-h,0px)] z-20 rounded-2xl border-2 border-white bg-white/95 p-2 shadow-[0_12px_30px_-18px_rgba(234,88,12,0.45)] backdrop-blur">
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <span
              className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-semibold ${TONES[tone.tone].card} ${TONES[tone.tone].text}`}
            >
              {tone.label}
              {topicProg.accuracy !== null ? ` · ${Math.round(topicProg.accuracy * 100)}%` : ""}
            </span>
            <span className="hidden truncate text-xs text-muted-foreground sm:inline">
              Đã làm {topicProg.answered} câu ({topicProg.correct} đúng)
            </span>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-1.5 sm:gap-2">
            {onChangeContentWidth ? (
              <div
                className="hidden items-center rounded-xl border border-slate-200 bg-slate-50/80 p-0.5 sm:inline-flex"
                title="Độ rộng khung bài học (căn giữa màn hình)"
              >
                {TOPIC_WIDTH_OPTIONS.map((o) => (
                  <button
                    key={o.id}
                    type="button"
                    onClick={() => onChangeContentWidth(o.id)}
                    aria-pressed={contentWidth === o.id}
                    className={`rounded-lg px-2 py-1 text-[11px] font-bold transition ${
                      contentWidth === o.id
                        ? "bg-white text-sky-700 shadow-2xs"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    {o.label}
                  </button>
                ))}
              </div>
            ) : null}
            {onToggleFullscreen ? (
              <button
                type="button"
                onClick={onToggleFullscreen}
                title={isFullscreen ? "Thoát toàn màn hình (Esc)" : "Mở toàn màn hình tập trung"}
                className={`btn btn-sm ${isFullscreen ? "btn-indigo" : "btn-white"}`}
              >
                {isFullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
                <span className="hidden xl:inline">{isFullscreen ? "Thu nhỏ" : "Toàn màn hình"}</span>
              </button>
            ) : null}
            {topicProg.everWrongItems.length > 0 ? (
              <button
                type="button"
                onClick={() => setShowMistakesModal(true)}
                className="btn btn-sm btn-white"
              >
                👀<span className="hidden sm:inline"> Xem</span> lỗi ({topicProg.everWrongItems.length})
              </button>
            ) : null}
            {topicProg.wrongItems.length > 0 ? (
              <button
                type="button"
                onClick={startFixMode}
                className="btn btn-sm btn-rose"
              >
                🎯 Ôn {topicProg.wrongItems.length}<span className="hidden sm:inline"> câu</span> sai
              </button>
            ) : null}
          </div>
        </div>

        {/* Thanh chọn bài học – 1 dải vuốt ngang ở MỌI màn hình (kéo chuột / lăn chuột trên máy tính) */}
        <div data-hscroll className="-mx-2 mt-2 flex gap-1.5 overflow-x-auto px-2 pb-0.5 sm:mt-2.5">
          {topic.lessons.map((l, k) => {
            const round = store.rounds[`${slug}:${k}`];
            const hasWrong = topicProg.wrongItems.some((w) => w.lessonIdx === k);
            const isActive = k === lessonIdx;
            return (
              <button
                key={k}
                type="button"
                onClick={() => setLessonIdx(k)}
                aria-current={isActive ? "true" : undefined}
                className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border-2 border-b-[3px] px-2.5 py-1 text-xs font-medium transition active:translate-y-[2px] active:border-b-2 sm:border-b-4 sm:py-1.5 sm:text-sm ${
                  isActive
                    ? "border-sky-900 bg-sky-700 text-white"
                    : hasWrong
                    ? "border-rose-300 bg-rose-50/70 text-rose-800 hover:bg-rose-100 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-200"
                    : round
                    ? "border-emerald-300 bg-emerald-50/70 text-emerald-800 hover:bg-emerald-100 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-200"
                    : "border-orange-100 bg-white hover:bg-orange-50 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-200 dark:hover:bg-slate-700"
                }`}
              >
                {(() => {
                  const kind = passageKindFromText(l.src);
                  return kind ? (
                    <span aria-hidden="true" title={PASSAGE_KIND_LABEL[kind]} className={`h-2 w-2 shrink-0 rounded-full ${PASSAGE_KIND_DOT[kind]}`} />
                  ) : null;
                })()}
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
          stacked={contentWidth === "narrow"}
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
  stacked = false,
  onOpenVocab,
  onNextLesson,
}: {
  slug: string;
  lessonIdx: number;
  lesson: Lesson;
  roundSummary?: { best: number; worst: number; last: number; count: number } | undefined;
  hasNextLesson: boolean;
  highlightTerm?: string | undefined;
  stacked?: boolean;
  onOpenVocab?: (() => void) | undefined;
  onNextLesson: () => void;
}) {
  const [activeQIdx, setActiveQIdx] = useState(0);
  // Manh mối đang tô vàng (bấm "Dấu vết" ở Phần 3 → tô trong bài đọc phía trên và Phần 1)
  const [clueMarks, setClueMarks] = useState<ClueMark[]>([]);
  useEffect(() => {
    setClueMarks([]);
  }, [lessonIdx, slug]);
  const showClue = useCallback((no: string, texts: string[]) => {
    setClueMarks(texts.map((text) => ({ text, label: no })));
    window.requestAnimationFrame(() => {
      const el = document.querySelector("mark");
      if (el) el.scrollIntoView({ behavior: "smooth", block: "center" });
    });
  }, []);

  return (
    <article className="space-y-4 sm:space-y-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-border pb-2.5 sm:pb-3">
        <div className="min-w-0">
          {/* Tên bài trong dữ liệu viết HOA: điện thoại dùng cỡ 16px, dòng sát để không chiếm 4 dòng */}
          <h2 className="font-display text-base font-extrabold leading-snug sm:text-2xl">{lesson.vi}</h2>
          {/* Dòng nguồn gọn: [Double] ETS · Test 1 · Q181–185 (thay "ETS TOEIC Part 7 - Double Passage (Test 1, Questions 181 - 185)") */}
          <p className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground sm:text-sm">
            {passageKindFromText(lesson.src) ? <PassageTypeChip kind={passageKindFromText(lesson.src)!} /> : null}
            <span title={lesson.src}>{compactLessonSource(lesson.src)}</span>
          </p>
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
          clueMarks={clueMarks}
          stacked={stacked}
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
        {lesson.parts.map((pt, k) => {
          if (pt.n === 1 && pt.subs.some((s) => s.id === "1.1")) {
            return <Part1Bilingual key={k} part={pt} lesson={lesson} clueMarks={clueMarks} />;
          }
          if (pt.n === 3 && lesson.answers.length > 0) {
            return (
              <Part3AnswerCards
                key={k}
                part={pt}
                answers={lesson.answers}
                questions={lesson.questions}
                onShowClue={showClue}
              />
            );
          }
          return (
          <details
            key={k}
            className="card p-4"
            open={pt.n === 3}
          >
            <summary className="cursor-pointer font-display text-base font-extrabold sm:text-lg">
              {pt.n ? `Phần ${pt.n}: ` : ""}
              {pt.title}
            </summary>
            <div className="mt-3">
              <Lines items={pt.items} variant="body" />
            </div>
            {pt.subs.map((s) => (
              <div key={s.id} className="mt-4 border-t border-border/60 pt-3">
                <h4 className="font-semibold text-primary">
                  {s.id}. {s.title}
                </h4>
                <div className="mt-2">
                  <Lines items={s.items} variant="body" />
                </div>
              </div>
            ))}
          </details>
          );
        })}
      </div>
    </article>
  );
}

/** Giao diện 2 cột (Bài đọc trái · Câu hỏi phải) kèm phím tắt 1-4 / A-D / ← → / Enter. */
function SplitQuestionSession({
  slug,
  lesson,
  questions,
  answers,
  activeQIdx,
  onSelectQIdx,
  onAnswered,
  onCompleteRound,
  highlightTerm,
  clueMarks,
  stacked = false,
  onOpenVocab,
  onNextLesson,
  nextLabel = "Bài tiếp theo →",
}: {
  clueMarks?: ClueMark[] | undefined;
  slug: string;
  lesson: Lesson;
  questions: Question[];
  answers: Answer[];
  activeQIdx: number;
  onSelectQIdx: (idx: number) => void;
  onAnswered: (qNo: string, opt: string, ok: boolean) => void;
  onCompleteRound?: ((correct: number, total: number) => void) | undefined;
  highlightTerm?: string | undefined;
  stacked?: boolean;
  onOpenVocab?: (() => void) | undefined;
  onNextLesson?: (() => void) | undefined;
  nextLabel?: string;
}) {
  const [picked, setPicked] = useState<Record<string, string>>({});
  const [viewAll, setViewAll] = useState(false);
  const [showTranslation, setShowTranslation] = useState(false);
  const [roundSaved, setRoundSaved] = useState(false);
  const [selectedText, setSelectedText] = useState<{ term: string; example: string } | null>(null);
  const [dictTerm, setDictTerm] = useState<string | null>(null);
  const [addWordState, setAddWordState] = useState<{
    term: string;
    example: string;
    prefill?: { ipa?: string; pos?: string; meaning?: string; synonyms?: string[]; antonyms?: string[] };
  } | null>(null);
  const feedbackRef = useRef<HTMLDivElement>(null);
  const passageRef = useRef<HTMLDivElement>(null);

  const handlePassageSelect = () => {
    const sel = window.getSelection();
    const raw = sel?.toString().trim() ?? "";
    if (!raw || raw.length > 60 || /[\r\n]/.test(raw)) return;
    const anchorText = sel?.anchorNode?.textContent ?? "";
    const sentences = anchorText.split(/(?<=[.!?])\s+/);
    const matchSentence =
      sentences.find((s) => s.toLowerCase().includes(raw.toLowerCase())) ?? anchorText;
    setSelectedText({ term: raw, example: matchSentence.trim().slice(0, 260) });
  };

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

  const docHeader = `${lesson.en} ${lesson.vi} ${lesson.src}`;

  return (
    <div className={stacked ? "grid gap-5" : "grid gap-5 lg:grid-cols-12 lg:items-start"}>
      {/* Cột trái: Bài đọc ETS gốc (cuộn độc lập trên màn hình lớn) */}
      <div
        className={`card overflow-hidden ${
          stacked ? "" : "lg:sticky lg:top-[calc(var(--header-h,0px)+var(--practice-bar-h,0px)+0.75rem)] lg:col-span-7"
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-orange-100 bg-orange-50/70 px-3 py-2.5 sm:px-4">
          <span className="min-w-0 truncate font-display text-sm font-extrabold text-primary">
            📜 Bài đọc gốc ETS ({lesson.qr || `Bài ${lesson.n}`})
          </span>
          <div className="flex shrink-0 items-center gap-1.5">
            <ReadSizeControl />
            {translationRaw.length > 0 ? (
              <button
                type="button"
                onClick={() => setShowTranslation((v) => !v)}
                className={`btn btn-sm ${
                  showTranslation
                    ? "btn-indigo"
                    : "btn-white"
                }`}
              >
                {showTranslation ? (
                  "Ẩn bản dịch"
                ) : (
                  <>
                    🌐<span className="hidden sm:inline"> Xem</span> dịch<span className="hidden sm:inline"> song ngữ</span>
                  </>
                )}
              </button>
            ) : null}
          </div>
        </div>
        {selectedText ? (
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-orange-100 bg-amber-50/80 px-3 py-1.5 text-xs sm:px-4">
            <span className="min-w-0 truncate font-semibold text-slate-700">
              “{selectedText.term}”
            </span>
            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                onClick={() => speakEnglish(selectedText.term, 1.0)}
                className="btn btn-sm btn-white"
              >
                🔊 Đọc
              </button>
              <button
                type="button"
                onClick={() => setDictTerm(selectedText.term)}
                className="btn btn-sm border-2 border-b-[3px] border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
              >
                Tra từ
              </button>
              <button
                type="button"
                onClick={() =>
                  setAddWordState({
                    term: selectedText.term,
                    example: selectedText.example,
                  })
                }
                className="btn btn-sm btn-indigo"
              >
                Thêm từ
              </button>
              <button
                type="button"
                onClick={() => setSelectedText(null)}
                className="btn btn-sm btn-white px-1.5"
                aria-label="Đóng"
              >
                ✕
              </button>
            </div>
          </div>
        ) : null}
        <div
          ref={passageRef}
          onMouseUp={handlePassageSelect}
          onTouchEnd={handlePassageSelect}
          className="et24-passage-scale max-h-[55vh] overflow-y-auto p-2.5 sm:p-4 lg:max-h-[calc(100vh-var(--header-h,0px)-var(--practice-bar-h,0px)-5rem)]"
        >
          <Lines items={passageRaw} highlightTerm={highlightTerm} clueMarks={clueMarks} header={docHeader} variant="passage" />
          {showTranslation && translationRaw.length > 0 ? (
            <div className="mt-5 border-t border-dashed border-border pt-4">
              <p className="mb-2 text-xs font-bold uppercase tracking-wider text-primary">
                Bản dịch song ngữ (1.3)
              </p>
              <Lines items={translationRaw} header={docHeader} variant="vi" />
            </div>
          ) : null}
        </div>
      </div>

      {/* Cột phải: Câu hỏi & giải thích */}
      <div className={stacked ? "space-y-4" : "space-y-4 lg:col-span-5"}>
        <div className="card p-3 sm:p-4">
          <div className="flex items-center justify-between gap-2 border-b-2 border-orange-100 pb-3">
            <div className="min-w-0">
              <h3 className="font-display text-base font-extrabold">
                Luyện đề ({answeredCount}/{questions.length})
              </h3>
              <p className="hidden text-xs text-muted-foreground sm:block">
                Phím tắt: 1–4 hoặc A–D chọn · ← → chuyển câu · Enter câu tiếp
              </p>
            </div>
            {questions.length > 1 ? (
              <button
                type="button"
                onClick={() => setViewAll((v) => !v)}
                className="btn btn-sm btn-white"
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
                      className={`grid h-8 min-w-8 place-items-center rounded-xl border-2 border-b-4 px-1.5 font-display text-sm font-bold transition active:translate-y-[2px] active:border-b-2 ${
                        isCur
                          ? "border-sky-900 bg-sky-700 text-white"
                          : isOk
                          ? "border-emerald-500 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300"
                          : isBad
                          ? "border-rose-400 bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300"
                          : "border-orange-100 bg-white hover:bg-orange-50 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-200 dark:hover:bg-slate-700"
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
                  className="btn btn-sm btn-white disabled:opacity-40"
                >
                  ‹
                </button>
                <button
                  type="button"
                  disabled={activeQIdx >= questions.length - 1}
                  onClick={() => onSelectQIdx(Math.min(questions.length - 1, activeQIdx + 1))}
                  className="btn btn-sm btn-white disabled:opacity-40"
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
                <p className="read-q font-semibold text-foreground">
                  {q.no}. {q.stem}
                </p>
                <div className="mt-3 grid gap-2.5">
                  {q.options.map((o) => {
                    const state = p
                      ? o.k === ans?.k
                        ? "border-emerald-500 bg-emerald-50 text-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-200"
                        : o.k === p
                        ? "border-rose-400 bg-rose-50 text-rose-900 dark:bg-rose-950/30 dark:text-rose-200"
                        : "border-orange-100 bg-white opacity-60 dark:border-slate-700 dark:bg-slate-800/50"
                      : "border-orange-100 bg-white hover:border-sky-400 hover:bg-sky-50/60 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-100 dark:hover:border-sky-400 dark:hover:bg-sky-950/50";
                    return (
                      <button
                        key={o.k}
                        type="button"
                        disabled={!!p}
                        onClick={() => handlePick(q, o.k)}
                        className={`group/opt flex min-h-[44px] items-start gap-2.5 rounded-2xl border-2 border-b-4 px-3.5 py-2.5 text-left read-opt transition enabled:active:translate-y-[2px] enabled:active:border-b-2 ${state}`}
                      >
                        <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-sky-100 font-display text-sm font-bold text-sky-700 dark:bg-sky-900/70 dark:text-sky-200">
                          {o.k}
                        </span>
                        <span>{o.t}</span>
                      </button>
                    );
                  })}
                </div>

                {p && ans ? (
                  <div
                    ref={feedbackRef}
                    className={`animate-pop mt-3 space-y-1.5 rounded-2xl border-2 p-3.5 read-body ${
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
            <div className="animate-pop mt-5 flex flex-wrap items-center justify-between gap-2 rounded-2xl border-2 border-indigo-200 bg-indigo-50 p-3">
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
                  className="btn btn-sm btn-white"
                >
                  Làm lại
                </button>
                {onOpenVocab ? (
                  <button
                    type="button"
                    onClick={onOpenVocab}
                    className="btn btn-sm btn-orange"
                  >
                    📚 Học từ mới Bài {lesson.n}
                  </button>
                ) : null}
                {onNextLesson ? (
                  <button
                    type="button"
                    onClick={onNextLesson}
                    className="btn btn-sm btn-indigo"
                  >
                    {nextLabel}
                  </button>
                ) : null}
              </div>
            </div>
          ) : null}
        </div>
      </div>
      {dictTerm ? (
        <DictionaryModal
          term={dictTerm}
          onClose={() => setDictTerm(null)}
          onAddWord={(prefill) => {
            setDictTerm(null);
            setAddWordState({
              term: prefill.term,
              example: selectedText?.example || prefill.example,
              prefill: {
                ipa: prefill.ipa,
                pos: prefill.pos,
                meaning: prefill.meaning,
                synonyms: prefill.synonyms,
                antonyms: prefill.antonyms,
              },
            });
          }}
        />
      ) : null}
      {addWordState ? (
        <AddVocabModal
          slug={slug}
          lessonIdx={lesson.n - 1}
          lessonLabel={`Bài ${lesson.n} · ${lesson.label}`}
          initialTerm={addWordState.term}
          initialExample={addWordState.example}
          {...(addWordState.prefill ? { initialPrefill: addWordState.prefill } : {})}
          onClose={() => {
            setAddWordState(null);
            setSelectedText(null);
          }}
        />
      ) : null}
    </div>
  );
}

function splitTopicPassageSegments(lines: string[]): string[][] {
  if (lines.some((l) => /^[─-]+$/.test(l))) {
    // splitPassageSegments chỉ tách ở dòng toàn "─" → quy mọi vạch ngăn ("────", "---") về "─"
    return splitPassageSegments(lines.map((l) => (/^[─-]+$/.test(l.trim()) ? "─" : l)));
  }
  const segs: string[][] = [];
  let cur: string[] = [];
  const isDocBoundary = (line: string, prevLine: string) => {
    const t = line.trim();
    if (/^(?:VĂN BẢN|PASSAGE|DOCUMENT)\s+[23]\b/i.test(t)) return true;
    if (/^(?:https?:\/\/|www\.)\S+$/i.test(t) && cur.length >= 3) return true;
    if (/^(?:FOR IMMEDIATE RELEASE|THÔNG CÁO BÁO CHÍ|MEMO|\*E-mail\*)$/i.test(t) && cur.length >= 3) return true;
    if (/^(?:To|Đến):\s+.+/i.test(t) && cur.length >= 4 && !/^(?:From|Từ|Date|Ngày|Subject|Chủ đề):/i.test(prevLine)) {
      return true;
    }
    if (
      /^[A-Z0-9\s&/()-]{8,}$/.test(t) &&
      /[A-Z]{4,}/.test(t) &&
      cur.length >= 5 &&
      !/^•/.test(prevLine) &&
      /[.!?]$/.test(prevLine)
    ) {
      return true;
    }
    return false;
  };
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!;
    if (/^(?:VĂN BẢN|PASSAGE)\s+[123]\s*:/i.test(line.trim())) {
      if (cur.length > 0) {
        segs.push(cur);
        cur = [];
      }
      continue;
    }
    if (cur.length > 0 && isDocBoundary(line, cur[cur.length - 1] ?? "")) {
      segs.push(cur);
      cur = [line];
    } else {
      cur.push(line);
    }
  }
  if (cur.length > 0) segs.push(cur);
  return segs.length > 0 ? segs : [lines];
}

function Lines({
  items,
  highlightTerm,
  clueMarks = [],
  header = "",
  variant = "body",
}: {
  items: unknown[];
  highlightTerm?: string | undefined;
  clueMarks?: ClueMark[] | undefined;
  header?: string;
  variant?: "passage" | "vi" | "body";
}) {
  const cls = variant === "passage" ? "read-passage" : variant === "vi" ? "read-vi" : "read-body space-y-2";
  const stripDocTag = (s: string) => s.replace(/\s*\(DOCUMENT\s+\d+\s+OF\s+\d+\)/gi, "").trim();

  // Dùng chung khung đề thi TOEIC cho toàn bộ bài đọc & bản dịch song ngữ trong Chuyên đề
  if ((variant === "passage" || variant === "vi") && items.every((x) => typeof x === "string")) {
    const cleanLines = (items as string[])
      .map(stripDocTag)
      .filter((s) => s.length > 0 && !/^\[ORIGINAL ETS PASSAGES/i.test(s));
    if (cleanLines.length > 0) {
      const segs = splitTopicPassageSegments(cleanLines);
      const clues = [...(highlightTerm ? [{ text: highlightTerm, label: "" }] : []), ...clueMarks];
      return (
        <div className="space-y-4">
          {segs.map((seg, idx) => (
            <PassageDocumentSegment
              key={idx}
              lines={seg}
              header={header}
              passageType={segs.length >= 3 ? "triple" : segs.length === 2 ? "double" : "single"}
              revealedClues={clues}
              isVi={variant === "vi"}
            />
          ))}
        </div>
      );
    }
  }
  return (
    <div className={cls}>
      {items.map((x, k) => {
        if (typeof x === "string") {
          const text = stripDocTag(x);
          if (!text) return null;
          return (
            <p key={k}>
              {highlightTerm ? <HighlightText text={text} query={highlightTerm} /> : text}
            </p>
          );
        }
        return (
          <div key={k} className="overflow-x-auto">
            <table className="w-full border-collapse text-[0.92em]">
              <tbody>
                {(x as { rows: string[][][] }).rows.map((r, a) => (
                  <tr key={a}>
                    {r.map((c, b) => (
                      <td key={b} className="border border-border p-2 align-top">
                        {c.map((s, z) => (
                          <div key={z}>{stripDocTag(s)}</div>
                        ))}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
      })}
    </div>
  );
}

/* ===================== Phần 1: song ngữ cạnh nhau ===================== */

const stripDocTagLine = (s: string) => s.replace(/\s*\(DOCUMENT\s+\d+\s+OF\s+\d+\)/gi, "").trim();

function toPassageLines(items: unknown[]): string[] | null {
  if (!items.every((x) => typeof x === "string")) return null;
  return (items as string[])
    .map(stripDocTagLine)
    .filter((s) => s.length > 0 && !/^\[ORIGINAL ETS PASSAGES/i.test(s));
}

const segType = (n: number) => (n >= 3 ? "triple" : n === 2 ? "double" : "single") as "single" | "double" | "triple";

function Part1Bilingual({ part, lesson, clueMarks }: { part: Part; lesson: Lesson; clueMarks: ClueMark[] }) {
  const [view, setView] = useState<"en" | "vi">("en");
  const sub11 = part.subs.find((s) => s.id === "1.1");
  const sub13 = part.subs.find((s) => s.id === "1.3");
  const enItems = sub11 ? passageItems(sub11.items) : [];
  const viItems = sub13 ? sub13.items : [];
  const enLines = toPassageLines(enItems);
  const viLines = toPassageLines(viItems);
  const enSegs = enLines && enLines.length ? splitTopicPassageSegments(enLines) : [];
  const viSegs = viLines && viLines.length ? splitTopicPassageSegments(viLines) : [];
  const header = `${lesson.en} ${lesson.vi} ${lesson.src}`;
  const hasVi = viItems.length > 0;
  const paired = enSegs.length > 0 && enSegs.length === viSegs.length;
  const others = part.subs.filter((s) => s.id !== "1.1" && s.id !== "1.3");
  const hideOnMobile = (lang: "en" | "vi") => (hasVi && view !== lang ? "hidden lg:block" : "");

  const label = (lang: "en" | "vi", i: number, n: number) => (
    <p
      className={`mb-1.5 text-xs font-bold uppercase tracking-wider ${
        lang === "en" ? "text-sky-700 dark:text-sky-300" : "text-emerald-700 dark:text-emerald-300"
      }`}
    >
      {lang === "en" ? "Đề gốc" : "Bản dịch"}
      {n > 1 ? ` · Văn bản ${i + 1}/${n}` : ""}
    </p>
  );

  const enCol = (segs: string[][], from: number) =>
    segs.map((seg, i) => (
      <div key={i} className={i > 0 ? "mt-4" : ""}>
        {label("en", from + i, enSegs.length)}
        <PassageDocumentSegment lines={seg} header={header} passageType={segType(enSegs.length)} revealedClues={clueMarks} />
      </div>
    ));
  const viCol = (segs: string[][], from: number) =>
    segs.map((seg, i) => (
      <div key={i} className={i > 0 ? "mt-4" : ""}>
        {label("vi", from + i, viSegs.length)}
        <PassageDocumentSegment lines={seg} header={header} passageType={segType(viSegs.length)} isVi />
      </div>
    ));

  return (
    <section className="card p-4" aria-label={`Phần ${part.n}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="font-display text-base font-extrabold sm:text-lg">
          Phần {part.n}: {part.title}
        </h4>
        {hasVi ? (
          <div className="flex gap-1 lg:hidden" role="tablist" aria-label="Chọn bản hiển thị">
            {(["en", "vi"] as const).map((lang) => (
              <button
                key={lang}
                type="button"
                role="tab"
                aria-selected={view === lang}
                onClick={() => setView(lang)}
                className={`btn btn-sm ${view === lang ? "btn-indigo" : "btn-white"}`}
              >
                {lang === "en" ? "Đề gốc" : "Bản dịch"}
              </button>
            ))}
          </div>
        ) : null}
      </div>
      {part.items.length > 0 ? (
        <div className="mt-3">
          <Lines items={part.items} variant="body" />
        </div>
      ) : null}

      <div className="mt-4 space-y-5">
        {paired ? (
          enSegs.map((seg, i) => (
            <div key={i} className="grid gap-4 lg:grid-cols-2 lg:items-start">
              <div className={`min-w-0 ${hideOnMobile("en")}`}>{enCol([seg], i)}</div>
              <div className={`min-w-0 ${hideOnMobile("vi")}`}>{viCol([viSegs[i]!], i)}</div>
            </div>
          ))
        ) : (
          <div className={`grid gap-4 ${hasVi ? "lg:grid-cols-2" : ""} lg:items-start`}>
            <div className={`min-w-0 ${hideOnMobile("en")}`}>
              {enSegs.length ? enCol(enSegs, 0) : <Lines items={enItems} variant="passage" clueMarks={clueMarks} />}
            </div>
            {hasVi ? (
              <div className={`min-w-0 ${hideOnMobile("vi")}`}>
                {viSegs.length ? viCol(viSegs, 0) : <Lines items={viItems} variant="vi" />}
              </div>
            ) : null}
          </div>
        )}
      </div>

      {others.map((s) => (
        <details key={s.id} className="mt-4 border-t border-border/60 pt-3">
          <summary className="cursor-pointer font-semibold text-primary">
            {s.id}. {s.title}
          </summary>
          <div className="mt-2">
            <Lines items={s.items} variant="body" />
          </div>
        </details>
      ))}
    </section>
  );
}

/* ===================== Phần 3: mỗi câu một thẻ ===================== */

function splitTrace(trace: string): { vi: string; en: string } {
  const m = trace.match(/^([\s\S]*?)\s*\(\s*["“]([\s\S]+)["”]\s*\)\s*\.?\s*$/);
  if (m) return { vi: m[1]!.trim(), en: m[2]!.trim() };
  return { vi: trace.trim(), en: "" };
}

function clueFragments(en: string, vi: string): string[] {
  const quoted = [
    ...[...vi.matchAll(/["“]([^"”]{8,})["”]/g)].map((m) => m[1]!),
    ...[...vi.matchAll(/(?:^|[\s:(])['‘]([^'’]{8,}?)['’](?=[\s,.;:)]|$)/g)].map((m) => m[1]!),
  ];
  const src = en || quoted.join(" / ");
  return src
    .split(/\s+\/\s+|\s*(?:\.\.\.|…)\s*/)
    .map((s) => s.replace(/^["“'‘\s]+|["”'’\s.,;:]+$/g, "").trim())
    .filter((s) => s.length >= 6);
}

function splitPara(p: string): [string, string] | null {
  const parts = p.split(/\s*(?:⇄|->|→|=>|<=>)\s*/);
  if (parts.length !== 2 || !parts[0] || !parts[1]) return null;
  const clean = (s: string) => s.replace(/^['"‘“]|['"’”]$/g, "").trim();
  return [clean(parts[0]), clean(parts[1])];
}

function Part3AnswerCards({
  part,
  answers,
  questions,
  onShowClue,
}: {
  part: Part;
  answers: Answer[];
  questions: Question[];
  onShowClue: (no: string, texts: string[]) => void;
}) {
  return (
    <details className="card p-4" open>
      <summary className="cursor-pointer font-display text-base font-extrabold sm:text-lg">
        Phần {part.n}: {part.title}
      </summary>
      <nav className="mt-3 flex flex-wrap gap-1.5" aria-label="Chuyển nhanh tới câu">
        {answers.map((a) => (
          <a
            key={a.no}
            href={`#p3-${a.no}`}
            className="rounded-lg border-2 border-sky-200 bg-sky-50 px-2.5 py-0.5 font-display text-sm font-bold text-sky-800 hover:bg-sky-100 dark:border-sky-800 dark:bg-sky-950/40 dark:text-sky-200"
          >
            {a.no}
          </a>
        ))}
      </nav>
      <div className="mt-4 space-y-4">
        {answers.map((a) => {
          const q = questions.find((x) => x.no === a.no);
          const { vi, en } = splitTrace(a.trace);
          const frags = clueFragments(en, vi);
          return (
            <article
              key={a.no}
              id={`p3-${a.no}`}
              style={{ scrollMarginTop: "calc(var(--header-h, 0px) + var(--practice-bar-h, 0px) + 1rem)" }}
              className="read-body rounded-2xl border-2 border-slate-200 bg-white p-4 text-slate-900 dark:border-slate-700 dark:bg-slate-900/70 dark:text-slate-100"
            >
              <header className="flex items-start gap-2.5">
                <span className="shrink-0 rounded-lg bg-sky-100 px-2 py-0.5 font-display text-sm font-extrabold text-sky-800 dark:bg-sky-900/60 dark:text-sky-100">
                  {a.no}
                </span>
                <p className="font-semibold">{q?.stem || a.stem}</p>
              </header>

              <p className="mt-3 rounded-xl border-2 border-emerald-300 bg-emerald-50 px-3 py-2 font-semibold text-emerald-900 dark:border-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-100">
                ✓ ({a.k}) {a.t}
              </p>

              {a.trace ? (
                <div className="mt-3 border-l-4 border-sky-400 pl-3 dark:border-sky-500">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-sky-700 dark:text-sky-300">
                      Dấu vết trong bài
                    </span>
                    {frags.length ? (
                      <button
                        type="button"
                        onClick={() => onShowClue(a.no, frags)}
                        className="btn btn-sm btn-white"
                      >
                        🔍 Tô trong bài đọc
                      </button>
                    ) : null}
                  </div>
                  {en ? <p className="mt-1 italic">“{en}”</p> : null}
                  {vi ? <p className="mt-0.5 text-slate-600 dark:text-slate-300">→ {vi}</p> : null}
                </div>
              ) : null}

              {a.para.length ? (
                <div className="mt-3 space-y-1">
                  <span className="text-xs font-bold uppercase tracking-wider text-violet-700 dark:text-violet-300">
                    Paraphrase
                  </span>
                  {a.para.map((p, i) => {
                    const pair = splitPara(p);
                    return pair ? (
                      <div key={i} className="flex flex-wrap items-center gap-1.5">
                        <code className="rounded-md bg-slate-100 px-1.5 py-0.5 font-sans text-[0.95em] text-slate-800 dark:bg-slate-800 dark:text-slate-100">
                          {pair[0]}
                        </code>
                        <span aria-hidden className="text-violet-600 dark:text-violet-300">⇄</span>
                        <code className="rounded-md bg-violet-50 px-1.5 py-0.5 font-sans text-[0.95em] text-violet-900 dark:bg-violet-950/60 dark:text-violet-100">
                          {pair[1]}
                        </code>
                      </div>
                    ) : (
                      <p key={i}>{p}</p>
                    );
                  })}
                </div>
              ) : null}

              {a.expl ? (
                <p className="mt-3">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Giải thích ·{" "}
                  </span>
                  {a.expl}
                </p>
              ) : null}

              {a.wrong.length ? (
                <ul className="mt-3 space-y-2 border-t border-slate-200 pt-3 dark:border-slate-700">
                  {a.wrong.map((w) => {
                    const m = w.why.match(/^\[([^\]]+)\]\s*([\s\S]*)$/);
                    const tag = m ? m[1] : w.trap ? "Bẫy ETS" : "";
                    const reason = m ? m[2] : w.why;
                    return (
                      <li key={w.k} className="flex gap-2">
                        <span className="shrink-0 font-bold text-rose-600 dark:text-rose-400">({w.k})</span>
                        <div className="min-w-0">
                          <span>{w.t}</span>
                          {tag ? (
                            <span className="ml-2 inline-block rounded-md bg-amber-100 px-1.5 py-px align-middle text-xs font-semibold text-amber-900 dark:bg-amber-900/50 dark:text-amber-100">
                              {tag}
                            </span>
                          ) : null}
                          {reason || w.trap ? (
                            <p className="text-[0.92em] text-slate-600 dark:text-slate-300">
                              {reason}
                              {w.trap ? ` — ${w.trap}` : ""}
                            </p>
                          ) : null}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              ) : null}
            </article>
          );
        })}
      </div>
    </details>
  );
}
