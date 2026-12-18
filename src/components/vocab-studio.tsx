import { Link } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { DictionaryModal } from "@/components/dictionary-drawer";
import {
  cleanTermForLookup,
  extractLookupKeywords,
  longmanUrl,
  openDictTab,
  oxfordUrl,
  speakEnglish,
} from "@/lib/dictionary";
import { optionKey, typingTarget } from "@/lib/keys";
import {
  buildVocabQueue,
  DAILY_NEW_VOCAB,
  newVocabLearnedToday,
  previewVocabInterval,
  recordVocabReview,
  useProgress,
  vocabStatus,
  type VocabStatus,
} from "@/lib/progress";

export interface VocabContextRef {
  slug: string;
  lessonIdx: number;
  lessonTitle: string;
  snippetEn: string;
  snippetVi?: string;
}

export interface VocabCardData {
  id: string;
  term: string;
  ipa: string;
  pos?: string;
  paraphrases?: string;
  meaning: string;
  example?: string;
  collocations?: string;
  groupLabel?: string;
  /** Từ đồng nghĩa / gần nghĩa, đã xếp gần nghĩa nhất trước (kèm nghĩa nếu có). */
  synonyms?: { term: string; meaning?: string }[];
  /** Từ trái nghĩa (≠). */
  antonyms?: string[];
  context?: VocabContextRef;
}

interface VocabStudioProps {
  title: string;
  cards: VocabCardData[];
  defaultMode?: "flashcard" | "quiz" | "table";
  defaultScope?: "today" | "all";
  emptyMessage?: string;
  /** Khóa để nhớ chế độ & phạm vi lần trước (localStorage). */
  storageKey?: string;
  /** Thanh tab/nút bổ sung đặt ở bên trái trên cùng 1 dòng với thanh điều khiển. */
  headerLeft?: ReactNode;
}

/** Tô sáng (highlight) cụm từ hoặc các từ khóa chính trong đoạn văn bằng thẻ <mark>. */
export function HighlightText({ text, query }: { text: string; query: string }) {
  const clean = cleanTermForLookup(query);
  if (!clean) return <>{text}</>;
  const hasFull = text.toLowerCase().includes(clean.toLowerCase());
  const terms = hasFull
    ? [clean]
    : extractLookupKeywords(query)
        .filter((w) => w.length >= 3)
        .sort((a, b) => b.length - a.length);
  if (terms.length === 0) return <>{text}</>;
  const pattern = terms.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|");
  const termSet = new Set(terms.map((t) => t.toLowerCase()));
  const parts = text.split(new RegExp(`(${pattern})`, "gi"));
  return (
    <>
      {parts.map((part, i) =>
        termSet.has(part.toLowerCase()) ? (
          <mark
            key={i}
            className="rounded bg-amber-200 px-1 font-semibold text-slate-900 dark:bg-amber-600/70 dark:text-white"
          >
            {part}
          </mark>
        ) : (
          <span key={i}>{part}</span>
        )
      )}
    </>
  );
}

