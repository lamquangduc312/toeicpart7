import { describe, expect, it } from "vitest";
import { loadTopic, TOPICS } from "@/data/topics";
import { NEAR_SYNONYMS, VOCAB_GROUPS } from "@/data/vocab-groups";
import { parseTopic } from "@/lib/topic-parser";
import { buildTopicVocabCards } from "@/lib/vocab-cards";

/**
 * Bảo đảm mọi chuyên đề / bài (kể cả chuyên đề hoặc bài MỚI thêm sau này) đều sinh được từ vựng để ôn
 * ở nút "Từ vựng" trên thẻ chuyên đề và trang /tu-vung. Bài mới thiếu Phần 5 (hoặc dòng từ không có
 * phiên âm /…/) sẽ làm test này đỏ.
 */
const MIN_WORDS_PER_LESSON = 3;

describe("Từ vựng chuyên đề", () => {
  for (const meta of TOPICS) {
    it(`${meta.slug}: mỗi bài có ≥ ${MIN_WORDS_PER_LESSON} từ, mã thẻ không trùng`, async () => {
      const topic = parseTopic(await loadTopic(meta.slug));
      const cards = buildTopicVocabCards(meta.slug, topic);

      const ids = cards.map((c) => c.id);
      expect(new Set(ids).size).toBe(ids.length);

      const lessonCards = cards.filter((c) => c.id.startsWith(`${meta.slug}:L`));
      const missing = topic.lessons
        .map((l, i) => ({ n: l.n, count: lessonCards.filter((c) => c.context?.lessonIdx === i).length }))
        .filter((x) => x.count < MIN_WORDS_PER_LESSON);
      expect(missing, `Bài thiếu từ vựng (Phần 5): ${JSON.stringify(missing)}`).toEqual([]);

      for (const c of lessonCards) {
        expect(c.term.trim().length, `Thẻ ${c.id} không có tên từ`).toBeGreaterThan(0);
        expect(c.ipa, `Thẻ ${c.id} (${c.term}) thiếu phiên âm`).toMatch(/^\/.+\/$/);
      }
    });
  }
});

describe("Đồng nghĩa nhóm từ", () => {
  it("mỗi từ trong 14 nhóm có danh sách đồng nghĩa xếp hạng, không chứa chính nó", () => {
    for (const g of VOCAB_GROUPS) {
      for (const it of g.items) {
        const syn = NEAR_SYNONYMS[it.id];
        expect(syn, `Thiếu NEAR_SYNONYMS["${it.id}"]`).toBeDefined();
        expect(syn!.length).toBeGreaterThan(0);
        expect(syn!.map((s) => s.toLowerCase())).not.toContain(it.term.toLowerCase());
      }
    }
  });
});
