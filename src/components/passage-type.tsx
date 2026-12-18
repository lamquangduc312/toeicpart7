/**
 * Nhãn loại đoạn văn Part 7 dùng chung cho tab Test, Chuyên đề và Tiến độ (phương án B: giữ tên ETS).
 * Mỗi loại 1 màu cố định ở mọi nơi: Single = xanh ngọc, Double = tím, Triple = cam; Part 6 = xám.
 */
export type PassageKind = "single" | "double" | "triple" | "part6";

export const PASSAGE_KIND_LABEL: Record<PassageKind, string> = {
  single: "Single",
  double: "Double",
  triple: "Triple",
  part6: "Part 6",
};

const CHIP: Record<PassageKind, string> = {
  single: "bg-teal-100 text-teal-900 dark:bg-teal-900/70 dark:text-teal-100",
  double: "bg-violet-100 text-violet-900 dark:bg-violet-900/70 dark:text-violet-100",
  triple: "bg-orange-100 text-orange-900 dark:bg-orange-900/70 dark:text-orange-100",
  part6: "bg-slate-100 text-slate-800 dark:bg-slate-700 dark:text-slate-100",
};

/** Màu chấm nhỏ (dùng trên chip chọn bài học). */
export const PASSAGE_KIND_DOT: Record<PassageKind, string> = {
  single: "bg-teal-500",
  double: "bg-violet-500",
  triple: "bg-orange-500",
  part6: "bg-slate-400",
};

/** Câu Part 7 theo cấu trúc đề ETS: 147–175 Single, 176–185 Double, 186–200 Triple. */
export function passageKindOfQuestion(no: number): PassageKind | null {
  if (no >= 147 && no <= 175) return "single";
  if (no >= 176 && no <= 185) return "double";
  if (no >= 186 && no <= 200) return "triple";
  return null;
}

/** Nhận loại đoạn từ chữ trong dữ liệu ("ETS TOEIC Part 7 - Double Passage (...)"). */
export function passageKindFromText(text: string): PassageKind | null {
  if (/triple/i.test(text)) return "triple";
  if (/double/i.test(text)) return "double";
  if (/single/i.test(text)) return "single";
  // Không ghi loại đoạn → suy ra từ số câu đầu tiên ("Questions 191-195" → Triple)
  const first = text.match(/Questions?\s+(\d{3})/i)?.[1];
  return first ? passageKindOfQuestion(Number(first)) : null;
}

export function PassageTypeChip({ kind, className = "" }: { kind: PassageKind; className?: string }) {
  return (
    <span
      className={`inline-flex shrink-0 items-center rounded-full px-2 py-0.5 text-[11px] font-bold leading-none sm:text-xs ${CHIP[kind]} ${className}`}
    >
      {PASSAGE_KIND_LABEL[kind]}
    </span>
  );
}

/** "Questions 176-180 refer to …" → "Q176–180". */
export function shortQuestionRange(header: string): string | null {
  const m = header.match(/Questions?\s+(\d+)(?:\s*[-–]\s*(\d+))?/i);
  if (!m) return null;
  return m[2] ? `Q${m[1]}–${m[2]}` : `Q${m[1]}`;
}

/**
 * Tên các văn bản trong câu dẫn ETS: "…refer to the following article and e-mail." → ["article", "e-mail"];
 * "…the following e-mail, review, and notice." → ["e-mail", "review", "notice"].
 */
export function docNamesFromHeader(header: string): string[] {
  const m = header.match(/following\s+(.+?)\.?\s*$/i);
  if (!m?.[1]) return [];
  return m[1]
    .split(/\s*,\s*(?:and\s+)?|\s+and\s+/i)
    .map((s) => s.replace(/^(?:an?|the)\s+/i, "").trim())
    .filter(Boolean);
}

/** "Test 1, Questions 181 - 185" trong dòng nguồn chuyên đề → "Test 1 · Q181–185". */
export function compactLessonSource(src: string): string {
  const test = src.match(/Test\s*(\d+)/i)?.[1];
  const series = src.match(/ET(?:S)?\s*(?:TOEIC\s*)?(20\d\d)/i)?.[1];
  const range = shortQuestionRange(src);
  const parts = [series ? `ETS ${series}` : "ETS", test ? `Test ${test}` : null, range].filter(Boolean);
  if (parts.length > 1) return parts.join(" · ");
  // "Nguồn: ETS TOEIC Part 7 — Triple Passage (A, B & C)" → "A, B & C" (loại đoạn đã có ở chip)
  const inner = src.match(/Passage\s*\((.+)\)\s*$/i)?.[1];
  return inner ?? src.replace(/^Nguồn:\s*/i, "");
}
