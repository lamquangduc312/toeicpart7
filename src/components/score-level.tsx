import type { RoundSummary, TopicLevel } from "@/lib/progress";

/**
 * Bảng màu thống nhất cho mức độ thành thạo (tham chiếu hệ thống ScoreLevel của toanlop5).
 */
export const TONES = {
  good: {
    card: "border-emerald-400/80 bg-emerald-50/70 dark:bg-emerald-950/25",
    badge: "bg-emerald-600 text-white",
    text: "text-emerald-700 dark:text-emerald-300",
    bar: "bg-emerald-500",
  },
  ok: {
    card: "border-sky-400/80 bg-sky-50/70 dark:bg-sky-950/25",
    badge: "bg-sky-600 text-white",
    text: "text-sky-700 dark:text-sky-300",
    bar: "bg-sky-500",
  },
  low: {
    card: "border-amber-400/80 bg-amber-50/70 dark:bg-amber-950/25",
    badge: "bg-amber-500 text-white",
    text: "text-amber-800 dark:text-amber-300",
    bar: "bg-amber-500",
  },
  bad: {
    card: "border-rose-400/80 bg-rose-50/70 dark:bg-rose-950/25",
    badge: "bg-rose-600 text-white",
    text: "text-rose-700 dark:text-rose-300",
    bar: "bg-rose-500",
  },
  none: {
    card: "border-border bg-card",
    badge: "bg-secondary text-secondary-foreground",
    text: "text-muted-foreground",
    bar: "bg-muted-foreground/30",
  },
} as const;

export type Tone = keyof typeof TONES;

export const TOPIC_TONE: Record<TopicLevel, { label: string; tone: Tone; range: string }> = {
  good: { label: "🌟 Vững", tone: "good", range: "≥ 85%" },
  ok: { label: "🙂 Khá", tone: "ok", range: "60–84%" },
  weak: { label: "💪 Cần ôn", tone: "bad", range: "< 60%" },
  few: { label: "⏳ Đang luyện", tone: "low", range: "< 5 câu" },
  none: { label: "Chưa luyện", tone: "none", range: "" },
};

export function formatScore10(score: number): string {
  return Number.isInteger(score) ? String(score) : score.toFixed(1).replace(".", ",");
}

export function TopicLegend() {
  return (
    <div className="flex flex-wrap gap-1.5 text-xs">
      {(["good", "ok", "weak", "few"] as const).map((lv) => {
        const t = TOPIC_TONE[lv];
        return (
          <span
            key={lv}
            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-medium ${TONES[t.tone].card} ${TONES[t.tone].text}`}
          >
            <span>{t.label}</span>
            {t.range ? <span className="opacity-80">{t.range}</span> : null}
          </span>
        );
      })}
    </div>
  );
}

export function ScoreRange({ summary, className = "" }: { summary?: RoundSummary | undefined; className?: string }) {
  if (!summary || summary.count < 2) return null;
  return (
    <span
      className={`inline-flex flex-wrap items-center gap-x-2 text-xs font-semibold ${className}`}
      title={`${summary.count} lần hoàn thành bài`}
    >
      <span className="text-emerald-600 dark:text-emerald-400">⬆ Cao {formatScore10(summary.best)}</span>
      <span className="text-rose-600 dark:text-rose-400">⬇ Thấp {formatScore10(summary.worst)}</span>
    </span>
  );
}
