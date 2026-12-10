import { VOCAB_GROUPS } from "@/data/vocab-groups";
import { cleanTermForLookup } from "@/lib/dictionary";
import { passageItems, type ParsedTopic } from "@/lib/topic-parser";
import { extractTopicVocab } from "@/lib/vocab-parser";
import type { VocabCardData } from "@/components/vocab-studio";

const isStr = (x: unknown): x is string => typeof x === "string";

/** Trích đoạn văn tiếng Anh + bản dịch của Bài N có chứa từ khóa (hoặc đầu bài nếu không khớp trực tiếp). */
function buildSnippet(topic: ParsedTopic, lessonIdx: number, term: string) {
  const lesson = topic.lessons[lessonIdx];
  if (!lesson) return undefined;
  const p1 = lesson.parts[0];
  if (!p1) return undefined;

  const sub11 = p1.subs.find((s) => s.id === "1.1");
  const enLines = passageItems(sub11 ? sub11.items : p1.items).filter(isStr);
  const sub13 = p1.subs.find((s) => s.id === "1.3");
  const viLines = sub13 ? sub13.items.filter(isStr) : [];

  const clean = cleanTermForLookup(term).toLowerCase();
  const matchIdx = clean
    ? enLines.findIndex((line) => line.toLowerCase().includes(clean))
    : -1;

  const start = matchIdx >= 0 ? Math.max(0, matchIdx - 2) : 0;
  const end = matchIdx >= 0 ? Math.min(enLines.length, matchIdx + 5) : Math.min(enLines.length, 8);
  const snippetEn = enLines.slice(start, end).join("\n");
  const snippetVi = viLines.length > 0 ? viLines.slice(0, 8).join("\n") : "";

  return {
    slug: "",
    lessonIdx,
    lessonTitle: `Bài ${lesson.n} · ${lesson.label}`,
    snippetEn,
    snippetVi,
  };
}

export function buildTopicVocabCards(slug: string, topic: ParsedTopic): VocabCardData[] {
  const extracted = extractTopicVocab(slug, topic);
  return extracted.map((v) => {
    const snip = buildSnippet(topic, v.lessonIdx, v.term);
    return {
      id: v.id,
      term: v.term,
      ipa: v.ipa,
      paraphrases: v.paraphrases,
      meaning: v.meaning,
      example: v.example,
      groupLabel: v.lessonLabel,
      ...(snip ? { context: { ...snip, slug } } : {}),
    };
  });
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
    }))
  );
}
