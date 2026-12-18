import { NEAR_SYNONYMS, VOCAB_GROUPS } from "@/data/vocab-groups";
import { cleanTermForLookup, extractLookupKeywords } from "@/lib/dictionary";
import { passageItems, type ParsedTopic } from "@/lib/topic-parser";
import { extractTopicVocab } from "@/lib/vocab-parser";
import type { VocabCardData } from "@/components/vocab-studio";
import type { CustomVocabEntry } from "@/lib/progress";

const isStr = (x: unknown): x is string => typeof x === "string";

/** Nghĩa tiếng Việt của mọi từ trong 14 nhóm – để chip đồng nghĩa hiện kèm nghĩa. */
const GROUP_MEANING = new Map<string, string>(
  VOCAB_GROUPS.flatMap((g) => g.items.map((it) => [it.term.toLowerCase(), it.meaning] as const))
);

/** Danh sách đồng nghĩa (đã xếp gần nghĩa nhất trước) → kèm nghĩa nếu từ có trong 14 nhóm. */
function withMeaning(terms: string[]): { term: string; meaning?: string }[] {
  return terms.map((term) => {
    const meaning = GROUP_MEANING.get(term.toLowerCase());
    return meaning ? { term, meaning } : { term };
  });
}

/** Paraphrase của Phần 5 ("A / B / C") → danh sách, giữ thứ tự của đề gốc (từ đứng đầu là gần nghĩa nhất). */
function splitParaphrases(p: string | undefined): string[] {
  if (!p) return [];
  return p
    .split(/\s+\/\s+|\s*;\s*/)
    .map((x) => x.trim())
    .filter((x) => x.length > 1);
}

const VI_DIACRITICS = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i;

/** Tìm vị trí dòng khớp cụm từ nhất (khớp nguyên cụm → khớp nhiều từ khóa nhất). */
function findBestMatchLine(lines: string[], term: string): number {
  const clean = cleanTermForLookup(term).toLowerCase();
  if (clean) {
    const exact = lines.findIndex((line) => line.toLowerCase().includes(clean));
    if (exact >= 0) return exact;
  }
  const kws = extractLookupKeywords(term)
    .map((w) => w.toLowerCase())
    .filter((w) => w.length >= 3);
  if (kws.length === 0) return -1;
  let bestIdx = -1;
  let bestScore = 0;
  for (let i = 0; i < lines.length; i++) {
    // Ưu tiên dòng tiếng Anh khi chấm điểm khớp từ khóa
    if (VI_DIACRITICS.test(lines[i]!)) continue;
    const low = lines[i]!.toLowerCase();
    const score = kws.reduce((s, kw) => s + (low.includes(kw) ? 1 : 0), 0);
    if (score > bestScore) {
      bestScore = score;
      bestIdx = i;
    }
  }
  return bestIdx;
}

/** Trích đoạn văn tiếng Anh + bản dịch của Bài N có chứa từ khóa (tách rõ EN và VI). */
function buildSnippet(topic: ParsedTopic, lessonIdx: number, term: string) {
  const lesson = topic.lessons[lessonIdx];
  if (!lesson) return undefined;
  const p1 = lesson.parts[0];
  if (!p1) return undefined;

  const sub11 = p1.subs.find((s) => s.id === "1.1");
  const rawLines = passageItems(sub11 ? sub11.items : p1.items).filter(isStr);
  const sub13 = p1.subs.find((s) => s.id === "1.3");
  const explicitViLines = sub13 ? sub13.items.filter(isStr) : [];

  const matchIdx = findBestMatchLine(rawLines, term);
  const start = matchIdx >= 0 ? Math.max(0, matchIdx - 2) : 0;
  const end = matchIdx >= 0 ? Math.min(rawLines.length, matchIdx + 5) : Math.min(rawLines.length, 8);
  const windowLines = rawLines.slice(start, end);

  let snippetEn: string;
  let snippetVi: string;
  if (explicitViLines.length > 0) {
    const enOnly = windowLines.filter((l) => !VI_DIACRITICS.test(l));
    snippetEn = (enOnly.length > 0 ? enOnly : windowLines).join("\n");
    const viOnly = explicitViLines.filter((l) => VI_DIACRITICS.test(l));
    const viSource = viOnly.length > 0 ? viOnly : explicitViLines;
    // Nếu số dòng tương ứng, lấy cùng vùng quanh từ khóa; nếu không, lấy tối đa 8 dòng đầu
    const viStart = matchIdx >= 0 && start < viSource.length ? start : 0;
    snippetVi = viSource.slice(viStart, viStart + 7).join("\n");
  } else {
    // Bài dùng định dạng xen kẽ EN – VI trong cùng sub 1.1: tách riêng để không trộn thành 1 khối chữ
    const enOnly = windowLines.filter((l) => !VI_DIACRITICS.test(l));
    const viOnly = windowLines.filter((l) => VI_DIACRITICS.test(l));
    snippetEn = (enOnly.length > 0 ? enOnly : windowLines).join("\n");
    snippetVi = viOnly.join("\n");
  }

  return {
    slug: "",
    lessonIdx,
    lessonTitle: `Bài ${lesson.n} · ${lesson.label}`,
    snippetEn,
    snippetVi,
  };
}

export function buildTopicVocabCards(
  slug: string,
  topic: ParsedTopic,
  customVocab?: Record<string, CustomVocabEntry>
): VocabCardData[] {
  const extracted = extractTopicVocab(slug, topic);
  const baseCards: VocabCardData[] = extracted.map((v) => {
    const snip = buildSnippet(topic, v.lessonIdx, v.term);
    return {
      id: v.id,
      term: v.term,
      ipa: v.ipa,
      paraphrases: v.paraphrases,
      meaning: v.meaning,
      example: v.example,
      groupLabel: v.lessonLabel,
      synonyms: withMeaning(splitParaphrases(v.paraphrases)),
      ...(snip ? { context: { ...snip, slug } } : {}),
    };
  });

  if (!customVocab) return baseCards;
  const customCards: VocabCardData[] = Object.values(customVocab)
    .filter((c) => c.slug === slug)
    .map((c) => {
      const snip = buildSnippet(topic, c.lessonIdx, c.term);
      return {
        id: c.id,
        term: c.term,
        ipa: c.ipa,
        ...(c.pos ? { pos: c.pos } : {}),
        meaning: c.meaning,
        ...(c.collocations ? { collocations: c.collocations } : {}),
        ...(c.example ? { example: c.example } : {}),
        groupLabel: c.lessonLabel,
        ...(c.synonyms.length ? { synonyms: c.synonyms.map((t) => ({ term: t })) } : {}),
        ...(c.antonyms.length ? { antonyms: c.antonyms } : {}),
        ...(snip ? { context: { ...snip, slug } } : {}),
      };
    });

  return [...customCards, ...baseCards];
}

export function buildGroupVocabCards(groupId?: string): VocabCardData[] {
  const groups = groupId ? VOCAB_GROUPS.filter((g) => g.id === groupId) : VOCAB_GROUPS;
  return groups.flatMap((g) =>
    g.items.map((item) => ({
      id: `grp:${item.id}`,
      term: item.term,
      ipa: item.ipa,
      pos: item.pos,
      meaning: item.meaning,
      collocations: item.collocations,
      groupLabel: g.title,
      synonyms: withMeaning(NEAR_SYNONYMS[item.id] ?? []),
    }))
  );
}
