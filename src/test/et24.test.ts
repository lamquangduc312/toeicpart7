import { describe, expect, it, beforeEach } from "vitest";
import type { User } from "firebase/auth";
import { isGmailUser } from "@/lib/auth";
import { ET24_CATEGORIES, estimateRcScore, type Et24CategoryId } from "@/lib/et24";
import { ET24_CATEGORY_COUNTS, ET24_TESTS, loadAllEt24Tests, loadEt24Test } from "@/data/et24";
import { POOL_SET_SIZE, buildCategorySets } from "@/lib/et24-pool";
import {
  clearProgress,
  getAllWrongItems,
  getEt24Analytics,
  loadProgress,
  recordEt24AnswersBatch,
  recordEt24Round,
} from "@/lib/progress";

describe("ET24 Gmail gate & scoring", () => {
  beforeEach(() => {
    clearProgress();
  });

  it("allows only @gmail.com users", () => {
    expect(isGmailUser(null)).toBe(false);
    expect(isGmailUser({ email: "user@yahoo.com" } as User)).toBe(false);
    expect(isGmailUser({ email: "user@company.vn" } as User)).toBe(false);
    expect(isGmailUser({ email: "learner@gmail.com" } as User)).toBe(true);
    expect(isGmailUser({ email: "Learner@GMAIL.COM" } as User)).toBe(true);
  });

  it("estimates RC score within 5..495", () => {
    expect(estimateRcScore(0, 100)).toBe(5);
    expect(estimateRcScore(80, 100)).toBeGreaterThanOrEqual(380);
    expect(estimateRcScore(100, 100)).toBe(495);
  });

  it("records ET24 batch answers without polluting Part 7 getAllWrongItems", () => {
    recordEt24AnswersBatch("test-04", [
      { questionNo: 101, part: 5, category: "word-form", userAnswer: "A", correct: false, timeSec: 28 },
      { questionNo: 102, part: 5, category: "verb-tense-voice", userAnswer: "B", correct: true, timeSec: 18 },
    ]);
    recordEt24Round("test-04", "part5", 1, 2, 230, 46);

    const store = loadProgress();
    expect(getAllWrongItems(store)).toHaveLength(0);

    const analytics = getEt24Analytics(store);
    expect(analytics.totalAnswered).toBe(2);
    expect(analytics.totalCorrect).toBe(1);
    expect(analytics.wrongItems).toHaveLength(1);
    expect(analytics.partStats[5].avgTimeSec).toBe(23);
    // Lượt luyện Part 5 không được tính vào điểm RC cao nhất
    expect(analytics.bestRcScore).toBe(0);
    expect(analytics.categoryStats[0]?.category).toBe("word-form");

    recordEt24Round("test-04", "full", 80, 100, 385, 4400);
    recordEt24Round("pool-word-form", "category", 20, 20, 0, 300);
    expect(getEt24Analytics(loadProgress()).bestRcScore).toBe(385);
  });

  it("pools every question of a category from all 10 tests into sets of ~20", async () => {
    const tests = await loadAllEt24Tests();
    for (const cat of Object.keys(ET24_CATEGORIES) as Et24CategoryId[]) {
      const sets = buildCategorySets(tests, cat);
      const qs = sets.flatMap((s) => [
        ...s.part5,
        ...s.part6.flatMap((g) => g.questions),
        ...s.part7.flatMap((g) => g.questions),
      ]);
      expect(qs.length).toBe(ET24_CATEGORY_COUNTS[cat]);
      expect(qs.every((q) => q.category === cat && q.srcTestId && q.srcNo)).toBe(true);
      expect(new Set(qs.map((q) => q.no)).size).toBe(qs.length);
      for (const s of sets) {
        const n = s.part5.length + [...s.part6, ...s.part7].reduce((a, g) => a + g.questions.length, 0);
        expect(n).toBeGreaterThan(0);
        expect(n).toBeLessThanOrEqual(POOL_SET_SIZE + 5);
      }
    }
    // Câu 155 của Test 06 (sửa ở đợt bổ sung trước) nằm trong chủ điểm chi tiết & paraphrase
    const detail = buildCategorySets(tests, "p7-detail-paraphrase").flatMap((s) => s.part7.flatMap((g) => g.questions));
    expect(detail.some((q) => q.srcTestId === "test-06" && q.srcNo === 155 && q.label === "T06·155")).toBe(true);
  });

  it("review clues quote the passage/stem verbatim and traps never target the correct answer", async () => {
    for (const meta of ET24_TESTS) {
      const test = await loadEt24Test(meta.id);
      for (const q of test.part5) {
        for (const c of q.clue ?? []) expect(q.stem.toLowerCase()).toContain(c.toLowerCase());
        expect(q.traps?.[q.answer]).toBeUndefined();
      }
      for (const g of [...test.part6, ...test.part7]) {
        const text = g.enParagraphs.map((p) => p.toLowerCase());
        for (const q of g.questions) {
          for (const c of q.clue ?? []) {
            expect(text.some((p) => p.includes(c.toLowerCase())), `${meta.id} Q${q.no}: ${c}`).toBe(true);
          }
          expect(q.traps?.[q.answer]).toBeUndefined();
        }
      }
    }
  });

  it("saves pooled answers back to the original test and question number", async () => {
    const tests = await loadAllEt24Tests();
    const [first] = buildCategorySets(tests, "word-form");
    const q = first!.part5[0]!;
    recordEt24AnswersBatch(q.srcTestId!, [
      { questionNo: q.srcNo!, part: q.part, category: q.category, userAnswer: "A", correct: false },
    ]);
    const store = loadProgress();
    const rec = Object.values(store.questions).find((r) => r.slug === `et24:${q.srcTestId}`);
    expect(rec?.questionNo).toBe(String(q.srcNo));
  });

  it("loads all 10 ET24 tests with valid categories", async () => {
    expect(ET24_TESTS).toHaveLength(10);
    for (const meta of ET24_TESTS) {
      const test = await loadEt24Test(meta.id);
      const qs = [
        ...test.part5,
        ...test.part6.flatMap((g) => g.questions),
        ...test.part7.flatMap((g) => g.questions),
      ];
      expect(qs.length).toBe(meta.totalCount);
      for (const g of [...test.part6, ...test.part7]) {
        expect(typeof g.header, `${meta.id} ${g.id} header`).toBe("string");
        expect(["part6", "single", "double", "triple"]).toContain(g.passageType);
      }
      for (const q of qs) {
        expect(ET24_CATEGORIES[q.category]).toBeDefined();
        expect(["A", "B", "C", "D"]).toContain(q.answer);
        for (const v of q.vocab ?? []) {
          expect(typeof v.term, `${meta.id} Q${q.no} vocab.term`).toBe("string");
          expect(typeof v.meaning, `${meta.id} Q${q.no} vocab.meaning`).toBe("string");
        }
      }
    }
  });
});
