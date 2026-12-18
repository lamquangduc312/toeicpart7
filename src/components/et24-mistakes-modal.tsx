import { Link } from "@tanstack/react-router";
import { BookOpen, ChevronDown, ChevronUp } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { DictionaryModal } from "@/components/dictionary-drawer";
import { Et24VocabSection } from "@/components/et24-vocab-section";
import { docNamesFromHeader, PassageTypeChip } from "@/components/passage-type";
import { buildBlankFills, fillBlankMarkers } from "@/components/et24-workspace";
import { getTestSeries } from "@/data/test-series";
import {
  ET24_CATEGORIES,
  type Et24PassageGroup,
  type Et24Question,
  type Et24Test,
} from "@/lib/et24";
import { type QuestionRecord, type TestSeries } from "@/lib/progress";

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
  const [test, setTest] = useState<Et24Test | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [openPassages, setOpenPassages] = useState<Record<number, boolean>>({});
  const [dictTerm, setDictTerm] = useState<string | null>(null);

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
    getTestSeries(series ?? "et24")
      .load(testId)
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
                to={getTestSeries(series ?? "et24").route}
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
                        <PassageTypeChip kind={group.passageType} />
                        <span>
                          {isPassageOpen ? "Ẩn đoạn văn" : "Xem đoạn văn"}
                          {!isPassageOpen && docNamesFromHeader(group.header).length > 0
                            ? ` · ${docNamesFromHeader(group.header).join(" + ")}`
                            : ""}
                        </span>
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
                        {q.clue.map((c, i) => (
                          <span key={i}>
                            {i > 0 ? " · " : null}
                            {fillBlankMarkers(c, q.no, group ? buildBlankFills(group.questions) : {})}
                          </span>
                        ))}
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

                  <Et24VocabSection q={q} testTitle={testTitle} onOpenDict={setDictTerm} />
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
