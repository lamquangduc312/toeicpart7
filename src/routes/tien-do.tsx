import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Page } from "@/components/site-chrome";
import { TONES, TOPIC_TONE, TopicLegend } from "@/components/score-level";
import { getTopicMeta, loadTopic, TOPICS } from "@/data/topics";
import { isGmailUser, useAuthUser } from "@/lib/auth";
import { ET24_CATEGORIES, PACE_BENCHMARKS, type Et24CategoryId } from "@/lib/et24";
import {
  clearProgress,
  DAILY_GOAL,
  getAllWrongItems,
  getEt24Analytics,
  getTopicProgress,
  recordAnswer,
  useProgress,
} from "@/lib/progress";
import { parseTopic, passageItems, type Answer, type Lesson, type Question } from "@/lib/topic-parser";

export const Route = createFileRoute("/tien-do")({
  head: () => ({
    meta: [
      { title: "Tiến độ & Ôn câu sai — TOEIC ETS Part 7" },
      { name: "description", content: "Theo dõi tiến độ học theo 16 chuyên đề và ôn lại các câu còn sai." },
    ],
  }),
  component: ProgressPage,
});

interface LoadedWrongItem {
  slug: string;
  topicName: string;
  lessonIdx: number;
  lesson: Lesson;
  question: Question;
  answer?: Answer | undefined;
}

