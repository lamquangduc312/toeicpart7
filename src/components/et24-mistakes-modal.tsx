import { Link } from "@tanstack/react-router";
import { BookOpen, ChevronDown, ChevronUp } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { DictionaryModal } from "@/components/dictionary-drawer";
import { loadEt24Test } from "@/data/et24";
import { loadEt26Test } from "@/data/et26";
import {
  extractLookupKeywords,
  longmanUrl,
  openDictTab,
  oxfordUrl,
  speakEnglish,
} from "@/lib/dictionary";
import {
  ET24_CATEGORIES,
  type Et24PassageGroup,
  type Et24Question,
  type Et24Test,
} from "@/lib/et24";
import {
  customVocabId,
  saveCustomVocab,
  useProgress,
  type QuestionRecord,
  type TestSeries,
} from "@/lib/progress";

interface Et24MistakesModalProps {
  testId: string;
  series?: TestSeries | undefined;
  testTitle: string;
  records: QuestionRecord[];
  onClose: () => void;
}

/** Cửa sổ toàn màn hình xem lại các câu đã từng sai trong một đề ET24 / ET26. */
export function Et24MistakesModal({
  testId,
  series = "et24",
  testTitle,
  records,
  onClose,
}: Et24MistakesModalProps) {
  const store = useProgress();
  const [test, setTest] = useState<Et24Test | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [openPassages, setOpenPassages] = useState<Record<number, boolean>>({});
  const [dictTerm, setDictTerm] = useState<string | null>(null);
  const [selectedKwByKey, setSelectedKwByKey] = useState<Record<string, string>>({});

  const sortedRecords = useMemo(
    () =>
      [...records].sort(
        (a, b) => Number(a.correct) - Number(b.correct) || Number(a.questionNo) - Number(b.questionNo)
      ),
    [records]
  );
  const stillWrong = useMemo(
    () => sortedRecords.filter((r) => !r.correct),
    [sortedRecords]
  );
  const [filter, setFilter] = useState<"still" | "all">(
    stillWrong.length > 0 ? "still" : "all"
  );
  const list = filter === "still" ? stillWrong : sortedRecords;

  useEffect(() => {
    let active = true;
    const loader = series === "et26" ? loadEt26Test : loadEt24Test;
    loader(testId)
      .then((data) => {
        if (active) setTest(data);
      })
      .catch((e: unknown) => {
        if (active) setErr(e instanceof Error ? e.message : "Không thể tải dữ liệu đề");
      });
    return () => {
      active = false;
    };
  }, [testId, series]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  const questionLookup = useMemo(() => {
    const map = new Map<number, { q: Et24Question; group?: Et24PassageGroup }>();
    if (!test) return map;
    for (const q of test.part5) {
      map.set(q.no, { q });
    }
    for (const g of [...test.part6, ...test.part7]) {
      for (const q of g.questions) {
        map.set(q.no, { q, group: g });
      }
    }
    return map;
  }, [test]);

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-background text-foreground"
      role="dialog"
      aria-modal="true"
      aria-label={`Xem lại câu đã từng sai — ${testTitle}`}
    >
      <div className="border-b border-border bg-card shadow-sm">
        <div className="flex w-full flex-wrap items-center justify-between gap-2.5 px-3 py-2.5 sm:px-5 lg:flex-nowrap">
          <h2 className="min-w-0 truncate font-display text-base font-extrabold text-slate-900 dark:text-white sm:text-lg">
            👀 Câu đã từng sai · {testTitle}
          </h2>
          <div className="flex shrink-0 flex-wrap items-center gap-2 lg:flex-nowrap">
            <button
              type="button"
              onClick={() => setFilter("still")}
              className={`whitespace-nowrap rounded-xl border-2 px-3 py-1.5 text-xs font-semibold transition ${
                filter === "still"
                  ? "border-rose-600 bg-rose-600 text-white"
                  : "border-border bg-background text-foreground hover:bg-secondary"
              }`}
            >
              ❌ Còn sai ({stillWrong.length})
            </button>
            <button
              type="button"
              onClick={() => setFilter("all")}
              className={`whitespace-nowrap rounded-xl border-2 px-3 py-1.5 text-xs font-semibold transition ${
                filter === "all"
                  ? "border-sky-600 bg-sky-600 text-white"
                  : "border-border bg-background text-foreground hover:bg-secondary"
              }`}
            >
              📒 Đã từng sai ({sortedRecords.length})
            </button>
            {stillWrong.length > 0 ? (
              <Link
                to={series === "et26" ? "/et26/$testId" : "/et24/$testId"}
                params={{ testId }}
                search={{ mode: "wrong" }}
                onClick={onClose}
                className="btn btn-sm btn-rose whitespace-nowrap"
              >
                🎯 Làm lại {stillWrong.length} câu còn sai
              </Link>
            ) : null}
            <button
              type="button"
              onClick={onClose}
              className="btn btn-sm btn-white shrink-0 whitespace-nowrap"
            >
              ✕ Đóng (Esc)
            </button>
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto">
        <div className="w-full space-y-4 px-3 py-4 sm:px-5">
          {err ? (
            <div className="card p-6 text-center text-sm font-semibold text-rose-600 dark:text-rose-400">
              {err}
            </div>
          ) : !test ? (
            <div className="card p-8 text-center text-sm text-muted-foreground">
              Đang tải dữ liệu đề {testTitle}...
            </div>
          ) : list.length === 0 ? (
            <div className="rounded-3xl border-2 border-emerald-300 bg-emerald-50 p-8 text-center font-display text-xl font-bold text-emerald-700 dark:border-emerald-700/60 dark:bg-emerald-950/30 dark:text-emerald-300">
              ✅ Không còn câu sai nào trong đề này!
            </div>
          ) : (
            list.map((rec) => {
              const found = questionLookup.get(Number(rec.questionNo));
              if (!found) return null;
              const { q, group } = found;
              const catName = ET24_CATEGORIES[q.category]?.name ?? q.category;
              const isPassageOpen = !!openPassages[q.no];
              const userPick = rec.lastAnswer;

              return (
                <div
                  key={rec.questionNo}
                  className={`card space-y-3.5 p-4 shadow-sm sm:p-5 ${
                    q.part === 5 ? "mx-auto w-full max-w-4xl" : "w-full"
                  }`}
                >
                  <div className="flex flex-wrap items-center gap-2 text-xs sm:text-[13px]">
                    {rec.correct ? (
                      <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 font-semibold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                        ✅ Đã sửa
                      </span>
                    ) : (
                      <span className="rounded-full bg-rose-100 px-2.5 py-0.5 font-semibold text-rose-700 dark:bg-rose-950/60 dark:text-rose-300">
                        ❌ Còn sai
                      </span>
                    )}
                    <span className="rounded-full bg-sky-100 px-2.5 py-0.5 font-bold text-sky-800 dark:bg-sky-950/60 dark:text-sky-200">
                      Part {q.part} · Câu {q.no}
                    </span>
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                      {catName}
                    </span>
                    <span className="text-muted-foreground">Sai {rec.wrongCount} lần</span>
                  </div>

                  <div>
                    {q.part === 6 ? (
                      <p className="mb-1 text-xs font-bold uppercase tracking-wider text-sky-700 dark:text-sky-300">
                        Câu chứa chỗ trống trong bài
                      </p>
                    ) : null}
                    <p className="text-base font-semibold leading-relaxed text-slate-900 dark:text-white sm:text-lg">
                      {q.no}. {q.stem}
                    </p>
                    {q.stemVi ? (
                      <p className="mt-1.5 text-sm leading-relaxed text-slate-700 dark:text-slate-200 sm:text-base">
                        <strong className="text-sky-700 dark:text-sky-300">Dịch:</strong> {q.stemVi}
                      </p>
                    ) : null}
                  </div>

                  <div className="grid gap-2.5 sm:grid-cols-2">
                    {q.options.map((opt) => {
                      const isAns = opt.k === q.answer;
                      const isPicked = opt.k === userPick;
                      const cls = isAns
                        ? "border-emerald-500 bg-emerald-50 text-emerald-900 font-semibold dark:border-emerald-500 dark:bg-emerald-950/50 dark:text-emerald-200"
                        : isPicked && !rec.correct
                        ? "border-rose-400 bg-rose-50 text-rose-900 dark:border-rose-500 dark:bg-rose-950/50 dark:text-rose-200"
                        : "border-border bg-background/60 text-slate-700 dark:bg-slate-800/60 dark:text-slate-200";
                      return (
                        <div
                          key={opt.k}
                          className={`flex items-start gap-2.5 rounded-xl border px-3.5 py-2.5 text-base sm:text-[17px] ${cls}`}
                        >
                          <span className="font-bold">({opt.k})</span>
                          <span className="flex-1">
                            {opt.text}
                            {opt.textVi ? (
                              <span className="mt-1 block text-sm font-normal opacity-90 sm:text-[15px]">
                                {opt.textVi}
                              </span>
                            ) : null}
                          </span>
                          {isAns ? <span className="shrink-0 text-sm">✅</span> : null}
                          {isPicked && !isAns ? (
                            <span className="shrink-0 text-xs font-semibold text-rose-600 dark:text-rose-300 sm:text-sm">
                              Bạn chọn
                            </span>
                          ) : null}
                        </div>
                      );
                    })}
                  </div>

                  {group ? (
                    <div>
                      <button
                        type="button"
                        onClick={() =>
                          setOpenPassages((prev) => ({ ...prev, [q.no]: !prev[q.no] }))
                        }
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                      >
                        <BookOpen className="h-3.5 w-3.5" />
                        <span>{isPassageOpen ? "Ẩn đoạn văn" : `Xem đoạn văn (${group.header})`}</span>
                        {isPassageOpen ? (
                          <ChevronUp className="h-3.5 w-3.5" />
                        ) : (
                          <ChevronDown className="h-3.5 w-3.5" />
                        )}
                      </button>
                      {isPassageOpen ? (
                        <div className="mt-2 max-h-80 space-y-2.5 overflow-y-auto rounded-2xl border border-border bg-slate-50/70 p-4 text-sm leading-relaxed text-slate-800 dark:bg-slate-900/80 dark:text-slate-200 sm:text-base">
                          {group.enParagraphs.map((p, idx) => (
                            <p key={idx} className="whitespace-pre-line">
                              {p}
                            </p>
                          ))}
                        </div>
                      ) : null}
                    </div>
                  ) : null}

                  <div className="space-y-2 rounded-2xl border border-border bg-muted/40 p-4 text-sm leading-relaxed text-slate-700 dark:bg-slate-800/60 dark:text-slate-200 sm:text-[15px]">
                    {q.clue && q.clue.length > 0 ? (
                      <p>
                        <strong className="text-amber-700 dark:text-amber-300">🔍 Dấu vết:</strong>{" "}
                        {q.clue.join(" · ")}
                      </p>
                    ) : null}
                    {q.paraphrase ? (
                      <p>
                        <strong className="text-sky-700 dark:text-sky-300">⇄ Paraphrase:</strong>{" "}
                        {q.paraphrase}
                      </p>
                    ) : null}
                    <p>
                      <strong className="text-emerald-700 dark:text-emerald-300">💡 Giải thích:</strong>{" "}
                      {q.explanation}
                    </p>
                    {q.traps && Object.keys(q.traps).length > 0 ? (
                      <div className="space-y-1 pt-1">
                        <p className="font-bold text-rose-700 dark:text-rose-300">
                          ⚠️ Phân tích bẫy các phương án sai:
                        </p>
                        {(["A", "B", "C", "D"] as const).map((k) => {
                          const trap = q.traps?.[k];
                          if (!trap) return null;
                          const isUserWrong = k === userPick && !rec.correct;
                          return (
                            <p
                              key={k}
                              className={
                                isUserWrong
                                  ? "rounded-lg bg-rose-100/70 px-2.5 py-1 text-rose-900 dark:bg-rose-950/50 dark:text-rose-200"
                                  : "pl-2 text-slate-700 dark:text-slate-300"
                              }
                            >
                              <strong className={isUserWrong ? "text-rose-700 dark:text-rose-300" : "text-amber-700 dark:text-amber-300"}>
                                ({k}){isUserWrong ? " [Bạn chọn]" : ""}:
                              </strong>{" "}
                              {trap}
                            </p>
                          );
                        })}
                      </div>
                    ) : null}
                  </div>

                  {q.vocab && q.vocab.length > 0 ? (
                    <div className="space-y-2.5 rounded-2xl border border-teal-200 bg-teal-50/40 p-4 dark:border-teal-800/60 dark:bg-teal-950/25">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-xs font-extrabold uppercase tracking-wide text-teal-800 dark:text-teal-300 sm:text-sm">
                          📚 Từ vựng & Collocations cần nhớ
                        </p>
                        <span className="text-xs text-slate-600 dark:text-slate-300">
                          Nghe phát âm · Tra từ điển · Lưu vào mục Từ vựng để ôn lặp lại
                        </span>
                      </div>
                      <div className="grid gap-2.5 sm:grid-cols-2">
                        {q.vocab.map((v) => {
                          const savedId = customVocabId("et24", q.no, v.term);
                          const isSaved = !!store.customVocab[savedId];
                          const keywords = extractLookupKeywords(v.term);
                          const kwKey = `${q.no}:${v.term}`;
                          const activeKw =
                            selectedKwByKey[kwKey] ??
                            (keywords.length > 1 ? keywords[keywords.length - 1] : v.term);
                          return (
                            <div
                              key={v.term}
                              className="flex flex-col justify-between gap-2 rounded-xl border border-teal-200/80 bg-white p-3 dark:border-slate-700 dark:bg-slate-900/80"
                            >
                              <div>
                                <div className="flex flex-wrap items-baseline gap-2">
                                  <span className="font-display text-base font-extrabold text-slate-900 dark:text-white">
                                    {v.term}
                                  </span>
                                  <span className="text-sm text-slate-700 dark:text-slate-200">
                                    — {v.meaning}
                                  </span>
                                </div>
                                {v.colloc ? (
                                  <p className="mt-1 text-xs italic text-sky-700 dark:text-sky-300 sm:text-sm">
                                    Collocations: {v.colloc}
                                  </p>
                                ) : null}
                                {keywords.length > 1 ? (
                                  <div className="mt-2 flex flex-wrap items-center gap-1 text-xs">
                                    <span className="font-semibold text-slate-500 dark:text-slate-400">
                                      Từ khóa tra:
                                    </span>
                                    {keywords.map((kw) => (
                                      <button
                                        key={kw}
                                        type="button"
                                        onClick={() =>
                                          setSelectedKwByKey((prev) => ({ ...prev, [kwKey]: kw }))
                                        }
                                        className={`rounded-md border px-2 py-0.5 font-semibold transition ${
                                          activeKw === kw
                                            ? "border-sky-600 bg-sky-600 text-white"
                                            : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                                        }`}
                                      >
                                        {kw}
                                      </button>
                                    ))}
                                  </div>
                                ) : null}
                              </div>
                              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                                <button
                                  type="button"
                                  onClick={() => speakEnglish(v.term, 1.0)}
                                  title="Nghe phát âm chuẩn cả cụm"
                                  className="btn btn-sm border-2 border-b-[3px] border-sky-300 bg-sky-50 px-2 text-sky-800 hover:bg-sky-100 dark:border-sky-700 dark:bg-sky-950/70 dark:text-sky-200 dark:hover:bg-sky-900/80"
                                >
                                  🔊 Đọc
                                </button>
                                <button
                                  type="button"
                                  onClick={() => speakEnglish(v.term, 0.8)}
                                  title="Nghe đọc chậm cả cụm"
                                  className="btn btn-sm border-2 border-b-[3px] border-teal-300 bg-teal-50 px-2 text-teal-800 hover:bg-teal-100 dark:border-teal-700 dark:bg-teal-950/70 dark:text-teal-200 dark:hover:bg-teal-900/80"
                                >
                                  🐢 Chậm
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setDictTerm(v.term)}
                                  title="Tra từ điển ngay trên app"
                                  className="btn btn-sm btn-white text-emerald-700 dark:text-emerald-300"
                                >
                                  Tra từ
                                </button>
                                <button
                                  type="button"
                                  onClick={() => openDictTab(longmanUrl(activeKw))}
                                  title={`Tra "${activeKw}" trên Longman`}
                                  className="btn btn-sm btn-white"
                                >
                                  Longman{keywords.length > 1 ? ` (${activeKw})` : ""}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => openDictTab(oxfordUrl(activeKw))}
                                  title={`Tra "${activeKw}" trên Oxford`}
                                  className="btn btn-sm btn-white"
                                >
                                  Oxford{keywords.length > 1 ? ` (${activeKw})` : ""}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    saveCustomVocab({
                                      id: savedId,
                                      slug: "et24",
                                      lessonIdx: q.no,
                                      lessonLabel: `${testTitle} · Câu ${q.no}`,
                                      term: v.term,
                                      ipa: "",
                                      pos: "",
                                      meaning: v.meaning,
                                      synonyms: [],
                                      antonyms: [],
                                      collocations: v.colloc ?? "",
                                      example: q.stemVi ? `${q.stem} — ${q.stemVi}` : q.stem,
                                    });
                                  }}
                                  disabled={isSaved}
                                  className={`ml-auto btn btn-sm ${
                                    isSaved
                                      ? "border-emerald-500 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300"
                                      : "btn-amber"
                                  }`}
                                >
                                  {isSaved ? "✅ Đã lưu" : "+ Lưu để ôn"}
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ) : null}
                </div>
              );
            })
          )}
        </div>
      </div>
      {dictTerm ? (
        <DictionaryModal term={dictTerm} onClose={() => setDictTerm(null)} />
      ) : null}
    </div>
  );
}
