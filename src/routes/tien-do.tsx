import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Page } from "@/components/site-chrome";
import { TONES, TOPIC_TONE, TopicLegend } from "@/components/score-level";
import { getTopicMeta, loadTopic, TOPICS } from "@/data/topics";
import { isInAppBrowser, signInWithGoogle, signOutUser, useAuthUser } from "@/lib/auth";
import { isFirebaseConfigured } from "@/lib/firebase";
import {
  clearProgress,
  DAILY_GOAL,
  getAllWrongItems,
  getTopicProgress,
  recordAnswer,
  useProgress,
  useSyncStatus,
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
  const { user, ready: authReady } = useAuthUser();
  const syncStatus = useSyncStatus();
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
          <div className="sticky top-0 z-20 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-300 bg-rose-50/95 px-4 py-2.5 backdrop-blur dark:border-rose-900 dark:bg-rose-950/80">
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => setReviewQueue(null)}
                className="rounded-md border border-border bg-background px-2.5 py-1 text-xs font-semibold hover:bg-secondary"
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
                className="rounded-md border border-border bg-background px-2.5 py-1 text-xs font-semibold disabled:opacity-40"
              >
                ‹ Trước
              </button>
              <button
                type="button"
                disabled={reviewIdx >= reviewQueue.length - 1}
                onClick={() => setReviewIdx((v) => Math.min(reviewQueue.length - 1, v + 1))}
                className="rounded-md border border-border bg-background px-2.5 py-1 text-xs font-semibold disabled:opacity-40"
              >
                Sau ›
              </button>
            </div>
          </div>

          <div className="grid gap-5 lg:grid-cols-12 lg:items-start">
            <div className="rounded-xl border border-border bg-card lg:sticky lg:top-20 lg:col-span-7">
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

            <div className="rounded-xl border border-border bg-card p-4 shadow-sm lg:col-span-5">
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
                    : "border-border hover:border-primary/60 hover:bg-secondary/60";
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
                      className={`rounded-lg border px-3 py-2 text-left text-sm transition ${state}`}
                    >
                      <span className="font-bold">({o.k})</span> {o.t}
                    </button>
                  );
                })}
              </div>

              {p && item.answer ? (
                <div
                  className={`mt-4 space-y-1.5 rounded-lg border p-3 text-sm ${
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
                      className="mt-2 rounded-md bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground"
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
      <section className="mx-auto max-w-6xl px-4 py-10 space-y-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-3xl font-extrabold md:text-4xl">Tiến độ & Ôn câu sai</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Lưu tự động trên trình duyệt · Làm đúng lại câu sai để xóa khỏi danh sách cần ôn.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              to="/tu-vung"
              className="rounded-md border border-primary/40 bg-primary/10 px-4 py-2 text-sm font-semibold text-primary transition hover:bg-primary hover:text-primary-foreground"
            >
              📚 Ôn từ vựng ({Object.keys(store.vocab).length} đã ghi nhận)
            </Link>
            {allWrong.length > 0 ? (
              <button
                type="button"
                disabled={loadingFix}
                onClick={startGlobalFix}
                className="rounded-md bg-rose-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-rose-500 disabled:opacity-60"
              >
                {loadingFix ? "Đang tải..." : `🎯 Ôn toàn bộ ${allWrong.length} câu sai`}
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
                className="rounded-md border border-border px-3 py-2 text-xs font-semibold text-muted-foreground hover:bg-secondary hover:text-foreground"
              >
                Đặt lại tiến độ
              </button>
            ) : null}
          </div>
        </div>

        {/* Trạng thái đồng bộ Firebase / Gmail */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card px-4 py-3 text-sm">
          {!isFirebaseConfigured ? (
            <p className="text-muted-foreground">
              💾 Đang lưu cục bộ trên trình duyệt (chưa cấu hình <code className="text-xs">.env.local</code> cho Firebase).
            </p>
          ) : authReady && user ? (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-semibold text-emerald-700 dark:text-emerald-300">
                  {syncStatus === "syncing"
                    ? "⏳ Đang đồng bộ..."
                    : syncStatus === "error"
                    ? "⚠️ Mất kết nối — đang lưu tạm trên máy"
                    : "☁️ Đã đồng bộ Firebase"}
                </span>
                <span className="text-muted-foreground">· {user.email}</span>
              </div>
              <button
                type="button"
                onClick={() => void signOutUser()}
                className="rounded-md border border-border px-3 py-1 text-xs font-semibold hover:bg-secondary"
              >
                Đăng xuất
              </button>
            </>
          ) : (
            <>
              <p className="text-muted-foreground">
                💾 Đang lưu trên máy này. Đăng nhập Gmail để đồng bộ tiến độ giữa các thiết bị.
              </p>
              <button
                type="button"
                onClick={() => {
                  if (isInAppBrowser()) {
                    window.alert("Vui lòng mở bằng Chrome hoặc Safari để đăng nhập Google.");
                    return;
                  }
                  void signInWithGoogle();
                }}
                className="rounded-md bg-primary px-3.5 py-1.5 text-xs font-semibold text-primary-foreground hover:bg-primary/90"
              >
                Đăng nhập Gmail
              </button>
            </>
          )}
        </div>

        {/* Thống kê nhanh */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-border bg-card p-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Tổng câu đã làm
            </p>
            <p className="mt-1 font-display text-3xl font-extrabold">{totalAnswered}</p>
          </div>
          <div className="rounded-xl border border-border bg-card p-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Tỉ lệ đúng hiện tại
            </p>
            <p className="mt-1 font-display text-3xl font-extrabold text-emerald-600 dark:text-emerald-400">
              {totalAnswered > 0 ? `${accuracy}%` : "—"}
            </p>
          </div>
          <div className="rounded-xl border border-border bg-card p-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Câu còn sai
            </p>
            <p className="mt-1 font-display text-3xl font-extrabold text-rose-600 dark:text-rose-400">
              {allWrong.length}
            </p>
          </div>
          <div className="rounded-xl border border-border bg-card p-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Hôm nay
            </p>
            <p className="mt-1 font-display text-3xl font-extrabold">
              {store.daily.count}
              <span className="text-base font-normal text-muted-foreground">/{DAILY_GOAL} câu</span>
            </p>
          </div>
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
                  className={`flex flex-col justify-between rounded-xl border p-4 ${tone.card}`}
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
                      className="rounded border border-border bg-background px-2.5 py-1 text-xs font-semibold hover:bg-secondary"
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
