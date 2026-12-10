import { cleanTermForLookup } from "@/lib/dictionary";
import { passageItems, type ParsedTopic } from "@/lib/topic-parser";

export interface TopicVocabItem {
  /** Mã duy nhất: `${slug}:L${lessonIdx}:${index}` hoặc `${slug}:T:${index}` */
  id: string;
  slug: string;
  lessonIdx: number;
  lessonLabel: string;
  term: string;
  ipa: string;
  paraphrases: string;
  meaning: string;
  example: string;
}

const isStr = (x: unknown): x is string => typeof x === "string";

/**
 * Tách dòng đầu của một mục từ vựng Phần 5:
 * Ví dụ: "1. Transition / Migrate  /træn.../  <=> Perform upgrade"
 * hoặc:  "BOPIS (Buy Online, Pick Up in Store)  /ˈboʊpɪs/  Click-and-Collect / ..."
 */
/** Dòng đầu mục từ phải có phiên âm /.../ – để không nhận nhầm gạch đầu dòng, câu hỏi... thành từ vựng. */
export function isVocabHeaderLine(line: string): boolean {
  return /\s\/[^/\n]{1,80}\/(?:\s|$)/.test(line);
}

/** Cùng quy tắc tách với Landing Page (renderVocab) để tên từ hai bên khớp nhau. */
const LANDING_HEAD_RE = /^(?:(\d+)\.\s*)?(.+?)\s+(\/[^/]+\/(?:\s*-\s*\/[^/]+\/)*)\s+(?:(?:<=>|=)\s*)?(.+)$/;

