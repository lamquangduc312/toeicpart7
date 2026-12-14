import { createFileRoute, Link } from "@tanstack/react-router";
import { Award, Clock, Layers, Target } from "lucide-react";
import { Et24GmailGate } from "@/components/et24-gmail-gate";
import { Page } from "@/components/site-chrome";
import { ET24_CATEGORY_COUNTS, ET24_TESTS } from "@/data/et24";
import { ET24_CATEGORIES, type Et24CategoryId } from "@/lib/et24";
import { getEt24Analytics, useProgress } from "@/lib/progress";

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
  const analytics = getEt24Analytics(store);

  return (
    <Page>
      <Et24GmailGate>
        <div className="mx-auto w-full max-w-[1720px] space-y-7 px-3 pb-16 pt-5 sm:px-6 lg:px-8 xl:px-10">
          {/* Compact KPI & Pace Bar */}
          <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <div className="card flex items-center justify-between border-indigo-200 bg-indigo-50/40 px-4 py-3">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500">Điểm RC cao nhất</p>
                <p className="mt-0.5 font-display text-2xl font-extrabold text-indigo-700">
                  {analytics.bestRcScore > 0 ? analytics.bestRcScore : "—"}
                  <span className="text-xs font-semibold text-slate-400"> /495</span>
                </p>
              </div>
              <div className="text-right">
                <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500">Mục tiêu 750</p>
                <p className="mt-0.5 font-display text-xl font-extrabold text-emerald-600">380+ RC</p>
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
              className="card flex items-center justify-between border-amber-200 bg-amber-50/50 px-4 py-3 text-xs font-bold text-amber-900 transition hover:border-amber-300 hover:bg-amber-50"
            >
              <span>
                <span className="block text-[11px] font-bold uppercase text-amber-700">Phân tích điểm yếu</span>
                <span className="mt-0.5 block text-sm font-extrabold text-slate-900">Xem trên Tiến độ →</span>
              </span>
            </Link>
          </section>

          {/* 10 Test Cards */}
          <section>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-display text-xl font-extrabold text-slate-900">
                Danh sách 10 đề ET24 Reading
              </h2>
            </div>
            <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-5">
              {ET24_TESTS.map((t) => {
                const round = analytics.et24Rounds
                  .filter((r) => r.key.startsWith(`et24:${t.id}:`))
                  .reduce((mx, r) => Math.max(mx, r.rcScore ?? 0), 0);
                const testRecords = Object.values(store.questions).filter(
                  (q) => q.slug === `et24:${t.id}`
                );
                const wrongCount = testRecords.filter((q) => !q.correct).length;
                const isFull = t.totalCount === 100;

                return (
                  <div
                    key={t.id}
                    className="card group flex flex-col justify-between border-slate-200 p-4 transition-all duration-200 hover:-translate-y-1.5 hover:border-amber-400 hover:shadow-lg active:translate-y-0"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="rounded-xl bg-amber-100 px-2.5 py-1 font-display text-xs font-extrabold text-amber-800">
                          Test {String(t.testNumber).padStart(2, "0")}
                        </span>
                        {isFull ? (
                          <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                            Đủ 100 câu
                          </span>
                        ) : (
                          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600">
                            {t.totalCount} câu
                          </span>
                        )}
                      </div>
                      <h3 className="mt-2.5 font-display text-base font-extrabold text-slate-900">
                        {t.title}
                      </h3>
                      <p className="mt-1 text-xs text-slate-500">
                        {t.part5Count > 0 ? `P5: ${t.part5Count} · ` : ""}
                        {t.part6Count > 0 ? `P6: ${t.part6Count} · ` : ""}
                        P7: {t.part7Count} câu
                      </p>

                      {testRecords.length > 0 ? (
                        <div className="mt-3 flex items-center justify-between rounded-xl bg-slate-50 px-2.5 py-1.5 text-xs">
                          <span className="font-semibold text-slate-700">
                            Đã làm {testRecords.length} câu
                          </span>
                          {round > 0 ? (
                            <span className="inline-flex items-center gap-1 font-bold text-indigo-600">
                              <Award className="h-3.5 w-3.5" />
                              {round} RC
                            </span>
                          ) : null}
                        </div>
                      ) : null}
                    </div>

                    <div className="mt-4 flex items-center gap-2">
                      <Link
                        to="/et24/$testId"
                        params={{ testId: t.id }}
                        className="btn btn-indigo flex-1 py-2 text-center text-xs font-bold"
                      >
                        {testRecords.length > 0 ? "Làm tiếp / Thi lại" : "Bắt đầu làm đề"}
                      </Link>
                      {wrongCount > 0 ? (
                        <Link
                          to="/et24/$testId"
                          params={{ testId: t.id }}
                          search={{ mode: "wrong" }}
                          className="rounded-xl border border-rose-200 bg-rose-50 px-2.5 py-2 text-xs font-bold text-rose-700 hover:bg-rose-100"
                        >
                          Sai ({wrongCount})
                        </Link>
                      ) : null}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* 12 Chủ điểm ôn tập chuẩn bị sẵn */}
          <section className="rounded-3xl border-2 border-slate-200 bg-white p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="flex items-center gap-2 font-display text-xl font-extrabold text-slate-900">
                  <Layers className="h-5 w-5 text-teal-600" />
                  12 Chủ điểm ôn tập trọng tâm (ET24)
                </h2>
                <p className="mt-1 text-xs text-slate-600">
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
                    className="group flex flex-col justify-between rounded-2xl border border-slate-200 bg-slate-50/50 p-4 transition-all duration-200 hover:-translate-y-1 hover:border-teal-400 hover:bg-white hover:shadow-md active:translate-y-0"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="rounded-full bg-teal-100 px-2 py-0.5 text-[10px] font-bold text-teal-800">
                          {cat.partGroup}
                        </span>
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500">
                          <Clock className="h-3 w-3" /> ≤{cat.targetTimeSec}s/câu
                        </span>
                      </div>
                      <h3 className="mt-2 font-display text-sm font-extrabold text-slate-900">
                        {cat.name}
                      </h3>
                      <p className="mt-1 text-xs text-slate-600">{cat.description}</p>
                      {stat && stat.answered > 0 ? (
                        <p className="mt-2 text-xs font-bold text-indigo-700">
                          Đúng {stat.correct}/{stat.answered} ({stat.accuracy}%) · Sai {stat.wrong}
                        </p>
                      ) : null}
                    </div>
                    <div className="mt-3 pt-2">
                      <Link
                        to="/et24/chu-de/$cat"
                        params={{ cat: cid }}
                        className="inline-flex items-center gap-1 text-xs font-bold text-teal-700 transition-transform group-hover:translate-x-0.5 hover:underline"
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
      </Et24GmailGate>
    </Page>
  );
}
