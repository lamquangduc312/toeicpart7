import { useEffect, useState } from "react";
import type { Lesson } from "@/lib/topic-parser";
import type { QuestionRecord } from "@/lib/progress";

interface MistakesModalProps {
  topicName: string;
  lessons: Lesson[];
  records: QuestionRecord[];
  onFix: () => void;
  onClose: () => void;
}

/** Cửa sổ toàn màn hình xem lại các câu đã từng sai trong chuyên đề (kiểu ExamMistakesPanel). */
export function MistakesModal({
  topicName,
  lessons,
  records,
  onFix,
  onClose,
}: MistakesModalProps) {
  const stillWrong = records.filter((r) => !r.correct);
  const [filter, setFilter] = useState<"still" | "all">(stillWrong.length > 0 ? "still" : "all");
  const list = filter === "still" ? stillWrong : records;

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

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-background"
      role="dialog"
      aria-modal="true"
      aria-label={`Xem lại câu sai — ${topicName}`}
    >
      <div className="border-b border-border bg-card shadow-sm">
        <div className="mx-auto max-w-5xl space-y-2.5 px-4 py-3 sm:px-6">
          <div className="flex items-center justify-between gap-3">
            <h2 className="min-w-0 truncate font-display text-lg font-extrabold sm:text-xl">
              👀 Câu sai · {topicName}
            </h2>
            <button
              type="button"
              onClick={onClose}
              className="rounded-md border border-border bg-secondary px-3 py-1.5 text-sm font-semibold hover:bg-secondary/80"
            >
              ✕ Đóng (Esc)
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setFilter("still")}
              className={`rounded-md border px-3 py-1.5 text-xs font-semibold transition ${
                filter === "still"
                  ? "border-rose-600 bg-rose-600 text-white"
                  : "border-border bg-background hover:bg-secondary"
              }`}
            >
              ❌ Còn sai ({stillWrong.length})
            </button>
            <button
              type="button"
              onClick={() => setFilter("all")}
              className={`rounded-md border px-3 py-1.5 text-xs font-semibold transition ${
                filter === "all"
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-background hover:bg-secondary"
              }`}
            >
              📒 Đã từng sai ({records.length})
            </button>
            {stillWrong.length > 0 ? (
              <button
                type="button"
                onClick={onFix}
                className="ml-auto rounded-md bg-rose-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-rose-500"
              >
                🎯 Làm {stillWrong.length} câu sai
              </button>
            ) : null}
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto">
        <div className="mx-auto max-w-5xl space-y-4 p-4 sm:p-6">
          {list.length === 0 ? (
            <div className="rounded-xl border border-emerald-300 bg-emerald-50 p-8 text-center font-display text-xl font-bold text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-300">
              ✅ Hết câu sai trong chuyên đề này!
            </div>
          ) : (
            list.map((rec) => {
              const lesson = lessons[rec.lessonIdx];
              const q = lesson?.questions.find((x) => x.no === rec.questionNo);
              const ans = lesson?.answers.find((x) => x.no === rec.questionNo);
              if (!lesson || !q) return null;

              return (
                <div
                  key={`${rec.lessonIdx}:${rec.questionNo}`}
                  className="rounded-xl border border-border bg-card p-4 shadow-sm sm:p-5"
                >
                  <div className="mb-2 flex flex-wrap items-center gap-2 text-xs">
                    {rec.correct ? (
                      <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 font-semibold text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300">
                        ✅ Đã sửa
                      </span>
                    ) : (
                      <span className="rounded-full bg-rose-100 px-2.5 py-0.5 font-semibold text-rose-700 dark:bg-rose-950/50 dark:text-rose-300">
                        ❌ Còn sai
                      </span>
                    )}
                    <span className="rounded-full bg-secondary px-2.5 py-0.5 font-medium text-secondary-foreground">
                      Bài {lesson.n} · {lesson.label}
                    </span>
                    {rec.wrongCount > 0 ? (
                      <span className="rounded-full bg-muted px-2.5 py-0.5 text-muted-foreground">
                        Sai {rec.wrongCount} lần
                      </span>
                    ) : null}
                  </div>

                  <p className="font-semibold text-foreground">
                    {q.no}. {q.stem}
                  </p>

                  <div className="mt-2.5 grid gap-1.5">
                    {q.options.map((o) => {
                      const isCorrectOpt = o.k === ans?.k;
                      const isUserOpt = o.k === rec.lastAnswer;
                      const cls = isCorrectOpt
                        ? "border-emerald-500 bg-emerald-50 text-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-200"
                        : isUserOpt && !isCorrectOpt
                        ? "border-rose-400 bg-rose-50 text-rose-900 dark:bg-rose-950/30 dark:text-rose-200"
                        : "border-border bg-background/60 text-muted-foreground";
                      return (
                        <div key={o.k} className={`rounded-md border px-3 py-1.5 text-sm ${cls}`}>
                          <span className="font-semibold">({o.k})</span> {o.t}
                          {isCorrectOpt ? " ✓" : isUserOpt ? " (bạn chọn)" : ""}
                        </div>
                      );
                    })}
                  </div>

                  {ans ? (
                    <div className="mt-3 space-y-1 rounded-lg bg-muted/70 p-3 text-sm">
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
                    </div>
                  ) : null}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