function parseVocabHeaderLine(line: string): {
  term: string;
  ipa: string;
  paraphrases: string;
} {
  const lm = line.trim().match(LANDING_HEAD_RE);
  if (lm && lm[2] && lm[3]) {
    return { term: lm[2].trim(), ipa: lm[3].trim(), paraphrases: (lm[4] ?? "").trim() };
  }
  let s = line.replace(/^\d+\.\s+/, "").trim();
  let paraphrases = "";

  // Tách phần paraphrase sau <=>, =, hoặc >= 2 dấu cách sau IPA
  const arrowIdx = s.search(/\s+(?:<=>|➔|=>|=)\s+/);
  if (arrowIdx >= 0) {
    const m = s.slice(arrowIdx).match(/^\s+(?:<=>|➔|=>|=)\s+(.*)$/);
    paraphrases = m?.[1]?.trim() ?? "";
    s = s.slice(0, arrowIdx).trim();
  }

  // Tìm phiên âm IPA dạng /.../
  const ipaMatches = [...s.matchAll(/\/[^/\n]{2,60}\//g)];
  let ipa = "";
  let term = s;

  if (ipaMatches.length > 0) {
    const first = ipaMatches[0]!;
    const last = ipaMatches[ipaMatches.length - 1]!;
    const firstIdx = first.index ?? 0;
    const lastEnd = (last.index ?? 0) + last[0].length;
    term = s.slice(0, firstIdx).trim();
    ipa = s.slice(firstIdx, lastEnd).trim();
    const afterIpa = s.slice(lastEnd).trim();
    if (afterIpa && !paraphrases) {
      paraphrases = afterIpa.replace(/^[=\-–➔]+\s*/, "").trim();
    }
  } else if (!paraphrases && /\s{2,}/.test(s)) {
    const parts = s.split(/\s{2,}/);
    term = parts[0]?.trim() ?? s;
    paraphrases = parts.slice(1).join(" / ").trim();
  }

  return { term: term || line, ipa, paraphrases };
}

/** Tìm bài học có đoạn văn gốc chứa từ vựng này để liên kết ngữ cảnh. */
function findLessonForTerm(topic: ParsedTopic, term: string): number {
  const clean = cleanTermForLookup(term).toLowerCase();
  if (!clean) return 0;
  const words = clean.split(" ").filter((w) => w.length >= 4);
  for (let idx = 0; idx < topic.lessons.length; idx++) {
    const lesson = topic.lessons[idx]!;
    const p1 = lesson.parts[0];
    if (!p1) continue;
    const sub11 = p1.subs.find((s) => s.id === "1.1");
    const text = passageItems(sub11 ? sub11.items : p1.items)
      .filter(isStr)
      .join(" ")
      .toLowerCase();
    if (text.includes(clean)) return idx;
    if (words.length > 0 && words.every((w) => text.includes(w))) return idx;
  }
  return 0;
}

/** Trích xuất toàn bộ từ vựng của 1 chuyên đề, gắn chính xác bài học (lessonIdx). */
export function extractTopicVocab(slug: string, topic: ParsedTopic): TopicVocabItem[] {
  const items: TopicVocabItem[] = [];
  const seenTerms = new Set<string>();

  topic.lessons.forEach((lesson, lessonIdx) => {
    // Ưu tiên đúng Phần 5; chỉ dò theo tiêu đề khi bài không đánh số phần
    // (tiêu đề Phần 3 hay có cụm "trích xuất từ vựng" nên không được dò theo tiêu đề trước).
    const p5 =
      lesson.parts.find((p) => p.n === 5) ??
      lesson.parts.find((p) => /TỪ VỰNG|VOCABULARY/i.test(p.title));
    if (!p5) return;

    const lines = [
      ...p5.items.filter(isStr),
      ...p5.subs.flatMap((s) => s.items.filter(isStr)),
    ];

    let cur: TopicVocabItem | null = null;
    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line || /^[=\-]{5,}$/.test(line)) continue;

      if (/^(?:Nghia|Nghĩa)\s*:/i.test(line)) {
        if (cur) cur.meaning = line.replace(/^(?:Nghia|Nghĩa)\s*:\s*/i, "").trim();
        continue;
      }
      if (/^(?:Vd|Ví dụ|Example)\s*:/i.test(line)) {
        if (cur) cur.example = line.replace(/^(?:Vd|Ví dụ|Example)\s*:\s*/i, "").trim();
        continue;
      }

      // Dòng đầu của mục từ mới (bỏ qua dòng không có phiên âm)
      if (!isVocabHeaderLine(line)) {
        cur = null;
        continue;
      }
      const { term, ipa, paraphrases } = parseVocabHeaderLine(line);
      if (!term) continue;
      const norm = cleanTermForLookup(term).toLowerCase();
      if (norm) seenTerms.add(norm);

      cur = {
        id: `${slug}:L${lessonIdx}:${items.length}`,
        slug,
        lessonIdx,
        lessonLabel: `Bài ${lesson.n} · ${lesson.label}`,
        term,
        ipa,
        paraphrases,
        meaning: "",
        example: "",
      };
      items.push(cur);
    }
  });

  // Bổ sung thêm các mục từ bảng tổng hợp cuối chuyên đề nếu chưa có trong Phần 5
  if (topic.finalTable?.rows?.length && topic.finalTable.rows.length > 1) {
    const rows = topic.finalTable.rows.slice(1);
    rows.forEach((row, idx) => {
      const colTermCell = row[1] ?? [];
      const rawTerm = colTermCell[0]?.trim() ?? "";
      if (!rawTerm) return;
      const parsedHead = parseVocabHeaderLine(rawTerm);
      const ipa = colTermCell[1]?.trim() || parsedHead.ipa;
      const norm = cleanTermForLookup(parsedHead.term).toLowerCase();
      if (norm && seenTerms.has(norm)) return;
      if (norm) seenTerms.add(norm);

      const paraphrases = (row[2] ?? []).join(" / ").trim();
      const meaning = (row[3] ?? []).join(" ").trim();
      const lessonIdx = findLessonForTerm(topic, parsedHead.term);
      const lesson = topic.lessons[lessonIdx];

      items.push({
        id: `${slug}:T:${idx}`,
        slug,
        lessonIdx,
        lessonLabel: lesson ? `Bài ${lesson.n} · ${lesson.label}` : "Tổng hợp",
        term: parsedHead.term,
        ipa,
        paraphrases,
        meaning,
        example: "",
      });
    });
  }

  return items;
}
