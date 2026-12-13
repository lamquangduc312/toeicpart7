import { describe, expect, it, beforeEach } from "vitest";
import type { User } from "firebase/auth";
import { isGmailUser } from "@/lib/auth";
import { ET24_CATEGORIES, estimateRcScore } from "@/lib/et24";
import { ET24_TESTS, loadEt24Test } from "@/data/et24";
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
    expect(analytics.bestRcScore).toBe(230);
    expect(analytics.categoryStats[0]?.category).toBe("word-form");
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
      for (const q of qs) {
        expect(ET24_CATEGORIES[q.category]).toBeDefined();
        expect(["A", "B", "C", "D"]).toContain(q.answer);
      }
    }
  });
});
