import { createFileRoute, Link } from "@tanstack/react-router";
import { Clock, Layers, Target } from "lucide-react";
import { useState } from "react";
import { Et24GmailGate } from "@/components/et24-gmail-gate";
import { Et24MistakesModal } from "@/components/et24-mistakes-modal";
import { Page } from "@/components/site-chrome";
import { ET24_CATEGORY_COUNTS, ET24_TESTS } from "@/data/et24";
import { ET26_TESTS } from "@/data/et26";
import { ET24_CATEGORIES, type Et24CategoryId } from "@/lib/et24";
import { getEt24Analytics, useProgress, type QuestionRecord, type TestSeries } from "@/lib/progress";

export const Route = createFileRoute("/et24/")({
  head: () => ({
    meta: [
      { title: "Luyện đề ET24 Reading (620 → 750) — TOEIC" },
      {
        name: "description",
        content: "10 đề ET24 Reading (Part 5, 6, 7) có đồng hồ 75 phút, đo tốc độ, quy đổi điểm RC và chẩn đoán chủ điểm yếu.",
      },
    ],
  }),
  component: Et24IndexPage,
});

function Et24IndexPage() {
  const store = useProgress();
  const analytics = getEt24Analytics(store, "all");
  const [activeSeries, setActiveSeries] = useState<TestSeries>("et24");
  const [reviewingTest, setReviewingTest] = useState<{
    id: string;
    series: TestSeries;
    title: string;
    records: QuestionRecord[];
  } | null>(null);
  const seriesTests = activeSeries === "et26" ? ET26_TESTS : ET24_TESTS;

  return (
    <Page>
      <Et24GmailGate>
        <div className="mx-auto w-full max-w-[1720px] space-y-7 px-3 pb-16 pt-5 sm:px-6 lg:px-8 xl:px-10">
          {/* Compact KPI & Pace Bar */}
          <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <div className="card flex items-center justify-between border-emerald-200 bg-emerald-50/40 px-4 py-3.5 dark:border-emerald-700/50 dark:bg-emerald-950/25">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-300">Điểm RC cao nhất</p>
                <p className="mt-0.5 font-display text-2xl font-extrabold text-sky-700 dark:text-sky-300">
                  {analytics.bestRcScore > 0 ? analytics.bestRcScore : "—"}
                  <span className="text-xs font-semibold text-slate-400 dark:text-slate-400"> /495</span>
                </p>
              </div>
              <div className="text-right">
                <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-300">Mục tiêu 750</p>
                <p className="mt-0.5 font-display text-xl font-extrabold text-emerald-600 dark:text-emerald-400">380+ RC</p>
              </div>
            </div>

            <div className="card border-slate-200 px-4 py-3 text-xs">
              <p className="font-extrabold text-slate-900">Part 5 (30 câu) · ≤ 10 phút</p>
              <p className="mt-1 text-slate-600">Tốc độ ≤ 22s/câu, đúng ≥ 24/30.</p>
            </div>

            <div className="card border-slate-200 px-4 py-3 text-xs">
              <p className="font-extrabold text-slate-900">Part 6 (16 câu) · ≤ 8 phút</p>
              <p className="mt-1 text-slate-600">Tốc độ ≤ 30s/câu, chú ý câu điền câu.</p>
            </div>

            <div className="card border-slate-200 px-4 py-3 text-xs">
              <p className="font-extrabold text-slate-900">Part 7 (54 câu) · ~55 phút</p>
              <p className="mt-1 text-slate-600">Chắc đoạn đơn/kép, bẫy paraphrase & NOT.</p>
            </div>

            <Link
              to="/tien-do"
              className="card flex items-center justify-between border-sky-200 bg-sky-50/50 px-4 py-3.5 text-xs font-bold text-sky-900 transition hover:border-sky-300 hover:bg-sky-50 dark:border-sky-700/50 dark:bg-sky-950/30 dark:text-sky-200 dark:hover:border-sky-500 dark:hover:bg-sky-950/50"
            >
              <span>
                <span className="block text-[11px] font-bold uppercase text-sky-700 dark:text-sky-300">Phân tích điểm yếu</span>
                <span className="mt-0.5 block text-sm font-extrabold text-slate-900 dark:text-white">Xem trên Tiến độ →</span>
              </span>
            </Link>
          </section>

          {/* Test Cards (ET24 | ET26) */}
          <section>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <h2 className="font-display text-xl font-extrabold text-slate-900 dark:text-white">
                  Danh sách đề {activeSeries.toUpperCase()} Reading
                </h2>
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                  {seriesTests.length} đề
                </span>
              </div>
              <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100/80 p-1 dark:border-slate-700 dark:bg-slate-800">
                {(["et24", "et26"] as const).map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setActiveSeries(s)}
                    className={`rounded-lg px-3.5 py-1.5 font-display text-xs font-extrabold transition ${
                      activeSeries === s
                        ? "bg-white text-sky-700 shadow-xs dark:bg-slate-900 dark:text-sky-300"
                        : "text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
                    }`}
                  >
                    {s.toUpperCase()}
                  </button>
                ))}
              </div>
            </div>
            <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-5">
              {seriesTests.map((t) => {
                const prefix = `${activeSeries}:${t.id}`;
                const round = analytics.et24Rounds
                  .filter((r) => r.key.startsWith(`${prefix}:`))
                  .reduce((mx, r) => Math.max(mx, r.rcScore ?? 0), 0);
                const testRecords = Object.values(store.questions).filter(
                  (q) => q.slug === prefix
                );
                const wrongCount = testRecords.filter((q) => !q.correct).length;
                const everWrongRecords = testRecords.filter((q) => q.everWrong);

                return (
                  <div
                    key={t.id}
                    className={`card group flex flex-col justify-between p-4 transition-all duration-200 hover:-translate-y-1.5 hover:shadow-lg active:translate-y-0 ${
                      testRecords.length > 0
                        ? "border-emerald-300 bg-emerald-50/35 hover:border-emerald-400 dark:border-emerald-600/60 dark:bg-emerald-950/20 dark:hover:border-emerald-400"
                        : "border-slate-200 hover:border-sky-400 dark:border-slate-700 dark:hover:border-sky-400"
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`rounded-xl px-2.5 py-1 font-display text-xs font-extrabold ${
                            testRecords.length > 0
                              ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/60 dark:text-emerald-200"
                              : "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-sky-300"
                          }`}
                        >
                          Test {String(t.testNumber).padStart(2, "0")}
                        </span>
                        {round > 0 ? (
                          <span className="rounded-full bg-emerald-500 px-2.5 py-0.5 font-display text-xs font-extrabold text-white shadow-sm">
                            {round} RC
                          </span>
                        ) : t.totalCount !== 100 ? (
                          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                            {t.totalCount} câu
                          </span>
                        ) : null}
                      </div>
                      <h3 className="mt-2.5 font-display text-base font-extrabold text-slate-900 dark:text-white">
                        {t.title}
                      </h3>
                      <p className="mt-1 text-xs text-slate-500 dark:text-slate-300">
                        {t.part5Count > 0 ? `P5: ${t.part5Count} · ` : ""}
                        {t.part6Count > 0 ? `P6: ${t.part6Count} · ` : ""}
                        P7: {t.part7Count} câu
                      </p>

                      {testRecords.length > 0 ? (
                        <div className="mt-3 flex items-center justify-between rounded-xl border border-emerald-200/80 bg-white/80 px-2.5 py-1.5 text-xs dark:border-emerald-800/50 dark:bg-slate-800/80">
                          <span className="font-semibold text-emerald-700 dark:text-emerald-300">
                            ✅ Đã làm {testRecords.length} câu
                          </span>
                          {wrongCount === 0 ? (
                            <span className="font-bold text-emerald-600 dark:text-emerald-400">Hết sai</span>
                          ) : null}
                        </div>
                      ) : null}
                    </div>

                    <div className="mt-4 flex items-center gap-1.5">
                      <Link
                        to={activeSeries === "et26" ? "/et26/$testId" : "/et24/$testId"}
                        params={{ testId: t.id }}
                        className={`btn flex-1 py-2 text-center text-xs font-bold ${
                          testRecords.length > 0 ? "btn-emerald" : "btn-indigo"
                        }`}
                      >
                        ▶ {testRecords.length > 0 ? "Làm tiếp / Thi lại" : "Bắt đầu làm đề"}
                      </Link>
                      {wrongCount > 0 ? (
                        <Link
                          to={activeSeries === "et26" ? "/et26/$testId" : "/et24/$testId"}
                          params={{ testId: t.id }}
                          search={{ mode: "wrong" }}
                          title="Làm lại các câu hiện đang sai"
                          className="rounded-xl border-2 border-rose-200 bg-rose-50 px-2.5 py-2 text-xs font-bold text-rose-700 hover:bg-rose-100 dark:border-rose-700/70 dark:bg-rose-950/60 dark:text-rose-200 dark:hover:bg-rose-900/70"
                        >
                          Sai ({wrongCount})
                        </Link>
                      ) : null}
                      {everWrongRecords.length > 0 ? (
                        <button
                          type="button"
                          onClick={() =>
                            setReviewingTest({
                              id: t.id,
                              series: activeSeries,
                              title: t.title,
                              records: everWrongRecords,
                            })
                          }
                          title={`Xem lại ${everWrongRecords.length} câu đã từng sai`}
                          className="btn btn-sm btn-white shrink-0 py-2 text-xs font-bold"
                        >
                          👀 {everWrongRecords.length}
                        </button>
                      ) : null}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* 12 Chủ điểm ôn tập chuẩn bị sẵn */}
          <section className="rounded-3xl border-2 border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-900/90 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="flex items-center gap-2 font-display text-xl font-extrabold text-slate-900 dark:text-white">
                  <Layers className="h-5 w-5 text-teal-600 dark:text-teal-400" />
                  12 Chủ điểm ôn tập trọng tâm (ET24)
                </h2>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-300 sm:text-sm">
                  Mỗi câu hỏi trong ET24 đều được gắn thẻ chủ điểm. Khi sai nhiều ở chủ điểm nào, bạn có thể bấm vào
                  để luyện riêng chủ điểm đó — câu hỏi được gom từ cả 10 đề, chia thành từng lượt khoảng 20 câu.
                </p>
              </div>
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {(Object.keys(ET24_CATEGORIES) as Et24CategoryId[]).map((cid) => {
                const cat = ET24_CATEGORIES[cid];
                const stat = analytics.categoryStats.find((c) => c.category === cid);
                return (
                  <div
                    key={cid}
                    className="group flex flex-col justify-between rounded-2xl border border-slate-200 bg-slate-50/50 p-4 transition-all duration-200 hover:-translate-y-1 hover:border-teal-400 hover:bg-white hover:shadow-md active:translate-y-0 dark:border-slate-700 dark:bg-slate-800/60 dark:hover:border-teal-400 dark:hover:bg-slate-800"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="rounded-full bg-teal-100 px-2.5 py-0.5 text-[10px] font-bold text-teal-800 dark:bg-teal-900/60 dark:text-teal-200">
                          {cat.partGroup}
                        </span>
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 dark:text-slate-300">
                          <Clock className="h-3 w-3" /> ≤{cat.targetTimeSec}s/câu
                        </span>
                      </div>
                      <h3 className="mt-2 font-display text-sm font-extrabold text-slate-900 dark:text-white">
                        {cat.name}
                      </h3>
                      <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">{cat.description}</p>
                      {stat && stat.answered > 0 ? (
                        <p className="mt-2 text-xs font-bold text-sky-700 dark:text-sky-300">
                          Đúng {stat.correct}/{stat.answered} ({stat.accuracy}%) · Sai {stat.wrong}
                        </p>
                      ) : null}
                    </div>
                    <div className="mt-3 pt-2">
                      <Link
                        to="/et24/chu-de/$cat"
                        params={{ cat: cid }}
                        className="inline-flex items-center gap-1 text-xs font-bold text-teal-700 transition-transform group-hover:translate-x-0.5 hover:underline dark:text-teal-300"
                      >
                        <Target className="h-3.5 w-3.5" />
                        <span>Luyện chủ điểm này ({ET24_CATEGORY_COUNTS[cid]} câu · 10 đề) →</span>
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
        {reviewingTest ? (
          <Et24MistakesModal
            testId={reviewingTest.id}
            series={reviewingTest.series}
            testTitle={reviewingTest.title}
            records={reviewingTest.records}
            onClose={() => setReviewingTest(null)}
          />
        ) : null}
      </Et24GmailGate>
    </Page>
  );
}