function ProgressPage() {
  const store = useProgress();
  const { user, ready } = useAuthUser();
  const gmailOk = ready && isGmailUser(user);
  const et24 = useMemo(() => getEt24Analytics(store), [store]);
  const allWrong = useMemo(() => getAllWrongItems(store), [store]);
  const allAnswered = Object.values(store.questions);
  const totalAnswered = allAnswered.length;
  const totalCorrect = allAnswered.filter((q) => q.correct).length;
  const accuracy = totalAnswered > 0 ? Math.round((totalCorrect / totalAnswered) * 100) : 0;

  const [reviewQueue, setReviewQueue] = useState<LoadedWrongItem[] | null>(null);
  const [reviewIdx, setReviewIdx] = useState(0);
  const [picked, setPicked] = useState<Record<string, string>>({});
  const [loadingFix, setLoadingFix] = useState(false);

  const startGlobalFix = async () => {
    if (allWrong.length === 0) return;
    setLoadingFix(true);
    try {
      const slugs = [...new Set(allWrong.map((w) => w.slug))];
      const parsedMap = new Map<string, ReturnType<typeof parseTopic>>();
      await Promise.all(
        slugs.map(async (slug) => {
          const data = await loadTopic(slug);
          parsedMap.set(slug, parseTopic(data));
        })
      );
      const items: LoadedWrongItem[] = [];
      for (const w of allWrong) {
        const parsed = parsedMap.get(w.slug);
        const lesson = parsed?.lessons[w.lessonIdx];
        const question = lesson?.questions.find((q) => q.no === w.questionNo);
        if (!lesson || !question) continue;
        items.push({
          slug: w.slug,
          topicName: getTopicMeta(w.slug)?.name ?? w.slug,
          lessonIdx: w.lessonIdx,
          lesson,
          question,
          answer: lesson.answers.find((a) => a.no === w.questionNo),
        });
      }
      setReviewQueue(items);
      setReviewIdx(0);
      setPicked({});
    } finally {
      setLoadingFix(false);
    }
  };

  const reviewItem = reviewQueue?.[Math.min(reviewIdx, reviewQueue.length - 1)];
  if (reviewQueue && reviewItem) {
    const item = reviewItem;
    const key = `${item.slug}:${item.lessonIdx}:${item.question.no}`;
    const p = picked[key];
    const isRight = p && item.answer && p === item.answer.k;
    const part1 = item.lesson.parts[0];
    const sub11 = part1?.subs.find((s) => s.id === "1.1");
    const passageRaw = passageItems(sub11 ? sub11.items : part1?.items ?? []);

    return (
      <Page>
        <section className="mx-auto max-w-7xl px-4 py-6 space-y-4">
          <div className="sticky top-[var(--header-h,0px)] z-20 flex flex-wrap items-center justify-between gap-2 rounded-2xl border-2 border-rose-200 bg-rose-50/95 px-4 py-2.5 backdrop-blur dark:border-rose-900 dark:bg-rose-950/80">
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => setReviewQueue(null)}
                className="btn btn-sm btn-white"
              >
                ← Quay lại Tiến độ
              </button>
              <span className="font-display text-sm font-extrabold text-rose-800 dark:text-rose-200 sm:text-base">
                🎯 Ôn câu sai ({reviewIdx + 1}/{reviewQueue.length}) · {item.topicName}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={reviewIdx === 0}
                onClick={() => setReviewIdx((v) => Math.max(0, v - 1))}
                className="btn btn-sm btn-white disabled:opacity-40"
              >
                ‹ Trước
              </button>
              <button
                type="button"
                disabled={reviewIdx >= reviewQueue.length - 1}
                onClick={() => setReviewIdx((v) => Math.min(reviewQueue.length - 1, v + 1))}
                className="btn btn-sm btn-white disabled:opacity-40"
              >
                Sau ›
              </button>
            </div>
          </div>

          <div className="grid gap-5 lg:grid-cols-12 lg:items-start">
            <div className="card lg:sticky lg:top-20 lg:col-span-7">
              <div className="border-b border-border bg-muted/40 px-4 py-2.5 font-display text-sm font-extrabold text-primary">
                📜 Bài {item.lesson.n}: {item.lesson.label} ({item.lesson.qr})
              </div>
              <div className="max-h-[55vh] overflow-y-auto p-4 space-y-2 lg:max-h-[calc(100vh-14rem)]">
                {passageRaw.map((x, k) =>
                  typeof x === "string" ? (
                    <p key={k} className="text-sm leading-relaxed">
                      {x}
                    </p>
                  ) : null
                )}
              </div>
            </div>

            <div className="card p-4 shadow-sm lg:col-span-5">
              <p className="font-semibold text-foreground">
                {item.question.no}. {item.question.stem}
              </p>
              <div className="mt-3 grid gap-2">
                {item.question.options.map((o) => {
                  const state = p
                    ? o.k === item.answer?.k
                      ? "border-emerald-500 bg-emerald-50 text-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-200"
                      : o.k === p
                      ? "border-rose-400 bg-rose-50 text-rose-900 dark:bg-rose-950/30 dark:text-rose-200"
                      : "border-border opacity-70"
                    : "border-orange-100 bg-white hover:border-sky-400 hover:bg-sky-50/60 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-100 dark:hover:border-sky-400 dark:hover:bg-sky-950/50";
                  return (
                    <button
                      key={o.k}
                      type="button"
                      disabled={!!p}
                      onClick={() => {
                        const ok = item.answer ? o.k === item.answer.k : false;
                        setPicked((prev) => ({ ...prev, [key]: o.k }));
                        recordAnswer(item.slug, item.lessonIdx, item.question.no, o.k, ok);
                      }}
                      className={`rounded-2xl border-2 border-b-4 px-3 py-2 text-left text-sm transition ${state}`}
                    >
                      <span className="font-bold">({o.k})</span> {o.t}
                    </button>
                  );
                })}
              </div>

              {p && item.answer ? (
                <div
                  className={`animate-pop mt-4 space-y-1.5 rounded-2xl border-2 p-3 text-sm ${
                    isRight
                      ? "border-emerald-300 bg-emerald-50/70 dark:border-emerald-900 dark:bg-emerald-950/25"
                      : "border-rose-300 bg-rose-50/70 dark:border-rose-900 dark:bg-rose-950/25"
                  }`}
                >
                  <p className="font-bold">
                    {isRight
                      ? "🎉 Đã sửa đúng! Câu này sẽ rời khỏi danh sách câu sai."
                      : `❌ Chưa đúng — Đáp án: (${item.answer.k})`}
                  </p>
                  {item.answer.trace ? (
                    <p>
                      <b>Dấu vết:</b> {item.answer.trace}
                    </p>
                  ) : null}
                  {item.answer.expl ? (
                    <p>
                      <b>Giải thích:</b> {item.answer.expl}
                    </p>
                  ) : null}
                  {reviewIdx < reviewQueue.length - 1 ? (
                    <button
                      type="button"
                      onClick={() => setReviewIdx(reviewIdx + 1)}
                      className="mt-2 btn btn-sm btn-indigo"
                    >
                      Câu sai tiếp theo →
                    </button>
                  ) : null}
                </div>
              ) : null}
            </div>
          </div>
        </section>
      </Page>
    );
  }

  return (
    <Page>
      <section className="w-full space-y-5 px-3 py-5 sm:px-5 lg:px-6">
        {/* Thống kê nhanh + nút hành động trên 1 dòng ngang full màn hình */}
        <div className="flex flex-col gap-3 xl:flex-row xl:items-stretch">
          <div className="grid flex-1 grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="card flex items-center justify-between gap-2 px-4 py-3">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground sm:text-xs">
                Tổng câu đã làm
              </p>
              <p className="font-display text-2xl font-extrabold sm:text-3xl">{totalAnswered}</p>
            </div>
            <div className="card flex items-center justify-between gap-2 px-4 py-3">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground sm:text-xs">
                Tỉ lệ đúng
              </p>
              <p className="font-display text-2xl font-extrabold text-emerald-600 dark:text-emerald-400 sm:text-3xl">
                {totalAnswered > 0 ? `${accuracy}%` : "—"}
              </p>
            </div>
            <div className="card flex items-center justify-between gap-2 px-4 py-3">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground sm:text-xs">
                Câu còn sai
              </p>
              <p className="font-display text-2xl font-extrabold text-rose-600 dark:text-rose-400 sm:text-3xl">
                {allWrong.length}
              </p>
            </div>
            <div className="card flex items-center justify-between gap-2 px-4 py-3">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground sm:text-xs">
                Hôm nay
              </p>
              <p className="font-display text-2xl font-extrabold sm:text-3xl">
                {store.daily.count}
                <span className="text-sm font-normal text-muted-foreground">/{DAILY_GOAL}</span>
              </p>
            </div>
          </div>

          <div className="flex shrink-0 flex-wrap items-center justify-end gap-2 xl:flex-nowrap">
            <Link
              to="/tu-vung"
              className="btn btn-white whitespace-nowrap text-sm text-sky-700 dark:text-sky-300"
            >
              📚 <span className="sm:hidden">Từ vựng</span><span className="hidden sm:inline">Ôn từ vựng</span> ({Object.keys(store.vocab).length}<span className="hidden 2xl:inline"> đã ghi nhận</span>)
            </Link>
            {allWrong.length > 0 ? (
              <button
                type="button"
                disabled={loadingFix}
                onClick={startGlobalFix}
                className="btn btn-rose whitespace-nowrap text-sm disabled:opacity-60"
              >
                {loadingFix ? "Đang tải..." : `🎯 Ôn ${allWrong.length} câu sai`}
              </button>
            ) : null}
            {totalAnswered > 0 ? (
              <button
                type="button"
                onClick={() => {
                  if (window.confirm("Xóa toàn bộ tiến độ làm bài đã lưu trên máy này?")) {
                    clearProgress();
                  }
                }}
                className="btn btn-sm btn-white whitespace-nowrap text-muted-foreground"
              >
                Đặt lại<span className="hidden sm:inline"> tiến độ</span>
              </button>
            ) : null}
          </div>
        </div>

        {/* ET24 Reading (620 -> 750) */}
        <div className="space-y-4 rounded-3xl border-2 border-amber-200 bg-gradient-to-br from-amber-50/60 via-white to-sky-50/40 p-4 dark:border-slate-700 dark:from-slate-900 dark:via-slate-900 dark:to-sky-950/40 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-extrabold text-slate-900 dark:text-white sm:text-xl">
                🎯 Tiến độ Luyện đề ET24 Reading (620 → 750)
              </h2>
              <p className="mt-1 text-xs text-slate-600 dark:text-slate-300 sm:text-sm">
                Theo dõi điểm RC quy đổi (5–495), tốc độ từng Part và chủ điểm sai nhiều (dành riêng cho tài khoản Gmail).
              </p>
            </div>
            <Link to="/et24" className="btn btn-sm btn-indigo">
              Vào luyện đề ET24 →
            </Link>
          </div>

          {!gmailOk ? (
            <div className="rounded-2xl border border-amber-200 bg-white p-4 text-xs text-slate-600 dark:border-amber-700/60 dark:bg-slate-800/80 dark:text-slate-200 sm:text-sm">
              Bạn chưa đăng nhập bằng tài khoản <strong>@gmail.com</strong>. Hãy vào mục{" "}
              <Link to="/et24" className="font-bold text-sky-600 underline dark:text-sky-300">
                ET24
              </Link>{" "}
              và đăng nhập Gmail để mở khóa luyện đề và phân tích điểm yếu.
            </div>
          ) : et24.totalAnswered === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-4 text-xs text-slate-600 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-200 sm:text-sm">
              Bạn chưa làm câu nào trong bộ đề ET24. Hãy bắt đầu với{" "}
              <Link to="/et24/$testId" params={{ testId: "test-04" }} className="font-bold text-sky-600 underline dark:text-sky-300">
                ET24 Reading — Test 04 (100 câu)
              </Link>{" "}
              để hệ thống đo điểm RC và tốc độ ban đầu!
            </div>
          ) : (
            <div className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-4">
                <div className="rounded-2xl border border-sky-200 bg-white p-3.5 dark:border-sky-800/60 dark:bg-slate-800/80">
                  <p className="text-[11px] font-bold uppercase text-slate-500 dark:text-slate-300">Điểm RC cao nhất</p>
                  <p className="mt-1 font-display text-2xl font-extrabold text-sky-700 dark:text-sky-300">
                    {et24.bestRcScore > 0 ? et24.bestRcScore : "—"}
                    <span className="text-xs font-normal text-slate-400"> /495</span>
                  </p>
                </div>
                {([5, 6, 7] as const).map((p) => {
                  const ps = et24.partStats[p];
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
                          <strong className={ps.avgTimeSec <= bench.targetSec ? "text-emerald-600 dark:text-emerald-400" : "text-amber-600 dark:text-amber-400"}>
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

              {et24.categoryStats.filter((c) => c.wrong > 0).length > 0 ? (
                <div className="rounded-2xl border border-rose-200 bg-white p-4 dark:border-rose-900/60 dark:bg-slate-800/60">
                  <h3 className="text-xs font-extrabold uppercase tracking-wide text-rose-700 dark:text-rose-300">
                    Chủ điểm hay sai cần ôn tập
                  </h3>
                  <div className="mt-3 grid gap-3 md:grid-cols-2">
                    {et24.categoryStats
                      .filter((c) => c.wrong > 0)
                      .slice(0, 4)
                      .map((c) => {
                        const meta = ET24_CATEGORIES[c.category as Et24CategoryId];
                        if (!meta) return null;
                        return (
                          <div key={c.category} className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-700 dark:bg-slate-900/80">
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
        </div>

        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-2xl font-extrabold">Mức thành thạo theo chuyên đề</h2>
            <TopicLegend />
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {TOPICS.map((t, idx) => {
              const prog = getTopicProgress(store, t.slug);
              const toneInfo = TOPIC_TONE[prog.level];
              const tone = TONES[toneInfo.tone];
              const totalQ = t.stats.questions ?? t.stats.lessons * 5;
              const pct = totalQ > 0 ? Math.min(100, Math.round((prog.answered / totalQ) * 100)) : 0;

              return (
                <div
                  key={t.slug}
                  className={`flex flex-col justify-between rounded-3xl border-2 p-4 shadow-[0_12px_30px_-18px_rgba(234,88,12,0.45)] ${tone.card}`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display text-sm font-extrabold text-muted-foreground">
                        #{String(idx + 1).padStart(2, "0")}
                      </span>
                      <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${tone.badge}`}>
                        {toneInfo.label}
                        {prog.accuracy !== null ? ` · ${Math.round(prog.accuracy * 100)}%` : ""}
                      </span>
                    </div>
                    <h3 className="mt-1.5 font-display text-base font-extrabold">{t.name}</h3>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {prog.answered}/{totalQ} câu · {prog.wrongItems.length} câu còn sai
                    </p>
                    <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-secondary">
                      <div className={`h-full ${tone.bar}`} style={{ width: `${pct}%` }} />
                    </div>
                  </div>

                  <div className="mt-3 flex flex-wrap gap-2 pt-2">
                    {prog.wrongItems.length > 0 ? (
                      <Link
                        to="/chuyen-de/$slug"
                        params={{ slug: t.slug }}
                        search={{ tab: "practice", mode: "fix" }}
                        className="rounded bg-rose-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-rose-500"
                      >
                        🎯 Ôn {prog.wrongItems.length} lỗi
                      </Link>
                    ) : null}
                    <Link
                      to="/chuyen-de/$slug"
                      params={{ slug: t.slug }}
                      search={{ tab: "practice" }}
                      className="btn btn-sm btn-white"
                    >
                      Luyện đề →
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </Page>
  );
}
