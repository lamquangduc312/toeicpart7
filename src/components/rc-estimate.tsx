import { PACE_BENCHMARKS, PART_QUESTION_COUNTS, projectRcScore, type PartPerf } from "@/lib/et24";

const fmtMin = (sec: number) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")}`;

/**
 * Thẻ "Điểm RC ước tính": quy đổi kết quả từng Part (kể cả luyện lẻ) ra điểm TOEIC Reading,
 * có tính tốc độ — nếu chậm hơn 75 phút thì các câu cuối Part 7 tính đoán bừa 25%.
 * Dùng chung cho trang Tiến độ và màn hình kết quả sau khi nộp bài.
 */
export function RcEstimateCard({
  parts,
  bestFullRc = 0,
  heading = "Điểm Reading ước tính",
}: {
  parts: Record<5 | 6 | 7, PartPerf>;
  /** Điểm RC thật của lượt làm trọn đề Full 75p tốt nhất (0 = chưa có). */
  bestFullRc?: number;
  heading?: string;
}) {
  const pr = projectRcScore(parts);
  const overTime = pr.neededSec > 75 * 60;
  const target = 380; // ~750 tổng cần ~380 RC

  return (
    <div className="rounded-2xl border border-sky-200 bg-white p-3 dark:border-sky-800/60 dark:bg-slate-800/80 sm:p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-300">{heading}</p>
          <p className="mt-0.5 font-display text-3xl font-extrabold leading-none text-sky-700 dark:text-sky-300">
            ≈ {pr.rc}
            <span className="text-sm font-semibold text-slate-500 dark:text-slate-400"> /495</span>
          </p>
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
            ~{pr.projectedCorrect}/100 câu đúng ·{" "}
            {overTime ? (
              <span className="font-semibold text-amber-700 dark:text-amber-300">
                cần {fmtMin(pr.neededSec)} &gt; 75 phút, không kịp {pr.unanswered} câu
              </span>
            ) : (
              <span className="font-semibold text-emerald-700 dark:text-emerald-300">kịp 75 phút ({fmtMin(pr.neededSec)})</span>
            )}
          </p>
        </div>
        <div className="shrink-0 text-right text-[11px] leading-tight text-slate-500 dark:text-slate-400">
          <p>
            Đủ giờ: <strong className="text-slate-800 dark:text-slate-100">{pr.rcNoTime}</strong>
          </p>
          <p className="mt-0.5">
            Full 75p: <strong className="text-slate-800 dark:text-slate-100">{bestFullRc > 0 ? bestFullRc : "—"}</strong>
          </p>
          <p className="mt-0.5">
            Mục tiêu 750: <strong className={pr.rc >= target ? "text-emerald-700 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"}>{target}+</strong>
          </p>
        </div>
      </div>

      {/* Từng Part: 1 dòng gọn — số câu, % đúng, tốc độ, điểm tương đương nếu cả bài như Part này */}
      <ul className="mt-2.5 divide-y divide-slate-100 border-t border-slate-100 text-xs dark:divide-slate-700 dark:border-slate-700">
        {([5, 6, 7] as const).map((p) => {
          const st = parts[p];
          const bench = PACE_BENCHMARKS[p];
          const acc = st.answered > 0 ? Math.round((st.correct / st.answered) * 100) : null;
          const fast = st.avgSec !== null && st.avgSec <= bench.targetSec;
          return (
            <li key={p} className="flex items-center gap-2 py-1.5">
              <span className="w-12 shrink-0 font-extrabold text-slate-800 dark:text-white">Part {p}</span>
              {acc === null ? (
                <span className="flex-1 text-slate-500 dark:text-slate-400">
                  Chưa làm · giả định ≤{bench.targetSec}s/câu
                </span>
              ) : (
                <>
                  <span className="flex-1 text-slate-600 dark:text-slate-300">
                    {st.answered} câu ·{" "}
                    <strong className="text-sky-700 dark:text-sky-300">{acc}%</strong> ·{" "}
                    {st.avgSec !== null ? (
                      <strong className={fast ? "text-emerald-700 dark:text-emerald-400" : "text-amber-700 dark:text-amber-400"}>
                        {st.avgSec}s
                      </strong>
                    ) : (
                      "—"
                    )}
                    <span className="text-slate-500 dark:text-slate-400">/≤{bench.targetSec}s</span>
                  </span>
                  <span
                    className="shrink-0 rounded-md bg-sky-50 px-1.5 py-0.5 font-bold text-sky-800 dark:bg-sky-950/60 dark:text-sky-200"
                    title={`Nếu cả bài ${PART_QUESTION_COUNTS[5] + PART_QUESTION_COUNTS[6] + PART_QUESTION_COUNTS[7]} câu đều đúng ${acc}% như Part ${p}`}
                  >
                    ≈{pr.perPartRc[p]}
                  </span>
                </>
              )}
            </li>
          );
        })}
      </ul>
      <p className="mt-1.5 text-[11px] leading-snug text-slate-500 dark:text-slate-400">
        ≈ số bên phải mỗi Part: điểm RC nếu cả bài giữ tỉ lệ đúng như Part đó.
        {pr.assumedParts.length > 0
          ? ` Part ${pr.assumedParts.join(", ")} chưa làm nên tạm tính bằng tỉ lệ đúng trung bình các Part đã làm.`
          : ""}{" "}
        Chỉ là ước tính Reading (thang 495), chưa gồm Listening.
      </p>
    </div>
  );
}
