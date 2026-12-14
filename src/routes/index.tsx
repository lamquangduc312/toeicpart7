import { createFileRoute } from "@tanstack/react-router";
import { Page } from "@/components/site-chrome";
import { TopicCard } from "@/components/topic-card";
import { TOPICS } from "@/data/topics";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "TOEIC ETS Part 7 theo chuyên đề — Thực học tình huống doanh nghiệp" },
      {
        name: "description",
        content:
          "Phương pháp thực học TOEIC Part 7 theo 16 chuyên đề: đề ETS gốc, dịch song ngữ, dấu vết đáp án, bẫy ETS và từ vựng doanh nghiệp.",
      },
      { property: "og:title", content: "TOEIC ETS Part 7 theo chuyên đề" },
      {
        property: "og:description",
        content:
          "Học đọc hiểu Part 7 qua các tình huống doanh nghiệp thật — bán lẻ TMĐT, bảo trì cơ sở vật chất, ESG, hợp đồng, logistics, tài chính, nhân sự.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

const STEPS = [
  { t: "Đọc đề ETS gốc", d: "Bài đọc đơn, kép, ba văn bản đúng chuẩn đề thi — e-mail, hợp đồng, hóa đơn, thông cáo." },
  { t: "Làm bài & nhận phản hồi ngay", d: "Chọn đáp án, xem dấu vết trong bài đọc, cách diễn đạt tương đương và lý do mỗi phương án sai." },
  { t: "Hiểu như người trong nghề", d: "Dịch song ngữ từng câu, sơ đồ quy trình nghiệp vụ và tóm tắt Feynman giúp hiểu bản chất tình huống." },
  { t: "Ghi nhớ chủ động", d: "Bảng truy xuất 5 giây và bộ thuật ngữ — paraphrase sẵn sàng nạp vào Anki để ôn lặp lại." },
];

const STEP_COLORS = [
  "border-pink-200 bg-pink-50 text-pink-600 dark:border-pink-800/60 dark:bg-pink-950/35 dark:text-pink-300",
  "border-orange-200 bg-orange-50 text-orange-600 dark:border-amber-800/60 dark:bg-amber-950/35 dark:text-amber-300",
  "border-teal-200 bg-teal-50 text-teal-600 dark:border-teal-800/60 dark:bg-teal-950/35 dark:text-teal-300",
  "border-sky-200 bg-sky-50 text-sky-600 dark:border-sky-800/60 dark:bg-sky-950/35 dark:text-sky-300",
];

const WHY_ICONS = ["🗂️", "🏢", "🪤"];

const WHY = [
  ["Theo chuyên đề, không theo đề", "Gom các bài cùng một lĩnh vực để từ vựng và mô-típ câu hỏi lặp lại, nhớ sâu và nhanh hơn."],
  ["Tình huống doanh nghiệp thật", "Hoàn tiền trừ đúp, phạt SLA, container bị giữ, đối soát công nợ — gặp trong đề và cả trong công việc."],
  ["Học bẫy, không học mẹo", "Mỗi phương án sai được gọi tên bẫy ETS để bạn nhận ra nó ở bất kỳ đề nào."],
];

function Index() {
  return (
    <Page>
      <section id="chuyen-de-section" className="mx-auto w-full max-w-[1720px] px-3 pb-12 pt-5 sm:px-6 sm:pt-6 lg:px-8 xl:px-10">
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3 lg:gap-5 xl:grid-cols-4">
          {TOPICS.map((t, i) => (
            <TopicCard key={t.slug} topic={t} index={i} />
          ))}
        </div>
      </section>

      <section id="cach-hoc" className="scroll-mt-20 border-y-2 border-orange-100 bg-white/80 py-12 dark:border-slate-800 dark:bg-slate-900/60 md:py-16">
        <div className="mx-auto w-full max-w-[1720px] px-3 sm:px-6 lg:px-8 xl:px-10">
          <h2 className="font-display text-2xl font-extrabold leading-tight sm:text-3xl md:text-4xl">
            4 bước trong <span className="text-sky-600 dark:text-sky-400">mỗi bài học</span>
          </h2>
          <ol className="mt-8 grid gap-6 md:mt-10 md:grid-cols-4">
            {STEPS.map((s, i) => (
              <li key={s.t} className={`rounded-3xl border-2 p-5 ${STEP_COLORS[i]}`}>
                <span className="grid h-10 w-10 place-items-center rounded-2xl bg-white font-display text-xl font-extrabold shadow-sm dark:bg-slate-800 dark:text-white">
                  {i + 1}
                </span>
                <h3 className="mt-3 font-display text-lg font-extrabold text-slate-800 dark:text-white">{s.t}</h3>
                <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300">{s.d}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="mx-auto grid w-full max-w-[1720px] gap-5 px-3 py-12 sm:px-6 md:grid-cols-3 md:py-16 lg:px-8 xl:px-10">
        {WHY.map(([t, d], i) => (
          <div key={t} className="card p-6">
            <span className="text-3xl">{WHY_ICONS[i]}</span>
            <h3 className="mt-2 font-display text-xl font-extrabold">{t}</h3>
            <p className="mt-2 text-muted-foreground">{d}</p>
          </div>
        ))}
      </section>
    </Page>
  );
}