const STATUS_META: Record<VocabStatus, { label: string; cls: string }> = {
  new: { label: "🆕 Mới", cls: "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200" },
  weak: { label: "💪 Hay quên", cls: "bg-rose-100 text-rose-700 dark:bg-rose-950/70 dark:text-rose-200" },
  due: { label: "🔥 Đến hạn", cls: "bg-orange-100 text-orange-700 dark:bg-orange-950/70 dark:text-orange-200" },
  learning: { label: "⏳ Đang nhớ", cls: "bg-sky-100 text-sky-700 dark:bg-sky-950/70 dark:text-sky-200" },
  mastered: { label: "🌟 Vững", cls: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-200" },
};
const STATUS_ORDER: Record<VocabStatus, number> = { weak: 0, due: 1, new: 2, learning: 3, mastered: 4 };

/**
 * Đồng nghĩa xếp theo mức gần nghĩa (số 1 = gần nhất). 3 từ đầu nổi bật; từ có trong 14 nhóm hiện kèm nghĩa.
 * Bấm vào từ để nghe phát âm (không lật thẻ).
 */
function SynonymList({ synonyms }: { synonyms: { term: string; meaning?: string }[] }) {
  const withMeaning = synonyms.some((s) => s.meaning);
  const top = withMeaning ? synonyms.slice(0, 5) : synonyms;
  const rest = withMeaning ? synonyms.slice(5) : [];
  const num = (i: number) => (
    <span
      className={`grid h-5 w-5 shrink-0 place-items-center rounded-full font-display text-[11px] font-bold ${
        i < 3 ? "bg-sky-600 text-white" : "bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200"
      }`}
    >
      {i + 1}
    </span>
  );
  const speak = (e: React.MouseEvent, term: string) => {
    e.stopPropagation();
    speakEnglish(term, 1.0);
  };
  return (
    <div className="rounded-2xl border-2 border-sky-100 bg-sky-50/50 p-3 dark:border-sky-800/60 dark:bg-sky-950/35">
      {withMeaning ? (
        <ol className="space-y-1">
          {top.map((s, i) => (
            <li key={s.term}>
              <button
                type="button"
                onClick={(e) => speak(e, s.term)}
                title="Bấm để nghe"
                className="flex w-full items-start gap-2 rounded-lg px-2 py-1.5 text-left transition hover:bg-white dark:hover:bg-slate-800/80"
              >
                {num(i)}
                <span className={`shrink-0 font-semibold ${i < 3 ? "text-sky-900 dark:text-sky-200" : "text-slate-700 dark:text-slate-200"}`}>{s.term}</span>
                {s.meaning ? <span className="min-w-0 text-sm text-muted-foreground">– {s.meaning}</span> : null}
              </button>
            </li>
          ))}
          {rest.length > 0 ? (
            <li className="px-1.5 pt-1 text-xs text-muted-foreground">
              Xa nghĩa hơn: {rest.map((s) => s.term).join(" · ")}
            </li>
          ) : null}
        </ol>
      ) : (
        <ol className="flex flex-wrap gap-1.5">
          {top.map((s, i) => (
            <li key={s.term}>
              <button
                type="button"
                onClick={(e) => speak(e, s.term)}
                title="Bấm để nghe"
                className={`inline-flex items-center gap-1.5 rounded-full border-2 bg-white px-2.5 py-1 text-left text-sm font-semibold transition hover:border-sky-400 dark:bg-slate-800/90 dark:hover:border-sky-400 ${
                  i < 3 ? "border-sky-200 text-sky-900 dark:border-sky-700 dark:text-sky-200" : "border-slate-200 text-slate-700 dark:border-slate-600 dark:text-slate-200"
                }`}
              >
                {num(i)}
                {s.term}
              </button>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

/** Tô đậm từ / cụm đang học trong câu (so khớp không phân biệt hoa thường; cụm dài thì tô từ khóa chính). */
function markTerm(text: string, term?: string): ReactNode {
  if (!term) return text;
  const words = extractLookupKeywords(term).filter((w) => w.length >= 3);
  const pats = [cleanTermForLookup(term), ...words]
    .filter(Boolean)
    .sort((a, b) => b.length - a.length)
    .map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  if (pats.length === 0) return text;
  const re = new RegExp(`(${pats.join("|")})`, "gi");
  const parts = text.split(re);
  return parts.map((p, i) =>
    i % 2 === 1 ? (
      <mark key={i} className="rounded bg-amber-100 px-0.5 font-semibold text-slate-900 dark:bg-amber-900/60 dark:text-amber-50">
        {p}
      </mark>
    ) : (
      p
    ),
  );
}

/** Collocation dạng chip, mỗi cụm có nút nghe — học từ theo CỤM thay vì từ đơn. */
function CollocationChips({ text, term }: { text: string; term: string }) {
  const items = text
    .split(/\s*[/;]\s*|\s*,\s+(?=[a-z])/i)
    .map((x) => x.trim())
    .filter(Boolean)
    // "meet requirements / expectations / deadlines" → "meet expectations", "meet deadlines": cụm sau chỉ 1 từ
    // thì mượn phần đầu của cụm thứ nhất để học trọn cụm
    .map((x, i, arr) => {
      const head = (arr[0] ?? "").split(/\s+/);
      return i > 0 && !/\s/.test(x) && head.length >= 2 ? `${head.slice(0, -1).join(" ")} ${x}` : x;
    });
  return (
    <div className="rounded-xl border border-teal-200 bg-teal-50/60 p-2.5 dark:border-teal-800/70 dark:bg-teal-950/30">
      <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wide text-teal-800 dark:text-teal-300">Cụm từ hay gặp (collocation)</p>
      <div className="flex flex-wrap gap-1.5">
        {items.map((c) => (
          <button
            key={c}
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              speakEnglish(c, 0.8);
            }}
            title="Bấm để nghe cả cụm"
            className="inline-flex items-center gap-1 rounded-lg border border-teal-200 bg-white px-2 py-1 text-left text-[13px] font-medium text-slate-800 hover:bg-teal-50 dark:border-teal-800 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
          >
            <span aria-hidden="true" className="text-[11px]">🔊</span>
            <span>{markTerm(c, term)}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

function ExampleLines({ example, label = "Ví dụ:", term }: { example: string; label?: string; term?: string }) {
  const parts = example
    .split(/\s+[-–—]\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (parts.length <= 1) {
    return (
      <p>
        <b>{label}</b> {markTerm(example, term)}
      </p>
    );
  }
  return (
    <div className="space-y-1">
      <p className="text-foreground">
        <b>{label}</b> {markTerm(parts[0] ?? "", term)}
      </p>
      {parts.slice(1).map((p, i) => (
        <p key={i}>- {p}</p>
      ))}
    </div>
  );
}

function AntonymList({ antonyms }: { antonyms: string[] }) {
  if (!antonyms.length) return null;
  return (
    <div className="rounded-2xl border-2 border-rose-100 bg-rose-50/50 p-3 dark:border-rose-800/60 dark:bg-rose-950/35">
      <div className="flex flex-wrap gap-1.5">
        {antonyms.map((a) => (
          <button
            key={a}
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              speakEnglish(a, 1.0);
            }}
            title="Từ trái nghĩa · Bấm để nghe"
            className="inline-flex items-center gap-1 rounded-full border-2 border-rose-200 bg-white px-2.5 py-0.5 text-sm font-semibold text-rose-800 transition hover:border-rose-400 dark:border-rose-700/70 dark:bg-slate-800/90 dark:text-rose-200 dark:hover:border-rose-400"
          >
            <span className="text-xs font-bold text-rose-500 dark:text-rose-400">≠</span>
            <span>{a}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

export function VocabStatusBadge({ status, className = "" }: { status: VocabStatus; className?: string }) {
  const m = STATUS_META[status];
  return (
    <span className={`inline-block whitespace-nowrap rounded-full px-2 py-0.5 text-[10px] font-bold ${m.cls} ${className}`}>
      {m.label}
    </span>
  );
}

type Mode = "flashcard" | "quiz" | "table";
type Scope = "today" | "all";

function readUiPref(key: string | undefined): { mode?: Mode } {
  if (!key || typeof window === "undefined") return {};
  try {
    return JSON.parse(window.localStorage.getItem(`toeicpart7:vocab-ui:${key}`) ?? "{}") as {
      mode?: Mode;
    };
  } catch {
    return {};
  }
}

function writeUiPref(key: string | undefined, val: { mode: Mode }) {
  if (!key || typeof window === "undefined") return;
  try {
    window.localStorage.setItem(`toeicpart7:vocab-ui:${key}`, JSON.stringify(val));
  } catch {
    // bỏ qua (chế độ ẩn danh / hết dung lượng)
  }
}

/** Mỗi từ bấm "Quên" được chèn lại sau ngần này thẻ, tối đa MAX_REQUEUE lần / buổi. */
/**
 * Mở từ điển ở tab mới và chuyển sang tab đó ngay.
 * Mở trong sự kiện phím có giữ Ctrl thì Chrome coi là "mở tab nền" (giống Ctrl+click),
 * nên đợi sự kiện phím kết thúc rồi mới mở – lúc này tab mới hiện phía trước.
 */
function openDictionaryTab(url: string) {
  window.setTimeout(() => {
    window.open(url, "_blank", "noopener");
  }, 0);
}

const AUTO_SPEAK_KEY = "toeicpart7:vocab-ui:auto-speak";

/** Bảng phím tắt hiển thị dưới thẻ (màn hình lớn). */
const VOCAB_SHORTCUTS: [string, string][] = [
  ["Enter", "lật / 4·Dễ"],
  ["Space", "đọc"],
  ["⇧ Space", "đọc chậm"],
  ["Ctrl Space", "Longman"],
  ["Ctrl Enter", "Oxford"],
  ["1–4", "chấm"],
];

const REQUEUE_GAP = 3;
const MAX_REQUEUE = 3;
const EXTRA_NEW_STEP = 10;

export function VocabStudio({
  title,
  cards,
  defaultMode = "flashcard",
  defaultScope = "today",
  emptyMessage = "Chưa có từ vựng nào trong phạm vi đã chọn.",
  storageKey,
  headerLeft,
}: VocabStudioProps) {
  const store = useProgress();
  const [mode, setMode] = useState<Mode>(() => readUiPref(storageKey).mode ?? defaultMode);
  const [scope, setScope] = useState<Scope>(defaultScope);
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [contextCard, setContextCard] = useState<VocabCardData | null>(null);
  const [showContextVi, setShowContextVi] = useState(true);
  const [mobileControlsOpen, setMobileControlsOpen] = useState(false);
  const contextBodyRef = useRef<HTMLDivElement>(null);
  const [dictTerm, setDictTerm] = useState<string | null>(null);
  const [extraNew, setExtraNew] = useState(0);
  // Tự đọc từ khi sang thẻ mới (nhớ lựa chọn trên máy)
  const [autoSpeak, setAutoSpeak] = useState<boolean>(() => {
    if (typeof window === "undefined") return true;
    try {
      return window.localStorage.getItem(AUTO_SPEAK_KEY) !== "0";
    } catch {
      return true;
    }
  });
  const toggleAutoSpeak = () =>
    setAutoSpeak((v) => {
      try {
        window.localStorage.setItem(AUTO_SPEAK_KEY, v ? "0" : "1");
      } catch {
        // bỏ qua
      }
      return !v;
    });

  // Khi mở modal Ngữ cảnh, tự cuộn tới chỗ tô sáng đầu tiên để không phải dò từ trên xuống
  useEffect(() => {
    if (!contextCard?.context) return;
    const t = window.setTimeout(() => {
      const mark = contextBodyRef.current?.querySelector("mark");
      if (mark) mark.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 40);
    return () => window.clearTimeout(t);
  }, [contextCard]);
  const [resetToken, setResetToken] = useState(0);
  const [reviewedCount, setReviewedCount] = useState(0);
  const requeueCount = useRef<Record<string, number>>({});

  // Quiz state
  const [quizPicked, setQuizPicked] = useState<string | null>(null);
  const [selectedKw, setSelectedKw] = useState<string | null>(null);

  useEffect(() => {
    writeUiPref(storageKey, { mode });
  }, [storageKey, mode]);

  const cardById = useMemo(() => new Map(cards.map((c) => [c.id, c])), [cards]);
  const cardsKey = useMemo(() => cards.map((c) => c.id).join("|"), [cards]);

  // Đếm theo trạng thái để hiển thị tổng quan
  const counts = useMemo(() => {
    const c = { new: 0, weak: 0, due: 0, learning: 0, mastered: 0 } as Record<VocabStatus, number>;
    for (const card of cards) c[vocabStatus(store.vocab[card.id])]++;
    return c;
  }, [cards, store.vocab]);
  const reviewCount = counts.weak + counts.due;

  // Hàng đợi của buổi học: chụp lại 1 lần khi đổi phạm vi / bộ từ, không xếp lại sau mỗi lần chấm
  const sessionKey = `${cardsKey}#${scope}#${extraNew}#${resetToken}`;
  const buildSession = (): string[] => {
    if (scope === "all") return cards.map((c) => c.id);
    const left = Math.max(0, DAILY_NEW_VOCAB - newVocabLearnedToday(store.vocab)) + extraNew;
    return buildVocabQueue(cards, store.vocab, left).map((c) => c.id);
  };
  const [session, setSession] = useState<{ key: string; ids: string[] }>(() => ({
    key: sessionKey,
    ids: buildSession(),
  }));
  if (session.key !== sessionKey) {
    setSession({ key: sessionKey, ids: buildSession() });
    setIndex(0);
    setFlipped(false);
    setQuizPicked(null);
    setReviewedCount(0);
    requeueCount.current = {};
  }

  const queue = useMemo(
    () => session.ids.map((id) => cardById.get(id)).filter((c): c is VocabCardData => !!c),
    [session.ids, cardById]
  );
  const finished = queue.length > 0 && index >= queue.length;
  const safeIdx = queue.length > 0 ? Math.min(index, queue.length - 1) : 0;
  const current = finished ? undefined : queue[safeIdx];
  const newLeftTotal = counts.new;

  /** Ghi kết quả ôn; nếu quên thì chèn lại từ này sau vài thẻ trong cùng buổi. */
  const review = useCallback(
    (card: VocabCardData, rating: 1 | 2 | 3 | 4) => {
      recordVocabReview(card.id, rating);
      setReviewedCount((n) => n + 1);
      if (rating === 1 && scope === "today") {
        const times = requeueCount.current[card.id] ?? 0;
        if (times < MAX_REQUEUE) {
          requeueCount.current[card.id] = times + 1;
          setSession((s) => {
            const ids = [...s.ids];
            ids.splice(Math.min(ids.length, safeIdx + 1 + REQUEUE_GAP), 0, card.id);
            return { ...s, ids };
          });
        }
      }
    },
    [scope, safeIdx]
  );

  const goNext = useCallback(() => {
    setFlipped(false);
    setQuizPicked(null);
    setIndex((v) => v + 1);
  }, []);

  const handleRate = useCallback(
    (rating: 1 | 2 | 3 | 4) => {
      if (!current) return;
      review(current, rating);
      goNext();
    },
    [current, review, goNext]
  );

  const restart = () => {
    setResetToken((t) => t + 1);
  };

  // Bảng từ: hiện tất cả, xếp theo mức ưu tiên ôn
  const tableCards = useMemo(
    () =>
      [...cards].sort(
        (a, b) => STATUS_ORDER[vocabStatus(store.vocab[a.id])] - STATUS_ORDER[vocabStatus(store.vocab[b.id])]
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [cards, mode]
  );

  // Tạo 4 lựa chọn cho Trắc nghiệm 5 giây
  const quizOptions = useMemo(() => {
    if (!current || cards.length < 2) return [];
    // Đáp án = paraphrase ETS hoặc nghĩa tiếng Việt. KHÔNG dùng collocation: cụm thường chứa chính từ đang hỏi
    // (vd "hand in" → "hand in a report…") nên nhìn là đoán được, không kiểm tra được nghĩa.
    const targetText = current.paraphrases || current.meaning || current.term;
    const pool = cards
      .filter((c) => c.id !== current.id)
      .map((c) => c.paraphrases || c.meaning || c.term)
      .filter((t) => t && t !== targetText);

    const uniquePool = [...new Set(pool)];
    // Xáo ổn định theo id thẻ
    const seed = [...current.id].reduce((s, ch) => s + ch.charCodeAt(0), 0);
    const sorted = [...uniquePool].sort((a, b) => {
      const ha = (a.length * 31 + seed) % 97;
      const hb = (b.length * 31 + seed) % 97;
      return ha - hb;
    });
    const distractors = sorted.slice(0, 3);
    const allOpts = [targetText, ...distractors];
    allOpts.sort((a, b) => ((a.charCodeAt(0) + seed) % 13) - ((b.charCodeAt(0) + seed) % 13));
    return allOpts.map((text, idx) => ({
      key: ["A", "B", "C", "D"][idx] ?? String(idx + 1),
      text,
      isCorrect: text === targetText,
    }));
  }, [current, cards]);

  // Sang thẻ mới → tự đọc từ (trình duyệt chỉ cho phát tiếng sau lần bấm/gõ phím đầu tiên trên trang)
  const currentId = current?.id;
  const currentTerm = current?.term;
  useEffect(() => {
    if (!autoSpeak || mode === "table" || !currentTerm) return;
    const t = window.setTimeout(() => speakEnglish(currentTerm, 1.0), 150);
    return () => window.clearTimeout(t);
  }, [autoSpeak, mode, currentId, currentTerm]);

  // Phím tắt (xem VOCAB_SHORTCUTS): Enter lật · Space đọc · Shift+Space đọc chậm
  // Ctrl+Space tra Longman · Ctrl/⌘+Enter tra Oxford · 1–4 chấm · ← → chuyển thẻ
  useEffect(() => {
    if (mode === "table" || contextCard || dictTerm || !current) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (typingTarget(e.target)) return;

      const withCtrl = (e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey;
      if (withCtrl && e.code === "Space" && e.ctrlKey) {
        e.preventDefault();
        openDictTab(longmanUrl(current.term));
        return;
      }
      if (withCtrl && e.key === "Enter") {
        e.preventDefault();
        openDictTab(oxfordUrl(current.term));
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey) return;

      // Đang đứng trên liên kết (Longman/Oxford) → Enter để liên kết tự mở
      const target = e.target instanceof HTMLElement ? e.target : null;
      if (e.key === "Enter" && target?.closest("a")) return;
      // Đang đứng trên nút (vừa bấm chuột) → bỏ focus để Space/Enter không "bấm" lại nút đó
      const releaseButton = () => {
        const btn = target?.closest("button");
        if (btn instanceof HTMLElement) btn.blur();
      };

      // Space: đọc (Shift + Space: đọc chậm) – dùng chung cho Flashcard và Trắc nghiệm
      if (e.code === "Space") {
        e.preventDefault();
        releaseButton();
        speakEnglish(current.term, e.shiftKey ? 0.8 : 1.0);
        return;
      }

      if (mode === "flashcard") {
        if (e.key === "Enter") {
          e.preventDefault();
          releaseButton();
          if (flipped) {
            handleRate(4);
          } else {
            setFlipped(true);
          }
          return;
        }
        if (flipped && ["1", "2", "3", "4"].includes(e.key)) {
          e.preventDefault();
          handleRate(Number(e.key) as 1 | 2 | 3 | 4);
          return;
        }
        if (e.key === "ArrowLeft") {
          e.preventDefault();
          setFlipped(false);
          setIndex((v) => Math.max(0, v - 1));
        } else if (e.key === "ArrowRight") {
          e.preventDefault();
          setFlipped(false);
          setIndex((v) => Math.min(queue.length - 1, v + 1));
        }
      } else if (mode === "quiz" && quizOptions.length > 0) {
        const optIdx = optionKey(e.key, quizOptions.length);
        const opt = optIdx >= 0 ? quizOptions[optIdx] : undefined;
        if (opt && !quizPicked) {
          e.preventDefault();
          setQuizPicked(opt.key);
          review(current, opt.isCorrect ? 3 : 1);
          return;
        }
        if (e.key === "Enter" && quizPicked) {
          e.preventDefault();
          releaseButton();
          goNext();
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mode, contextCard, dictTerm, current, flipped, queue.length, handleRate, quizOptions, quizPicked, review, goNext]);

  return (
    <div className="space-y-3">
      {/* Thanh điều khiển: mobile thu gọn 1 dòng khi đang học (bấm Tùy chọn để mở), iPad/laptop 2 tầng, rất rộng 1 hàng */}
      <div className="card w-full px-3.5 py-2.5 2xl:px-5">
        <div className="flex w-full items-center justify-between gap-2 sm:hidden">
          <div className="min-w-0 flex-1">
            <p className="truncate font-display text-sm font-extrabold text-foreground">{title}</p>
            <p className="text-[11px] text-muted-foreground">
              {scope === "today" ? `Hôm nay ${queue.length} từ` : `Tất cả ${cards.length} từ`} ·{" "}
              {mode === "flashcard" ? "Flashcard" : mode === "quiz" ? "Trắc nghiệm" : "Bảng từ"}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setMobileControlsOpen((v) => !v)}
            aria-expanded={mobileControlsOpen}
            className="btn btn-sm btn-white shrink-0"
          >
            {mobileControlsOpen ? "Thu gọn ▲" : "Tùy chọn ▾"}
          </button>
        </div>

        <div
          className={`${
            mobileControlsOpen ? "mt-2.5 flex border-t border-border pt-2.5 sm:mt-0 sm:border-t-0 sm:pt-0" : "hidden"
          } w-full flex-wrap items-center justify-between gap-2.5 sm:flex 2xl:flex-nowrap 2xl:gap-3`}
        >
        {headerLeft ? <div className="w-full sm:w-auto sm:shrink-0">{headerLeft}</div> : null}

        <div className="order-last flex w-full min-w-0 flex-wrap items-baseline gap-x-3 gap-y-0.5 2xl:order-none 2xl:w-auto 2xl:flex-1 2xl:flex-nowrap">
          <h3 className="truncate font-display text-sm font-extrabold sm:text-base">{title}</h3>
          <p className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted-foreground sm:shrink-0">
            <span>{cards.length} từ</span>
            {counts.weak > 0 ? <span className="font-semibold text-rose-600 dark:text-rose-400">💪 {counts.weak} hay quên</span> : null}
            <span className="font-semibold text-orange-700 dark:text-amber-400">🔥 {counts.due} đến hạn</span>
            <span>🆕 {counts.new} mới</span>
            <span className="font-semibold text-emerald-700 dark:text-emerald-400">🌟 {counts.mastered} vững</span>
          </p>
        </div>

        <div className="flex w-full shrink-0 flex-col gap-1.5 sm:ml-auto sm:w-auto sm:flex-row sm:flex-nowrap sm:items-center sm:justify-end sm:gap-2 2xl:ml-0">
          {mode !== "table" ? (
            <div className="grid w-full grid-cols-2 rounded-xl border-2 border-orange-100 bg-white p-0.5 text-xs dark:border-slate-700 dark:bg-slate-900 sm:w-auto">
              {(
                [
                  ["today", `Hôm nay (${scope === "today" ? queue.length : reviewCount + Math.min(counts.new, DAILY_NEW_VOCAB)})`],
                  ["all", `Tất cả (${cards.length})`],
                ] as const
              ).map(([k, label]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setScope(k)}
                  className={`whitespace-nowrap rounded-lg px-2.5 py-1.5 font-semibold transition ${
                    scope === k
                      ? "bg-orange-700 text-white shadow-sm"
                      : "text-slate-600 hover:bg-orange-50 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
                  }`}
                  title={k === "today" ? "Từ hay quên → đến hạn → tối đa 10 từ mới/ngày" : "Toàn bộ từ theo thứ tự bài"}
                >
                  {label}
                </button>
              ))}
            </div>
          ) : null}

          <div className="grid w-full grid-cols-3 rounded-xl border-2 border-orange-100 bg-white p-0.5 text-xs dark:border-slate-700 dark:bg-slate-900 sm:w-auto">
            {(
              [
                ["flashcard", "Flashcard"],
                ["quiz", "Trắc nghiệm"],
                ["table", "Bảng từ"],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => {
                  setMode(k);
                  setFlipped(false);
                  setQuizPicked(null);
                }}
                className={`whitespace-nowrap rounded-lg px-2.5 py-1.5 font-semibold transition ${
                  mode === k
                    ? "bg-sky-700 text-white shadow-sm"
                    : "text-slate-600 hover:bg-orange-50 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        </div>
      </div>

      {cards.length === 0 ? (
        <div className="rounded-3xl border-2 border-orange-200 bg-orange-50 p-8 text-center dark:border-amber-700/60 dark:bg-slate-800/80">
          <p className="font-display text-lg font-extrabold text-orange-700 dark:text-amber-300">{emptyMessage}</p>
        </div>
      ) : mode !== "table" && (queue.length === 0 || finished) ? (
        <div className="animate-pop rounded-3xl border-2 border-emerald-300 bg-emerald-50 p-6 text-center dark:border-emerald-700/70 dark:bg-emerald-950/35 sm:p-8">
          <p className="font-display text-xl font-extrabold text-emerald-700 dark:text-emerald-300">
            {finished ? `🎉 Xong buổi ôn: ${reviewedCount} lượt chấm` : "✅ Hôm nay không còn từ cần ôn"}
          </p>
          <p className="mt-1 text-sm text-emerald-800/80 dark:text-emerald-200/90">
            {reviewCount > 0
              ? `Còn ${reviewCount} từ đến hạn (từ vừa bấm Quên sẽ quay lại sau 5 phút).`
              : newLeftTotal > 0
              ? `Đã đủ ${DAILY_NEW_VOCAB} từ mới hôm nay – học thêm nếu bạn còn sức.`
              : "Bạn đã học hết từ trong phạm vi này."}
          </p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            {reviewCount > 0 ? (
              <button type="button" onClick={restart} className="btn btn-sm btn-orange">
                🔥 Ôn {reviewCount} từ đến hạn
              </button>
            ) : null}
            {newLeftTotal > 0 && scope === "today" ? (
              <button type="button" onClick={() => setExtraNew((n) => n + EXTRA_NEW_STEP)} className="btn btn-sm btn-indigo">
                🆕 Học thêm {Math.min(EXTRA_NEW_STEP, newLeftTotal)} từ mới
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => {
                setScope("all");
                restart();
              }}
              className="btn btn-sm btn-white"
            >
              Xem tất cả {cards.length} từ
            </button>
          </div>
        </div>
      ) : mode === "table" ? (
        <div className="overflow-x-auto card shadow-sm">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-border bg-muted/50 text-xs uppercase tracking-wider text-muted-foreground">
                <th className="p-3">Thuật ngữ & IPA</th>
                <th className="p-3">Nghĩa & Collocations / Paraphrase</th>
                <th className="p-3 text-right">Nghe & Tra từ điển</th>
              </tr>
            </thead>
            <tbody>
              {tableCards.map((c) => {
                const rec = store.vocab[c.id];
                const st = vocabStatus(rec);
                return (
                  <tr key={c.id} className="border-b border-border/60 last:border-0 hover:bg-muted/20">
                    <td className="p-3 align-top">
                      <div className="font-bold text-foreground">
                        {c.term}{" "}
                        {c.pos ? (
                          <span className="text-xs font-normal text-muted-foreground">({c.pos})</span>
                        ) : null}
                      </div>
                      {c.ipa ? (
                        <div className="ipa text-sm text-sky-800 dark:text-sky-300">{c.ipa}</div>
                      ) : null}
                      {c.groupLabel ? (
                        <span className="mt-1 inline-block rounded bg-secondary px-1.5 py-0.5 text-[10px] font-medium text-secondary-foreground">
                          {c.groupLabel}
                        </span>
                      ) : null}
                    </td>
                    <td className="p-3 align-top space-y-1">
                      <p className="text-foreground">{c.meaning}</p>
                      {c.paraphrases ? (
                        <p className="text-xs text-sky-700 dark:text-sky-300">
                          <b>Paraphrase:</b> {c.paraphrases}
                        </p>
                      ) : null}
                      {!c.paraphrases && c.synonyms && c.synonyms.length > 0 ? (
                        <p className="text-xs text-sky-700 dark:text-sky-300">
                          <b>≈</b> {c.synonyms.slice(0, 4).map((s) => s.term).join(" · ")}
                        </p>
                      ) : null}
                      {c.antonyms && c.antonyms.length > 0 ? (
                        <p className="text-xs text-rose-700 dark:text-rose-300">
                          <b>≠</b> {c.antonyms.slice(0, 4).join(" · ")}
                        </p>
                      ) : null}
                      {c.collocations ? (
                        <p className="text-xs italic text-muted-foreground">
                          {c.collocations}
                        </p>
                      ) : null}
                      {c.example ? (
                        <div className="text-xs text-muted-foreground">
                          <ExampleLines example={c.example} label="Vd:" />
                        </div>
                      ) : null}
                    </td>
                    <td className="p-3 align-top text-right">
                      <div className="inline-flex flex-wrap justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => speakEnglish(c.term, 1.0)}
                          className="btn btn-sm btn-white"
                          title="Phát âm chuẩn"
                        >
                          🔊
                        </button>
                        <button
                          type="button"
                          onClick={() => setDictTerm(c.term)}
                          className="btn btn-sm btn-white text-emerald-700 dark:text-emerald-300"
                          title="Tra từ ngay trên webapp"
                        >
                          Tra từ
                        </button>
                        <button
                          type="button"
                          onClick={() => openDictTab(longmanUrl(c.term))}
                          className="btn btn-sm btn-white"
                          title="Tra Longman Dictionary (1 tab)"
                        >
                          Longman
                        </button>
                        <button
                          type="button"
                          onClick={() => openDictTab(oxfordUrl(c.term))}
                          className="btn btn-sm btn-white"
                          title="Tra Oxford Learner's Dictionary (1 tab)"
                        >
                          Oxford
                        </button>
                        {c.context ? (
                          <button
                            type="button"
                            onClick={() => setContextCard(c)}
                            className="btn btn-sm btn-white text-sky-700 dark:text-sky-300"
                          >
                            Ngữ cảnh
                          </button>
                        ) : null}
                        <VocabStatusBadge status={st} className="py-1" />
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : mode === "flashcard" && current ? (
        <div className="mx-auto max-w-3xl space-y-3">
          <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
            <span className="min-w-0 truncate">
              {scope === "today" ? "Hôm nay" : "Thẻ"} {safeIdx + 1}/{queue.length} ·{" "}
              {current.groupLabel ?? "Từ vựng"}
            </span>
            <div className="flex shrink-0 gap-1">
              <button
                type="button"
                onClick={toggleAutoSpeak}
                aria-pressed={autoSpeak}
                title={autoSpeak ? "Đang tự đọc khi sang từ mới – bấm để tắt" : "Bấm để tự đọc khi sang từ mới"}
                className={`btn btn-sm ${
                  autoSpeak
                    ? "border-2 border-b-[3px] border-sky-300 bg-sky-50 text-sky-800 hover:bg-sky-100 dark:border-sky-600 dark:bg-sky-950/70 dark:text-sky-200 dark:hover:bg-sky-900/80"
                    : "btn-white text-slate-500 dark:text-slate-300"
                }`}
              >
                {autoSpeak ? "🔊" : "🔇"}<span className="hidden sm:inline"> Tự đọc</span>
              </button>
              <button
                type="button"
                disabled={safeIdx === 0}
                onClick={() => {
                  setFlipped(false);
                  setIndex((v) => Math.max(0, v - 1));
                }}
                className="btn btn-sm btn-white disabled:opacity-40"
              >
                ‹ Trước
              </button>
              <button
                type="button"
                disabled={safeIdx >= queue.length - 1}
                onClick={() => {
                  setFlipped(false);
                  setIndex((v) => Math.min(queue.length - 1, v + 1));
                }}
                className="btn btn-sm btn-white disabled:opacity-40"
              >
                Sau ›
              </button>
            </div>
          </div>

          {/* Thẻ Flashcard */}
          <div className="overflow-hidden card">
            {/* Dải trên: Ngữ âm + Từ loại nổi bật ở trung tâm */}
            <div
              role="button"
              tabIndex={0}
              aria-label={flipped ? "Ẩn nghĩa" : "Lật thẻ xem nghĩa"}
              aria-expanded={flipped}
              onClick={() => setFlipped((f) => !f)}
              className="cursor-pointer select-none px-3.5 pb-3.5 pt-3 text-center transition hover:bg-orange-50/40 dark:hover:bg-slate-800/40 sm:px-8 sm:pb-6 sm:pt-8"
            >
              <h4 className="mt-1 font-display text-2xl font-extrabold leading-tight tracking-tight text-foreground sm:text-4xl">
                {current.term}
              </h4>
              <div className="mt-3 flex flex-wrap items-center justify-center gap-2 text-sm">
                {current.ipa ? (
                  <span className="ipa rounded-lg border-2 border-sky-200 bg-sky-50 px-2.5 py-0.5 text-base text-slate-800 dark:border-sky-700/70 dark:bg-sky-950/70 dark:text-sky-100 sm:text-xl">
                    {current.ipa}
                  </span>
                ) : null}
                {current.pos ? (
                  <span className="rounded bg-secondary px-2 py-0.5 text-xs font-semibold text-secondary-foreground">
                    {current.pos}
                  </span>
                ) : null}
                {/* Nghe đặt cạnh phiên âm; stopPropagation để bấm nghe không lật thẻ */}
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    speakEnglish(current.term, 1.0);
                  }}
                  className="btn btn-sm border-2 border-b-[3px] border-sky-300 bg-sky-50 px-2.5 text-sky-800 hover:bg-sky-100 dark:border-sky-600 dark:bg-sky-950/70 dark:text-sky-200 dark:hover:bg-sky-900/80"
                  title="Đọc (Space)"
                  aria-label="Đọc"
                >
                  🔊<span className="hidden sm:inline"> Đọc</span>
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    speakEnglish(current.term, 0.8);
                  }}
                  className="btn btn-sm border-2 border-b-[3px] border-teal-300 bg-teal-50 px-2.5 text-teal-800 hover:bg-teal-100 dark:border-teal-600 dark:bg-teal-950/70 dark:text-teal-200 dark:hover:bg-teal-900/80"
                  title="Đọc chậm (Shift + Space)"
                  aria-label="Đọc chậm"
                >
                  🐢<span className="hidden sm:inline"> Chậm</span>
                </button>
              </div>

              {flipped ? (
                <div className="animate-pop mt-4 space-y-2.5 border-t-2 border-dashed border-orange-100 pt-3 text-left sm:mt-5 sm:pt-4">
                  <div className="space-y-1 text-[15px] font-semibold text-foreground sm:text-base">
                    {current.meaning
                      .split(/\s*;\s+/)
                      .map((s) => s.trim())
                      .filter(Boolean)
                      .map((part, i) => (
                        <p key={i}>{i === 0 ? part : `- ${part}`}</p>
                      ))}
                  </div>
                  {current.collocations ? (
                    <CollocationChips text={current.collocations} term={current.term} />
                  ) : null}
                  {current.example ? (
                    <div className="rounded-lg border border-border/70 bg-background p-2.5 text-sm text-muted-foreground sm:p-3">
                      <ExampleLines example={current.example} term={current.term} />
                    </div>
                  ) : null}
                  {current.synonyms && current.synonyms.length > 0 ? (
                    <SynonymList synonyms={current.synonyms} />
                  ) : current.paraphrases ? (
                    <div className="rounded-lg border border-sky-200 bg-sky-50/80 p-2.5 text-sm text-sky-900 dark:border-sky-800 dark:bg-sky-950/40 dark:text-sky-100 sm:p-3">
                      <b>Paraphrase ETS:</b> {current.paraphrases}
                    </div>
                  ) : null}
                  {current.antonyms && current.antonyms.length > 0 ? (
                    <AntonymList antonyms={current.antonyms} />
                  ) : null}
                </div>
              ) : (
                <p className="mt-5 text-xs font-medium text-slate-500 dark:text-slate-300 sm:text-sm">
                  Nhấn vào thẻ hoặc phím <kbd className="rounded border border-orange-200 bg-white px-1.5 py-0.5 text-[11px] font-bold text-slate-700 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100">Enter</kbd> để xem nghĩa
                </p>
              )}
            </div>

            {/* Thanh dưới thẻ – 1 dòng: cụm Tra cứu (+ chọn từ khóa nếu là cụm collocation) */}
            <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1.5 border-t-2 border-dashed border-orange-100 bg-orange-50/50 px-2.5 py-2.5 dark:border-slate-700 dark:bg-slate-800/70 sm:px-6 sm:py-3">
              {(() => {
                const kws = extractLookupKeywords(current.term);
                const activeKw =
                  selectedKw && kws.includes(selectedKw)
                    ? selectedKw
                    : kws.length > 1
                    ? (kws[kws.length - 1] ?? current.term)
                    : current.term;
                return (
                  <>
                    {kws.length > 1 ? (
                      <div className="flex flex-wrap items-center justify-center gap-1 text-xs">
                        <span className="font-semibold text-slate-500 dark:text-slate-300">
                          Từ khóa:
                        </span>
                        {kws.map((kw) => (
                          <button
                            key={kw}
                            type="button"
                            onClick={() => setSelectedKw(kw)}
                            className={`rounded-md border px-2 py-0.5 font-semibold transition ${
                              activeKw === kw
                                ? "border-sky-600 bg-sky-600 text-white"
                                : "border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                            }`}
                          >
                            {kw}
                          </button>
                        ))}
                      </div>
                    ) : null}
                    <div className="flex flex-wrap items-center justify-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setDictTerm(current.term)}
                        title="Tra từ ngay trên webapp (bấm Back để quay lại)"
                        className="btn btn-sm border-2 border-b-[3px] border-emerald-300 bg-emerald-50 px-2.5 text-emerald-800 hover:bg-emerald-100 dark:border-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-200 dark:hover:bg-emerald-900/80"
                      >
                        Tra từ
                      </button>
                      <button
                        type="button"
                        onClick={() => openDictTab(longmanUrl(activeKw))}
                        title={`Tra "${activeKw}" trên Longman (Ctrl + Space)`}
                        className="btn btn-sm border-2 border-b-[3px] border-sky-300 bg-sky-50 px-2.5 text-sky-800 hover:bg-sky-100 dark:border-sky-700 dark:bg-sky-950/70 dark:text-sky-200 dark:hover:bg-sky-900/80"
                      >
                        Longman{kws.length > 1 ? <span className="hidden sm:inline"> ({activeKw})</span> : null}
                      </button>
                      <button
                        type="button"
                        onClick={() => openDictTab(oxfordUrl(activeKw))}
                        title={`Tra "${activeKw}" trên Oxford (Ctrl + Enter)`}
                        className="btn btn-sm border-2 border-b-[3px] border-blue-300 bg-blue-50 px-2.5 text-blue-800 hover:bg-blue-100 dark:border-blue-700 dark:bg-blue-950/70 dark:text-blue-200 dark:hover:bg-blue-900/80"
                      >
                        Oxford{kws.length > 1 ? <span className="hidden sm:inline"> ({activeKw})</span> : null}
                      </button>
                      {current.context ? (
                        <button
                          type="button"
                          onClick={() => setContextCard(current)}
                          className="btn btn-sm border-2 border-b-[3px] border-amber-300 bg-amber-50 px-2.5 text-amber-900 hover:bg-amber-100 dark:border-amber-700 dark:bg-amber-950/60 dark:text-amber-200 dark:hover:bg-amber-900/70"
                        >
                          <span className="hidden sm:inline">📖 </span>Ngữ cảnh
                        </button>
                      ) : null}
                    </div>
                  </>
                );
              })()}
            </div>
          </div>

          {flipped ? (
            <div className="sticky bottom-2 z-20 rounded-2xl border-2 border-orange-200/90 bg-white/95 p-2 shadow-lg backdrop-blur dark:border-slate-700 dark:bg-slate-900/95 sm:static sm:rounded-3xl sm:border-2 sm:border-white sm:bg-card sm:p-4 sm:shadow-[0_12px_30px_-18px_rgba(234,88,12,0.45)] sm:backdrop-blur-none dark:sm:border-slate-700">
              <p className="mb-1 text-center text-[11px] text-muted-foreground sm:mb-1.5">
                Bạn nhớ từ này thế nào? Số bên dưới = lần ôn tới
                <span className="hidden lg:inline"> · Enter = 4·Dễ</span>
              </p>
              <div className="grid grid-cols-4 gap-1.5 sm:gap-2">
                {(
                  [
                    [1, "Quên", "border-rose-400 bg-rose-50 text-rose-800 hover:bg-rose-100 dark:bg-rose-950/40 dark:text-rose-200"],
                    [2, "Khó", "border-amber-400 bg-amber-50 text-amber-800 hover:bg-amber-100 dark:bg-amber-950/40 dark:text-amber-200"],
                    [3, "Nhớ", "border-sky-400 bg-sky-50 text-sky-800 hover:bg-sky-100 dark:bg-sky-950/40 dark:text-sky-200"],
                    [4, "Dễ", "border-emerald-400 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 dark:bg-emerald-950/40 dark:text-emerald-200"],
                  ] as const
                ).map(([rating, label, cls]) => (
                  <button
                    key={rating}
                    type="button"
                    onClick={() => handleRate(rating)}
                    title={rating === 4 ? "Phím 4 hoặc Enter" : `Phím ${rating}`}
                    className={`rounded-xl border-2 border-b-4 px-1 py-1.5 text-center transition active:translate-y-[2px] active:border-b-2 sm:rounded-2xl sm:p-2.5 ${cls}`}
                  >
                    <div className="text-[13px] font-extrabold leading-tight sm:text-sm">
                      <span className="opacity-60">{rating}·</span>
                      {label}
                    </div>
                    <div className="text-[11px] font-semibold opacity-80">{previewVocabInterval(store.vocab[current.id], rating)}</div>
                  </button>
                ))}
              </div>
            </div>
          ) : null}
          <div className="hidden items-center justify-center gap-x-3 whitespace-nowrap text-xs text-slate-600 dark:text-slate-300 lg:flex">
            {VOCAB_SHORTCUTS.map(([k, label]) => (
              <span key={k} className="inline-flex items-center gap-1">
                <kbd className="rounded border border-orange-200 bg-white px-1.5 py-0.5 font-sans text-[10px] font-bold text-slate-700 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100">
                  {k}
                </kbd>
                {label}
              </span>
            ))}
          </div>
        </div>
      ) : current ? (
        /* Trắc nghiệm Paraphrase / Nghĩa 5 giây */
        <div className="mx-auto max-w-3xl card p-3 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-2.5 text-xs text-muted-foreground sm:pb-3">
            <span>
              Câu {safeIdx + 1}/{queue.length}
              <span className="hidden lg:inline"> · 1–4 / A–D chọn · Space đọc · Enter câu tiếp · Ctrl+Space Longman · Ctrl+Enter Oxford</span>
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => speakEnglish(current.term, 1.0)}
                className="btn btn-sm btn-white"
              >
                🔊 Nghe
              </button>
              <a
                href={longmanUrl(current.term)}
                target="_blank"
                rel="noopener noreferrer"
                className="text-primary hover:underline"
              >
                Longman
              </a>
              <a
                href={oxfordUrl(current.term)}
                target="_blank"
                rel="noopener noreferrer"
                className="text-primary hover:underline"
              >
                Oxford
              </a>
            </div>
          </div>

          <div className="mt-4">
            <p className="text-xs text-muted-foreground">Chọn nghĩa / cách diễn đạt tương đương của:</p>
            <h4 className="mt-1 font-display text-xl font-extrabold leading-tight text-foreground sm:text-2xl">
              {current.term}{" "}
              {current.ipa ? (
                <span className="ipa text-base font-normal text-sky-800 dark:text-sky-300">{current.ipa}</span>
              ) : null}
            </h4>
          </div>

          <div className="mt-4 grid gap-2.5">
            {quizOptions.map((o) => {
              const cls = quizPicked
                ? o.isCorrect
                  ? "border-emerald-500 bg-emerald-50 text-emerald-900 dark:bg-emerald-950/35 dark:text-emerald-200"
                  : o.key === quizPicked
                  ? "border-rose-400 bg-rose-50 text-rose-900 dark:bg-rose-950/35 dark:text-rose-200"
                  : "border-border opacity-60"
                : "border-orange-100 bg-white hover:border-sky-400 hover:bg-sky-50/60 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-100 dark:hover:border-sky-400 dark:hover:bg-sky-950/50";
              return (
                <button
                  key={o.key}
                  type="button"
                  disabled={!!quizPicked}
                  onClick={() => {
                    setQuizPicked(o.key);
                    review(current, o.isCorrect ? 3 : 1);
                  }}
                  className={`rounded-2xl border-2 border-b-4 px-3.5 py-2.5 text-left text-sm transition ${cls}`}
                >
                  <span className="font-bold">({o.key})</span> {o.text}
                </button>
              );
            })}
          </div>

          {quizPicked ? (
            <div className="mt-4 space-y-2 rounded-lg bg-muted p-3.5 text-sm">
              <p>
                <b>Nghĩa:</b> {current.meaning}
              </p>
              {current.collocations ? (
                <p>
                  <b>Collocations:</b> <span className="italic">{current.collocations}</span>
                </p>
              ) : null}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                {current.context ? (
                  <button
                    type="button"
                    onClick={() => setContextCard(current)}
                    className="btn btn-sm btn-white text-sky-700 dark:text-sky-300"
                  >
                    📖 Xem ngữ cảnh ({current.context.lessonTitle})
                  </button>
                ) : (
                  <span />
                )}
                <button
                  type="button"
                  onClick={goNext}
                  className="btn btn-sm btn-indigo"
                >
                  Từ tiếp theo (Enter) →
                </button>
              </div>
            </div>
          ) : null}
        </div>
      ) : null}

      {/* Modal xem nhanh ngữ cảnh (B2) + nút Mở thẳng Bài N */}
      {contextCard?.context ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`Ngữ cảnh ${contextCard.term}`}
          onClick={() => setContextCard(null)}
        >
          <div
            className="flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden card shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-3 sm:px-5">
              <div className="min-w-0">
                <h4 className="truncate font-display text-base font-extrabold text-foreground">
                  📖 Ngữ cảnh: {contextCard.term}
                </h4>
                <p className="truncate text-xs text-muted-foreground">
                  {contextCard.context.lessonTitle}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                {contextCard.context.snippetVi ? (
                  <button
                    type="button"
                    onClick={() => setShowContextVi((v) => !v)}
                    className="btn btn-sm btn-soft-teal"
                  >
                    {showContextVi ? "Ẩn dịch" : "Hiện dịch"}
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={() => setContextCard(null)}
                  className="btn btn-sm btn-white"
                >
                  ✕ Đóng
                </button>
              </div>
            </div>
            <div
              ref={contextBodyRef}
              className="flex-1 space-y-3 overflow-y-auto scroll-py-4 p-3.5 text-[15px] leading-relaxed sm:p-5 sm:text-base"
            >
              <div className="space-y-2 rounded-xl border border-border bg-background p-3.5 sm:p-4">
                {contextCard.context.snippetEn
                  .split(/\n+/)
                  .map((line) => line.trim())
                  .filter(Boolean)
                  .map((line, i) => (
                    <p key={i} className="text-foreground">
                      <HighlightText text={line} query={contextCard.term} />
                    </p>
                  ))}
              </div>
              {showContextVi && contextCard.context.snippetVi ? (
                <div className="space-y-2 rounded-xl border border-teal-200/80 bg-teal-50/40 p-3.5 text-sm leading-relaxed text-slate-700 dark:border-teal-800/60 dark:bg-teal-950/25 dark:text-slate-200 sm:p-4">
                  <p className="text-[11px] font-bold uppercase tracking-wide text-teal-800 dark:text-teal-300">
                    Bản dịch đối chiếu
                  </p>
                  {contextCard.context.snippetVi
                    .split(/\n+/)
                    .map((line) => line.trim())
                    .filter(Boolean)
                    .map((line, i) => (
                      <p key={i}>{line}</p>
                    ))}
                </div>
              ) : null}
            </div>
            <div className="flex flex-wrap items-center justify-end gap-2 border-t border-border bg-muted/30 px-4 py-2.5 sm:px-5 sm:py-3">
              <button
                type="button"
                onClick={() => setContextCard(null)}
                className="btn btn-sm btn-white"
              >
                Đóng để ôn tiếp
              </button>
              <Link
                to="/chuyen-de/$slug"
                params={{ slug: contextCard.context.slug }}
                search={{
                  tab: "practice",
                  lesson: contextCard.context.lessonIdx,
                  highlight: cleanTermForLookup(contextCard.term),
                }}
                onClick={() => setContextCard(null)}
                className="btn btn-sm btn-indigo"
              >
                Mở thẳng Bài {contextCard.context.lessonIdx + 1} →
              </Link>
            </div>
          </div>
        </div>
      ) : null}
      {dictTerm ? (
        <DictionaryModal term={dictTerm} onClose={() => setDictTerm(null)} />
      ) : null}
    </div>
  );
}
