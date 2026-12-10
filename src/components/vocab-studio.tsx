import { Link } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import { cleanTermForLookup, longmanUrl, oxfordUrl, speakEnglish } from "@/lib/dictionary";
import { optionKey, typingTarget } from "@/lib/keys";
import { isVocabDue, recordVocabReview, useProgress } from "@/lib/progress";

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
  context?: VocabContextRef;
}

interface VocabStudioProps {
  title: string;
  cards: VocabCardData[];
  defaultMode?: "flashcard" | "quiz" | "table";
  emptyMessage?: string;
}

/** Tô sáng (highlight) từ khóa trong đoạn văn bằng thẻ <mark>. */
export function HighlightText({ text, query }: { text: string; query: string }) {
  const clean = cleanTermForLookup(query);
  if (!clean) return <>{text}</>;
  const escaped = clean.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const parts = text.split(new RegExp(`(${escaped})`, "gi"));
  return (
    <>
      {parts.map((part, i) =>
        part.toLowerCase() === clean.toLowerCase() ? (
          <mark key={i} className="rounded bg-amber-300/80 px-1 text-foreground">
            {part}
          </mark>
        ) : (
          <span key={i}>{part}</span>
        )
      )}
    </>
  );
}

export function VocabStudio({
  title,
  cards,
  defaultMode = "flashcard",
  emptyMessage = "Chưa có từ vựng nào trong phạm vi đã chọn.",
}: VocabStudioProps) {
  const store = useProgress();
  const [mode, setMode] = useState<"flashcard" | "quiz" | "table">(defaultMode);
  const [onlyDue, setOnlyDue] = useState(false);
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [contextCard, setContextCard] = useState<VocabCardData | null>(null);

  // Quiz state
  const [quizPicked, setQuizPicked] = useState<string | null>(null);

  const dueCount = useMemo(
    () => cards.filter((c) => isVocabDue(store.vocab[c.id])).length,
    [cards, store.vocab]
  );
  const masteredCount = useMemo(
    () => cards.filter((c) => (store.vocab[c.id]?.reps ?? 0) >= 2 && !isVocabDue(store.vocab[c.id])).length,
    [cards, store.vocab]
  );

  const activeCards = useMemo(() => {
    const list = onlyDue ? cards.filter((c) => isVocabDue(store.vocab[c.id])) : cards;
    return list;
  }, [cards, onlyDue, store.vocab]);

  const safeIdx = activeCards.length > 0 ? Math.min(index, activeCards.length - 1) : 0;
  const current = activeCards[safeIdx];

  useEffect(() => {
    setIndex(0);
    setFlipped(false);
    setQuizPicked(null);
  }, [cards, onlyDue]);

  const handleRate = useCallback(
    (rating: 1 | 2 | 3 | 4) => {
      if (!current) return;
      recordVocabReview(current.id, rating);
      setFlipped(false);
      setQuizPicked(null);
      if (safeIdx < activeCards.length - 1) {
        setIndex(safeIdx + 1);
      } else {
        setIndex(0);
      }
    },
    [current, safeIdx, activeCards.length]
  );

  // Tạo 4 lựa chọn cho Trắc nghiệm 5 giây
  const quizOptions = useMemo(() => {
    if (!current || cards.length < 2) return [];
    const targetText =
      current.paraphrases || current.collocations || current.meaning || current.term;
    const pool = cards
      .filter((c) => c.id !== current.id)
      .map((c) => c.paraphrases || c.collocations || c.meaning || c.term)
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

  // Phím tắt: Space lật thẻ, 1-4 chấm SM-2 hoặc chọn đáp án quiz, ← → chuyển thẻ
  useEffect(() => {
    if (mode === "table" || contextCard || !current) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (typingTarget(e.target) || e.ctrlKey || e.metaKey || e.altKey) return;

      if (mode === "flashcard") {
        if (e.code === "Space") {
          e.preventDefault();
          setFlipped((f) => !f);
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
          setIndex((v) => Math.min(activeCards.length - 1, v + 1));
        }
      } else if (mode === "quiz" && quizOptions.length > 0) {
        const optIdx = optionKey(e.key, quizOptions.length);
        const opt = optIdx >= 0 ? quizOptions[optIdx] : undefined;
        if (opt && !quizPicked) {
          e.preventDefault();
          setQuizPicked(opt.key);
          recordVocabReview(current.id, opt.isCorrect ? 3 : 1);
          return;
        }
        if (e.key === "Enter" && quizPicked) {
          e.preventDefault();
          setQuizPicked(null);
          setIndex((v) => (v < activeCards.length - 1 ? v + 1 : 0));
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mode, contextCard, current, flipped, activeCards.length, handleRate, quizOptions, quizPicked]);

  return (
    <div className="space-y-4">
      {/* Thanh điều khiển chế độ & thống kê */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card p-3.5 shadow-sm">
        <div>
          <h3 className="font-display text-base font-extrabold sm:text-lg">{title}</h3>
          <p className="text-xs text-muted-foreground">
            Tổng {cards.length} từ ·{" "}
            <span className="font-semibold text-amber-600 dark:text-amber-400">
              {dueCount} từ cần ôn
            </span>{" "}
            ·{" "}
            <span className="font-semibold text-emerald-600 dark:text-emerald-400">
              {masteredCount} đã vững
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setOnlyDue((v) => !v)}
            className={`rounded-md border px-2.5 py-1.5 text-xs font-semibold transition ${
              onlyDue
                ? "border-amber-500 bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-200"
                : "border-border bg-background hover:bg-secondary"
            }`}
          >
            {onlyDue ? `Đang lọc: Cần ôn (${dueCount})` : `Chỉ ôn từ đến hạn (${dueCount})`}
          </button>

          <div className="grid w-full grid-cols-3 rounded-lg border border-border bg-secondary/60 p-0.5 text-[11px] sm:w-auto sm:text-xs">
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
                className={`whitespace-nowrap rounded-md px-2.5 py-1.5 font-semibold transition ${
                  mode === k
                    ? "bg-primary text-primary-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {activeCards.length === 0 ? (
        <div className="rounded-xl border border-emerald-300 bg-emerald-50/70 p-8 text-center dark:border-emerald-900 dark:bg-emerald-950/25">
          <p className="font-display text-lg font-extrabold text-emerald-700 dark:text-emerald-300">
            {onlyDue ? "✅ Bạn đã ôn hết các từ đến hạn!" : emptyMessage}
          </p>
          {onlyDue && cards.length > 0 ? (
            <button
              type="button"
              onClick={() => setOnlyDue(false)}
              className="mt-3 rounded-md border border-border bg-background px-3 py-1.5 text-xs font-semibold hover:bg-secondary"
            >
              Xem toàn bộ {cards.length} từ
            </button>
          ) : null}
        </div>
      ) : mode === "table" ? (
        <div className="overflow-x-auto rounded-xl border border-border bg-card shadow-sm">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-border bg-muted/50 text-xs uppercase tracking-wider text-muted-foreground">
                <th className="p-3">Thuật ngữ & IPA</th>
                <th className="p-3">Nghĩa & Collocations / Paraphrase</th>
                <th className="p-3 text-right">Nghe & Tra từ điển</th>
              </tr>
            </thead>
            <tbody>
              {activeCards.map((c) => {
                const rec = store.vocab[c.id];
                const due = isVocabDue(rec);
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
                        <div className="font-mono text-xs text-primary">{c.ipa}</div>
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
                      {c.collocations ? (
                        <p className="text-xs italic text-muted-foreground">
                          {c.collocations}
                        </p>
                      ) : null}
                      {c.example ? (
                        <p className="text-xs text-muted-foreground">Vd: {c.example}</p>
                      ) : null}
                    </td>
                    <td className="p-3 align-top text-right">
                      <div className="inline-flex flex-wrap justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => speakEnglish(c.term, 1.0)}
                          className="rounded border border-border bg-background px-2 py-1 text-xs hover:bg-secondary"
                          title="Phát âm chuẩn"
                        >
                          🔊
                        </button>
                        <a
                          href={longmanUrl(c.term)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="rounded border border-border bg-background px-2 py-1 text-xs font-medium hover:bg-secondary"
                          title="Tra Longman Dictionary"
                        >
                          Longman
                        </a>
                        <a
                          href={oxfordUrl(c.term)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="rounded border border-border bg-background px-2 py-1 text-xs font-medium hover:bg-secondary"
                          title="Tra Oxford Learner's Dictionary"
                        >
                          Oxford
                        </a>
                        {c.context ? (
                          <button
                            type="button"
                            onClick={() => setContextCard(c)}
                            className="rounded border border-primary/40 bg-primary/10 px-2 py-1 text-xs font-semibold text-primary hover:bg-primary hover:text-primary-foreground"
                          >
                            Ngữ cảnh
                          </button>
                        ) : null}
                        <span
                          className={`rounded px-1.5 py-1 text-[10px] font-bold ${
                            !rec
                              ? "bg-muted text-muted-foreground"
                              : due
                              ? "bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-200"
                              : "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300"
                          }`}
                        >
                          {!rec ? "Mới" : due ? "Cần ôn" : `${rec.intervalDays}d`}
                        </span>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : mode === "flashcard" && current ? (
        <div className="mx-auto max-w-2xl space-y-4">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>
              Thẻ {safeIdx + 1}/{activeCards.length} ·{" "}
              {current.groupLabel ?? "Từ vựng"}
            </span>
            <div className="flex gap-1">
              <button
                type="button"
                disabled={safeIdx === 0}
                onClick={() => {
                  setFlipped(false);
                  setIndex((v) => Math.max(0, v - 1));
                }}
                className="rounded border border-border px-2.5 py-1 font-semibold disabled:opacity-40"
              >
                ‹ Trước
              </button>
              <button
                type="button"
                disabled={safeIdx >= activeCards.length - 1}
                onClick={() => {
                  setFlipped(false);
                  setIndex((v) => Math.min(activeCards.length - 1, v + 1));
                }}
                className="rounded border border-border px-2.5 py-1 font-semibold disabled:opacity-40"
              >
                Sau ›
              </button>
            </div>
          </div>

          {/* Thẻ Flashcard */}
          <div className="overflow-hidden rounded-2xl border-2 border-border bg-card shadow-md">
            {/* Dải trên: Ngữ âm + Từ loại nổi bật ở trung tâm */}
            <div
              role="button"
              tabIndex={0}
              onClick={() => setFlipped((f) => !f)}
              onKeyDown={(e) => {
                if (e.key === "Enter") setFlipped((f) => !f);
              }}
              className="cursor-pointer select-none px-5 pb-6 pt-6 text-center transition hover:bg-muted/20 sm:px-8 sm:pt-8"
            >
              {current.groupLabel ? (
                <span className="inline-block rounded-full bg-primary/10 px-3 py-0.5 text-[11px] font-bold text-primary">
                  {current.groupLabel}
                </span>
              ) : null}

              <h4 className="mt-3 font-display text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl">
                {current.term}
              </h4>
              <div className="mt-2 flex flex-wrap items-center justify-center gap-2 text-sm">
                {current.ipa ? (
                  <span className="rounded bg-sky-50 px-2 py-0.5 font-mono text-sky-700 dark:bg-sky-950/40 dark:text-sky-300">
                    {current.ipa}
                  </span>
                ) : null}
                {current.pos ? (
                  <span className="rounded bg-secondary px-2 py-0.5 text-xs font-semibold text-secondary-foreground">
                    {current.pos}
                  </span>
                ) : null}
              </div>

              {!flipped ? (
                <div className="mt-6">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/30 bg-primary/5 px-4 py-1.5 text-xs font-semibold text-primary">
                    👁 Chạm thẻ hoặc bấm Space để xem nghĩa
                  </span>
                </div>
              ) : (
                <div className="mt-6 space-y-2.5 border-t border-border pt-5 text-left">
                  <p className="text-base font-bold text-foreground">{current.meaning}</p>
                  {current.paraphrases ? (
                    <div className="rounded-lg border border-sky-200 bg-sky-50/80 p-3 text-sm text-sky-900 dark:border-sky-900 dark:bg-sky-950/30 dark:text-sky-200">
                      <b>Paraphrase ETS:</b> {current.paraphrases}
                    </div>
                  ) : null}
                  {current.collocations ? (
                    <div className="rounded-lg border border-border bg-muted/60 p-3 text-sm">
                      <b>Collocations:</b> <span className="italic">{current.collocations}</span>
                    </div>
                  ) : null}
                  {current.example ? (
                    <div className="rounded-lg border border-border/70 bg-background p-3 text-sm text-muted-foreground">
                      <b>Ví dụ:</b> {current.example}
                    </div>
                  ) : null}
                </div>
              )}
            </div>

            {/* Thanh công cụ dưới thẻ: Tách rõ cụm Nghe (trái) và Tra cứu (phải) */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border bg-muted/35 px-4 py-2.5 sm:px-6">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => speakEnglish(current.term, 1.0)}
                  className="whitespace-nowrap rounded-md border border-sky-300 bg-sky-50 px-2.5 py-1 text-xs font-semibold text-sky-800 transition hover:bg-sky-100 dark:border-sky-800 dark:bg-sky-950/50 dark:text-sky-200"
                >
                  🔊 Đọc
                </button>
                <button
                  type="button"
                  onClick={() => speakEnglish(current.term, 0.8)}
                  className="whitespace-nowrap rounded-md border border-teal-300 bg-teal-50 px-2.5 py-1 text-xs font-semibold text-teal-800 transition hover:bg-teal-100 dark:border-teal-800 dark:bg-teal-950/50 dark:text-teal-200"
                >
                  🐢 Chậm
                </button>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <a
                  href={longmanUrl(current.term)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="whitespace-nowrap rounded-md border border-indigo-300 bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-800 transition hover:bg-indigo-100 dark:border-indigo-800 dark:bg-indigo-950/50 dark:text-indigo-200"
                >
                  📖 Longman
                </a>
                <a
                  href={oxfordUrl(current.term)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="whitespace-nowrap rounded-md border border-blue-300 bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-800 transition hover:bg-blue-100 dark:border-blue-800 dark:bg-blue-950/50 dark:text-blue-200"
                >
                  📘 Oxford
                </a>
                {current.context ? (
                  <button
                    type="button"
                    onClick={() => setContextCard(current)}
                    className="whitespace-nowrap rounded-md border border-amber-400 bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-900 transition hover:bg-amber-100 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-200"
                  >
                    📖 Ngữ cảnh
                  </button>
                ) : null}
              </div>
            </div>

            {flipped ? (
              <div className="grid grid-cols-2 gap-2 border-t border-border bg-card p-4 sm:grid-cols-4">
                {(
                  [
                    [1, "1 · Quên", "Ôn lại ngay", "border-rose-400 bg-rose-50 text-rose-800 hover:bg-rose-100 dark:bg-rose-950/40 dark:text-rose-200"],
                    [2, "2 · Khó", "1 ngày", "border-amber-400 bg-amber-50 text-amber-800 hover:bg-amber-100 dark:bg-amber-950/40 dark:text-amber-200"],
                    [3, "3 · Nhớ", "3–6 ngày", "border-sky-400 bg-sky-50 text-sky-800 hover:bg-sky-100 dark:bg-sky-950/40 dark:text-sky-200"],
                    [4, "4 · Dễ", "15+ ngày", "border-emerald-400 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 dark:bg-emerald-950/40 dark:text-emerald-200"],
                  ] as const
                ).map(([rating, label, sub, cls]) => (
                  <button
                    key={rating}
                    type="button"
                    onClick={() => handleRate(rating)}
                    className={`rounded-lg border p-2.5 text-center transition ${cls}`}
                  >
                    <div className="text-xs font-extrabold">{label}</div>
                    <div className="text-[11px] opacity-80">{sub}</div>
                  </button>
                ))}
              </div>
            ) : null}
          </div>
        </div>
      ) : current ? (
        /* Trắc nghiệm Paraphrase / Nghĩa 5 giây */
        <div className="mx-auto max-w-2xl rounded-2xl border border-border bg-card p-6 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3 text-xs text-muted-foreground">
            <span>
              Câu {safeIdx + 1}/{activeCards.length} · Phím tắt 1–4 / A–D, Enter sang câu tiếp
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => speakEnglish(current.term, 1.0)}
                className="rounded border border-border px-2 py-0.5 hover:bg-secondary"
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
            <p className="text-xs uppercase tracking-wider text-muted-foreground">
              Chọn diễn đạt tương đương / nghĩa phù hợp nhất của:
            </p>
            <h4 className="mt-1 font-display text-2xl font-extrabold text-foreground">
              {current.term}{" "}
              {current.ipa ? (
                <span className="font-mono text-sm font-normal text-primary">{current.ipa}</span>
              ) : null}
            </h4>
          </div>

          <div className="mt-4 grid gap-2">
            {quizOptions.map((o) => {
              const cls = quizPicked
                ? o.isCorrect
                  ? "border-emerald-500 bg-emerald-50 text-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-200"
                  : o.key === quizPicked
                  ? "border-rose-400 bg-rose-50 text-rose-900 dark:bg-rose-950/30 dark:text-rose-200"
                  : "border-border opacity-60"
                : "border-border hover:border-primary/60 hover:bg-secondary/60";
              return (
                <button
                  key={o.key}
                  type="button"
                  disabled={!!quizPicked}
                  onClick={() => {
                    setQuizPicked(o.key);
                    recordVocabReview(current.id, o.isCorrect ? 3 : 1);
                  }}
                  className={`rounded-lg border px-3.5 py-2.5 text-left text-sm transition ${cls}`}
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
                    className="rounded-md border border-primary/40 bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary"
                  >
                    📖 Xem ngữ cảnh ({current.context.lessonTitle})
                  </button>
                ) : (
                  <span />
                )}
                <button
                  type="button"
                  onClick={() => {
                    setQuizPicked(null);
                    setIndex((v) => (v < activeCards.length - 1 ? v + 1 : 0));
                  }}
                  className="rounded-md bg-primary px-3.5 py-1.5 text-xs font-semibold text-primary-foreground"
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
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="flex max-h-[85vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-xl">
            <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-3">
              <div className="min-w-0">
                <h4 className="truncate font-display text-base font-extrabold">
                  📖 Ngữ cảnh: {contextCard.term}
                </h4>
                <p className="truncate text-xs text-muted-foreground">
                  {contextCard.context.lessonTitle}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setContextCard(null)}
                className="rounded-md border border-border px-2.5 py-1 text-xs font-semibold hover:bg-secondary"
              >
                ✕ Đóng
              </button>
            </div>
            <div className="flex-1 space-y-4 overflow-y-auto p-5 text-sm leading-relaxed">
              <div className="whitespace-pre-line rounded-lg border border-border bg-background p-4">
                <HighlightText text={contextCard.context.snippetEn} query={contextCard.term} />
              </div>
              {contextCard.context.snippetVi ? (
                <div className="whitespace-pre-line rounded-lg border border-border bg-muted/50 p-4 text-muted-foreground">
                  <p className="mb-1 text-xs font-bold uppercase text-primary">Bản dịch đối chiếu</p>
                  {contextCard.context.snippetVi}
                </div>
              ) : null}
            </div>
            <div className="flex flex-wrap items-center justify-end gap-2 border-t border-border bg-muted/30 px-5 py-3">
              <button
                type="button"
                onClick={() => setContextCard(null)}
                className="rounded-md border border-border bg-background px-3 py-1.5 text-xs font-semibold hover:bg-secondary"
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
                className="rounded-md bg-primary px-3.5 py-1.5 text-xs font-semibold text-primary-foreground hover:bg-primary/90"
              >
                Mở thẳng Bài {contextCard.context.lessonIdx + 1} →
              </Link>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
