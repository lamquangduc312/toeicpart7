import { Link } from "@tanstack/react-router";
import { TONES, TOPIC_TONE } from "@/components/score-level";
import type { TopicMeta } from "@/data/topics";
import { getTopicProgress, useProgress } from "@/lib/progress";

export function TopicCard({ topic, index }: { topic: TopicMeta; index: number }) {
  const s = topic.stats;
  const landingUrl = topic.landingUrl || `/landing/${topic.slug}.html`;
  const store = useProgress();
  const prog = getTopicProgress(store, topic.slug);
  const toneInfo = TOPIC_TONE[prog.level];
  const tone = TONES[toneInfo.tone];
  const totalQ = s.questions ?? s.lessons * 5;
  const pct = totalQ > 0 ? Math.min(100, Math.round((prog.answered / totalQ) * 100)) : 0;

  return (
    <div
      className={`group flex flex-col justify-between rounded-xl border p-5 transition hover:-translate-y-0.5 hover:border-primary hover:shadow-lg ${tone.card}`}
    >
      <div>
        <div className="flex items-start justify-between gap-2">
          <span className="font-display text-3xl font-extrabold text-accent">
            {String(index + 1).padStart(2, "0")}
          </span>
          {prog.answered > 0 ? (
            <span
              className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${tone.badge}`}
              title={`Đúng ${prog.correct}/${prog.answered} câu đã làm`}
            >
              {toneInfo.label} · {Math.round((prog.accuracy ?? 0) * 100)}%
            </span>
          ) : null}
        </div>

        <Link to="/chuyen-de/$slug" params={{ slug: topic.slug }} className="block mt-2">
          <h3 className="font-display text-xl font-extrabold text-card-foreground group-hover:text-primary transition-colors">
            {topic.name}
          </h3>
          <p className="mt-1 text-xs uppercase tracking-wide text-muted-foreground">{topic.enSub}</p>
          <p className="mt-3 text-sm text-muted-foreground leading-relaxed">{topic.desc}</p>
        </Link>

        {prog.answered > 0 ? (
          <div className="mt-3">
            <div className="flex justify-between text-[11px] font-medium text-muted-foreground mb-1">
              <span>
                Đã làm {prog.answered}/{totalQ} câu
              </span>
              {prog.wrongItems.length > 0 ? (
                <span className="font-semibold text-rose-600 dark:text-rose-400">
                  ❌ {prog.wrongItems.length} câu sai
                </span>
              ) : (
                <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                  ✅ Không còn câu sai
                </span>
              )}
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-secondary">
              <div className={`h-full transition-all ${tone.bar}`} style={{ width: `${pct}%` }} />
            </div>
          </div>
        ) : null}
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border/70 pt-3 text-xs">
        <div className="flex flex-wrap gap-1.5 font-medium">
          <span className="rounded bg-secondary px-2 py-1 text-secondary-foreground">{s.lessons} bài</span>
          {s.questions ? (
            <span className="rounded bg-secondary px-2 py-1 text-secondary-foreground">{s.questions} câu</span>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {prog.wrongItems.length > 0 ? (
            <Link
              to="/chuyen-de/$slug"
              params={{ slug: topic.slug }}
              search={{ tab: "practice", mode: "fix" }}
              className="rounded bg-rose-600 px-2.5 py-1 font-semibold text-white transition hover:bg-rose-500"
            >
              🎯 Ôn {prog.wrongItems.length} lỗi
            </Link>
          ) : (
            <Link
              to="/chuyen-de/$slug"
              params={{ slug: topic.slug }}
              search={{ tab: "practice" }}
              className="rounded bg-secondary px-2.5 py-1 font-semibold text-secondary-foreground transition hover:bg-primary hover:text-primary-foreground"
            >
              Luyện đề
            </Link>
          )}
          <a
            href={landingUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 rounded bg-primary/10 px-2.5 py-1 font-semibold text-primary transition hover:bg-primary hover:text-primary-foreground"
            title="Mở giao diện Landing Page gốc toàn màn hình"
          >
            <span>Landing</span>
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="11"
              height="11"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M15 3h6v6" />
              <path d="M10 14 21 3" />
              <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
            </svg>
          </a>
        </div>
      </div>
    </div>
  );
}
