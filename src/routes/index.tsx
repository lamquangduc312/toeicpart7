import { createFileRoute, Link } from "@tanstack/react-router";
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
  "border-pink-200 bg-pink-50 text-pink-600",
  "border-orange-200 bg-orange-50 text-orange-600",
  "border-teal-200 bg-teal-50 text-teal-600",
  "border-indigo-200 bg-indigo-50 text-indigo-600",
];

const WHY_ICONS = ["🗂️", "🏢", "🪤"];

const WHY = [
  ["Theo chuyên đề, không theo đề", "Gom các bài cùng một lĩnh vực để từ vựng và mô-típ câu hỏi lặp lại, nhớ sâu và nhanh hơn."],
  ["Tình huống doanh nghiệp thật", "Hoàn tiền trừ đúp, phạt SLA, container bị giữ, đối soát công nợ — gặp trong đề và cả trong công việc."],
  ["Học bẫy, không học mẹo", "Mỗi phương án sai được gọi tên bẫy ETS để bạn nhận ra nó ở bất kỳ đề nào."],
];

function Index() {
  const totalLessons = TOPICS.reduce((n, t) => n + t.stats.lessons, 0);
  return (
    <Page>
      <section className="mx-auto max-w-6xl px-4 py-6 md:py-8">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-2 sm:gap-3">
            <span className="chip hidden whitespace-nowrap bg-orange-100 px-3 py-1 text-orange-700 sm:inline-flex">
              ✨ Phương pháp thực học mới
            </span>
            <a
              href="#chuyen-de-section"
              className="btn btn-pink flex-1 px-3 py-1.5 text-sm sm:flex-none sm:px-4 sm:text-base"
            >
              🚀 Bắt đầu học ngay
            </a>
            <a
              href="#cach-hoc"
              className="btn btn-white flex-1 px-3 py-1.5 text-sm sm:flex-none sm:px-4 sm:text-base"
            >
              Cách học hoạt động
            </a>
          </div>
          <dl className="grid grid-cols-3 gap-2 sm:flex sm:items-center">
            {(
              [
                [TOPICS.length, "chuyên đề", ""],
                [totalLessons, "bài", " thực hành"],
                [totalLessons * 5, "câu", " hỏi ETS"],
              ] as const
            ).map(([n, l, more], i) => (
              <div
                key={String(l)}
                className="card flex items-baseline justify-center gap-1 whitespace-nowrap rounded-2xl px-2 py-1.5 sm:gap-1.5 sm:px-3"
              >
                <dt
                  className={`font-display text-xl font-extrabold leading-none sm:text-2xl ${["text-pink-500", "text-orange-500", "text-indigo-600"][i]}`}
                >
                  {n}
                </dt>
                <dd className="text-xs text-muted-foreground sm:text-sm">
                  {l}
                  {more ? <span className="hidden sm:inline">{more}</span> : null}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section id="chuyen-de-section" className="mx-auto max-w-6xl px-4 pb-12 pt-2">
        <div className="flex items-end justify-between gap-4">
          <div className="min-w-0">
            <h2 className="font-display text-2xl font-extrabold sm:text-3xl md:text-4xl">
              16 Chuyên đề TOEIC Part 7
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Bao quát toàn bộ các tình huống nghiệp vụ: TMĐT, bảo trì, ESG, hợp đồng, IT, logistics, tài chính, nhân sự.
            </p>
          </div>
          <Link to="/chuyen-de" className="btn btn-sm btn-white hidden shrink-0 text-sm sm:inline-flex">
            Xem tất cả ({TOPICS.length}) →
          </Link>
        </div>
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {TOPICS.map((t, i) => (
            <TopicCard key={t.slug} topic={t} index={i} />
          ))}
        </div>
      </section>

      <section id="cach-hoc" className="scroll-mt-20 border-y-2 border-orange-100 bg-white/80 py-12 md:py-16">
        <div className="mx-auto max-w-6xl px-4">
          <h2 className="font-display text-2xl font-extrabold leading-tight sm:text-3xl md:text-4xl">
            4 bước trong <span className="text-indigo-600">mỗi bài học</span>
          </h2>
          <ol className="mt-8 grid gap-6 md:mt-10 md:grid-cols-4">
            {STEPS.map((s, i) => (
              <li key={s.t} className={`rounded-3xl border-2 p-5 ${STEP_COLORS[i]}`}>
                <span className="grid h-10 w-10 place-items-center rounded-2xl bg-white font-display text-xl font-extrabold shadow-sm">
                  {i + 1}
                </span>
                <h3 className="mt-3 font-display text-lg font-extrabold text-slate-800">{s.t}</h3>
                <p className="mt-1.5 text-sm text-slate-600">{s.d}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="mx-auto grid max-w-6xl gap-5 px-4 py-12 md:grid-cols-3 md:py-16">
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
