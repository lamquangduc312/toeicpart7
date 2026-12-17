import { Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { getTestSeries, pad2, TEST_SERIES } from "@/data/test-series";
import { ET24_CATEGORIES, PACE_BENCHMARKS, type Et24CategoryId } from "@/lib/et24";
import { getEt24Analytics, getTestScoreboard, type ProgressStore, type TestSeries } from "@/lib/progress";

/**
 * Mục "Luyện đề Reading" trên trang Tiến độ: gộp mọi bộ đề (ET24, ET26, …) vào một chỗ,
 * lọc theo bộ đề, và bảng điểm từng đề đã làm.
 */
export function TestPracticeProgress({ store, gmailOk }: { store: ProgressStore; gmailOk: boolean }) {
  const [scope, setScope] = useState<"all" | TestSeries>("all");
  const stats = useMemo(() => getEt24Analytics(store, scope), [store, scope]);
  const board = useMemo(() => getTestScoreboard(store, scope), [store, scope]);
  const counts = useMemo(() => {
    const all = getTestScoreboard(store, "all");
    return Object.fromEntries(TEST_SERIES.map((s) => [s.id, all.filter((r) => r.series === s.id).length]));
  }, [store]);
  const newest = TEST_SERIES[0]!;
  const seriesNames = TEST_SERIES.map((s) => s.short).join(", ");

  const chip = (on: boolean) =>
    `whitespace-nowrap rounded-lg border px-2.5 py-1 text-xs font-bold transition ${
      on
        ? "border-sky-800 bg-sky-700 text-white"
        : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
    }`;

  return (
    <div className="space-y-4 rounded-3xl border-2 border-amber-200 bg-gradient-to-br from-amber-50/60 via-white to-sky-50/40 p-4 dark:border-slate-700 dark:from-slate-900 dark:via-slate-900 dark:to-sky-950/40 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-extrabold text-slate-900 dark:text-white sm:text-xl">
            🎯 Tiến độ Luyện đề Reading (620 → 750)
          </h2>
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-300 sm:text-sm">
            Gộp mọi bộ đề ({seriesNames}): điểm RC quy đổi (5–495), tốc độ từng Part, chủ điểm sai nhiều và bảng điểm từng
            đề.
          </p>
        </div>
        <Link to="/et24" className="btn btn-sm btn-indigo">
          Vào luyện đề →
        </Link>
      </div>

      {!gmailOk ? (
        <div className="rounded-2xl border border-amber-200 bg-white p-4 text-xs text-slate-600 dark:border-amber-700/60 dark:bg-slate-800/80 dark:text-slate-200 sm:text-sm">
          Bạn chưa đăng nhập bằng tài khoản <strong>@gmail.com</strong>. Hãy vào mục{" "}
          <Link to="/et24" className="font-bold text-sky-600 underline dark:text-sky-300">
            Luyện đề
          </Link>{" "}
          và đăng nhập Gmail để mở khóa luyện đề và phân tích điểm yếu.
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Lọc theo bộ đề">
            <button type="button" className={chip(scope === "all")} onClick={() => setScope("all")}>
              Tất cả
            </button>
            {TEST_SERIES.map((s) => (
              <button key={s.id} type="button" className={chip(scope === s.id)} onClick={() => setScope(s.id)}>
                {s.short} <span className="opacity-70">({counts[s.id] ?? 0} đề)</span>
              </button>
            ))}
          </div>

          {stats.totalAnswered === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-4 text-xs text-slate-600 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-200 sm:text-sm">
              {scope === "all" ? "Bạn chưa làm câu nào trong các bộ đề." : `Bạn chưa làm câu nào trong bộ ${getTestSeries(scope).short}.`}{" "}
              Hãy bắt đầu với{" "}
              <Link
                to={getTestSeries(scope === "all" ? newest.id : scope).route}
                params={{ testId: getTestSeries(scope === "all" ? newest.id : scope).tests[0]!.id }}
                className="font-bold text-sky-600 underline dark:text-sky-300"
              >
                {getTestSeries(scope === "all" ? newest.id : scope).tests[0]!.title}
              </Link>{" "}
              để hệ thống đo điểm RC và tốc độ ban đầu!
            </div>
          ) : (
            <div className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-4">
                <div className="rounded-2xl border border-sky-200 bg-white p-3.5 dark:border-sky-800/60 dark:bg-slate-800/80">
                  <p className="text-[11px] font-bold uppercase text-slate-500 dark:text-slate-300">Điểm RC cao nhất</p>
                  <p className="mt-1 font-display text-2xl font-extrabold text-sky-700 dark:text-sky-300">
                    {stats.bestRcScore > 0 ? stats.bestRcScore : "—"}
                    <span className="text-xs font-normal text-slate-400"> /495</span>
                  </p>
                </div>
                {([5, 6, 7] as const).map((p) => {
                  const ps = stats.partStats[p];
                  const bench = PACE_BENCHMARKS[p];
                  return (
                    <div key={p} className="rounded-2xl border border-slate-200 bg-white p-3.5 dark:border-slate-700 dark:bg-slate-800/80">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-extrabold text-slate-800 dark:text-white sm:text-sm">Part {p}</span>
                        <span className="text-xs font-bold text-sky-600 dark:text-sky-300">
                          {ps.answered > 0 ? `${ps.accuracy}%` : "—"}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-slate-500 dark:text-slate-300">
                        {ps.answered} câu · Tốc độ:{" "}
                        {ps.avgTimeSec !== null ? (
                          <strong
                            className={
                              ps.avgTimeSec <= bench.targetSec
                                ? "text-emerald-600 dark:text-emerald-400"
                                : "text-amber-600 dark:text-amber-400"
                            }
                          >
                            {ps.avgTimeSec}s/câu
                          </strong>
                        ) : (
                          "—"
                        )}
                      </p>
                    </div>
                  );
                })}
              </div>

              {/* Bảng điểm từng đề */}
              <div className="rounded-2xl border border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-800/60 sm:p-4">
                <h3 className="text-xs font-extrabold uppercase tracking-wide text-slate-700 dark:text-slate-200">
                  Bảng điểm từng đề ({board.length} đề đã làm)
                </h3>
                <div className="mt-2 overflow-x-auto">
                  <table className="w-full min-w-[560px] text-left text-xs sm:text-sm" aria-label="Bảng điểm từng đề">
                    <thead className="text-[11px] uppercase text-slate-500 dark:text-slate-400">
                      <tr className="border-b border-slate-200 dark:border-slate-700">
                        <th className="py-1.5 pr-2 font-bold">Đề</th>
                        <th className="px-2 py-1.5 text-right font-bold">Đã làm</th>
                        <th className="px-2 py-1.5 text-right font-bold">Đúng</th>
                        <th className="px-2 py-1.5 text-right font-bold">RC (Full)</th>
                        <th className="px-2 py-1.5 text-right font-bold">Lượt</th>
                        <th className="py-1.5 pl-2 text-right font-bold">Ôn lại</th>
                      </tr>
                    </thead>
                    <tbody>
                      {board.map((r) => {
                        const s = getTestSeries(r.series);
                        const num = s.tests.find((t) => t.id === r.testId)?.testNumber ?? r.testId.replace(/\D/g, "");
                        const tone =
                          r.accuracy >= 80
                            ? "text-emerald-700 dark:text-emerald-300"
                            : r.accuracy >= 60
                              ? "text-sky-700 dark:text-sky-300"
                              : "text-rose-700 dark:text-rose-300";
                        return (
                          <tr key={`${r.series}:${r.testId}`} className="border-b border-slate-100 last:border-0 dark:border-slate-700/60">
                            <td className="py-1.5 pr-2">
                              <span className="mr-1.5 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-extrabold text-slate-700 dark:bg-slate-700 dark:text-slate-100">
                                {s.short}
                              </span>
                              <span className="font-bold text-slate-900 dark:text-white">Test {pad2(num)}</span>
                            </td>
                            <td className="px-2 py-1.5 text-right text-slate-600 dark:text-slate-300">{r.answered} câu</td>
                            <td className={`px-2 py-1.5 text-right font-bold ${tone}`}>{r.accuracy}%</td>
                            <td className="px-2 py-1.5 text-right font-bold text-slate-900 dark:text-white">
                              {r.bestRc > 0 ? r.bestRc : "—"}
                            </td>
                            <td className="px-2 py-1.5 text-right text-slate-600 dark:text-slate-300">{r.attempts}</td>
                            <td className="py-1.5 pl-2 text-right">
                              <span className="inline-flex gap-1.5">
                                {r.wrong > 0 ? (
                                  <Link
                                    to={s.route}
                                    params={{ testId: r.testId }}
                                    search={{ mode: "wrong" }}
                                    className="rounded-lg border border-rose-200 bg-rose-50 px-2 py-0.5 text-xs font-bold text-rose-700 hover:bg-rose-100 dark:border-rose-700/70 dark:bg-rose-950/60 dark:text-rose-200"
                                  >
                                    Sai ({r.wrong})
                                  </Link>
                                ) : null}
                                <Link
                                  to={s.route}
                                  params={{ testId: r.testId }}
                                  className="rounded-lg border border-slate-200 px-2 py-0.5 text-xs font-bold text-sky-700 hover:bg-sky-50 dark:border-slate-600 dark:text-sky-300 dark:hover:bg-slate-700"
                                >
                                  Làm lại
                                </Link>
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {stats.categoryStats.filter((c) => c.wrong > 0).length > 0 ? (
                <div className="rounded-2xl border border-rose-200 bg-white p-4 dark:border-rose-900/60 dark:bg-slate-800/60">
                  <h3 className="text-xs font-extrabold uppercase tracking-wide text-rose-700 dark:text-rose-300">
                    Chủ điểm hay sai cần ôn tập
                  </h3>
                  <div className="mt-3 grid gap-3 md:grid-cols-2">
                    {stats.categoryStats
                      .filter((c) => c.wrong > 0)
                      .slice(0, 4)
                      .map((c) => {
                        const meta = ET24_CATEGORIES[c.category as Et24CategoryId];
                        if (!meta) return null;
                        return (
                          <div
                            key={c.category}
                            className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-700 dark:bg-slate-900/80"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-extrabold text-slate-900 dark:text-white sm:text-sm">{meta.name}</span>
                              <span className="shrink-0 rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-700 dark:bg-rose-950/70 dark:text-rose-200">
                                Sai {c.wrong}/{c.answered} ({c.accuracy}%)
                              </span>
                            </div>
                            <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">{meta.studyTips[0]}</p>
                            <Link
                              to="/et24/chu-de/$cat"
                              params={{ cat: meta.id }}
                              className="mt-2.5 inline-block text-xs font-bold text-sky-600 hover:underline dark:text-sky-300"
                            >
                              Ôn ngay chủ điểm này →
                            </Link>
                          </div>
                        );
                      })}
                  </div>
                </div>
              ) : null}
            </div>
          )}
        </>
      )}
    </div>
  );
}
