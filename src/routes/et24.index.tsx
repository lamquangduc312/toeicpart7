import { createFileRoute, Link } from "@tanstack/react-router";
import { Award, Clock, Flame, Layers, Target } from "lucide-react";
import { Et24GmailGate } from "@/components/et24-gmail-gate";
import { Page } from "@/components/site-chrome";
import { ET24_TESTS } from "@/data/et24";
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
        <div className="mx-auto w-full max-w-[1440px] space-y-8 px-3 pb-16 pt-6 sm:px-6 lg:px-8">
          {/* Hero / Roadmap 620 -> 750 */}
          <section className="rounded-3xl border-2 border-amber-200 bg-gradient-to-br from-amber-50 via-white to-indigo-50/70 p-6 shadow-sm">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="max-w-2xl">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1 text-xs font-extrabold text-amber-800">
                  <Flame className="h-3.5 w-3.5" />
                  Lộ trình tăng tốc ET24 Reading: 620 → 750
                </span>
                <h1 className="mt-3 font-display text-2xl font-extrabold text-slate-900 sm:text-3xl">
                  Bộ 10 đề ET24 Reading (Part 5, Part 6, Part 7)
                </h1>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  Chuyên biệt cho mục tiêu vượt mốc <strong>750 điểm</strong>: kiểm soát tốc độ từng câu, quy đổi điểm RC
                  (5–495) và tự động khoanh vùng <strong>12 chủ điểm</strong> bạn hay sai nhất để ôn tập trúng đích.
                </p>
              </div>
              <div className="flex flex-wrap gap-3">
                <div className="rounded-2xl border border-indigo-200 bg-white px-4 py-3 text-center">
                  <p className="text-[11px] font-bold uppercase text-slate-500">Điểm RC cao nhất</p>
                  <p className="mt-0.5 font-display text-2xl font-extrabold text-indigo-700">
                    {analytics.bestRcScore > 0 ? analytics.bestRcScore : "—"}
                    <span className="text-xs font-semibold text-slate-400"> /495</span>
                  </p>
                </div>
                <div className="rounded-2xl border border-emerald-200 bg-white px-4 py-3 text-center">
                  <p className="text-[11px] font-bold uppercase text-slate-500">Mục tiêu 750</p>
                  <p className="mt-0.5 font-display text-2xl font-extrabold text-emerald-700">380+</p>
                </div>
              </div>
            </div>

            <div className="mt-5 grid gap-3 sm:grid-cols-3">
              <div className="rounded-2xl border border-amber-100 bg-white/90 p-3.5 text-xs">
                <p className="font-extrabold text-slate-900">1. Part 5 (30 câu) — ≤ 10 phút</p>
                <p className="mt-1 text-slate-600">Tốc độ mục tiêu ≤ 22s/câu, đúng ≥ 24/30 để tiết kiệm giờ cho Part 7.</p>
              </div>
              <div className="rounded-2xl border border-amber-100 bg-white/90 p-3.5 text-xs">
                <p className="font-extrabold text-slate-900">2. Part 6 (16 câu) — ≤ 8 phút</p>
                <p className="mt-1 text-slate-600">Tốc độ ≤ 30s/câu, chú ý câu điền cả câu dựa vào từ nối & đại từ.</p>
              </div>
              <div className="rounded-2xl border border-amber-100 bg-white/90 p-3.5 text-xs">
                <p className="font-extrabold text-slate-900">3. Part 7 (54 câu) — ~55 phút</p>
                <p className="mt-1 text-slate-600">Làm chắc đoạn đơn & kép, nhận diện paraphrase và bẫy NOT/TRUE.</p>
              </div>
            </div>
          </section>

          {/* 10 Test Cards */}
          <section>
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-display text-xl font-extrabold text-slate-900">
                Danh sách 10 đề ET24 Reading
              </h2>
              <Link to="/tien-do" className="text-xs font-bold text-indigo-600 hover:underline">
                Xem phân tích điểm yếu trên Tiến độ →
              </Link>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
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
                    className="card flex flex-col justify-between border-slate-200 p-4 transition hover:border-amber-300"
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
                  để luyện riêng chủ điểm đó trên Test 04 (đủ 100 câu) hoặc bất kỳ đề nào.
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
                    className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-slate-50/50 p-4"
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
                        to="/et24/$testId"
                        params={{ testId: "test-04" }}
                        search={{ cat: cid }}
                        className="inline-flex items-center gap-1 text-xs font-bold text-teal-700 hover:underline"
                      >
                        <Target className="h-3.5 w-3.5" />
                        <span>Luyện chủ điểm này (Test 04) →</span>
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
