import { beforeEach, describe, expect, it } from "vitest";
import { optionKey } from "@/lib/keys";
import {
  clearProgress,
  getAllWrongItems,
  getTopicProgress,
  loadProgress,
  mergeProgressStores,
  recordAnswer,
  recordLessonRound,
} from "@/lib/progress";

describe("progress store", () => {
  beforeEach(() => {
    clearProgress();
  });

  it("records wrong answers and clears them when answered correctly later", () => {
    recordAnswer("banle_tmdt_rma", 0, "181", "A", false);
    recordAnswer("banle_tmdt_rma", 0, "182", "C", true);

    let store = loadProgress();
    let prog = getTopicProgress(store, "banle_tmdt_rma");
    expect(prog.answered).toBe(2);
    expect(prog.correct).toBe(1);
    expect(prog.wrongItems).toHaveLength(1);
    expect(prog.wrongItems[0]?.questionNo).toBe("181");
    expect(getAllWrongItems(store)).toHaveLength(1);

    // Làm đúng lại câu 181 -> không còn trong wrongItems, nhưng vẫn còn trong everWrongItems
    recordAnswer("banle_tmdt_rma", 0, "181", "B", true);
    store = loadProgress();
    prog = getTopicProgress(store, "banle_tmdt_rma");
    expect(prog.correct).toBe(2);
    expect(prog.wrongItems).toHaveLength(0);
    expect(prog.everWrongItems).toHaveLength(1);
    expect(getAllWrongItems(store)).toHaveLength(0);
  });

  it("tracks lesson round best/worst/last scores", () => {
    recordLessonRound("logistics", 0, 3, 5);
    recordLessonRound("logistics", 0, 5, 5);
    const store = loadProgress();
    const round = store.rounds["logistics:0"];
    expect(round).toEqual({ best: 10, worst: 6, last: 10, count: 2 });
  });

  it("merges local and cloud progress keeping newer answers and max wrongCount", () => {
    const local = {
      version: 1 as const,
      questions: {
        "logistics:0:181": {
          slug: "logistics",
          lessonIdx: 0,
          questionNo: "181",
          lastAnswer: "A",
          correct: false,
          wrongCount: 1,
          everWrong: true,
          updatedAt: 100,
        },
      },
      rounds: { "logistics:0": { best: 8, worst: 6, last: 8, count: 2 } },
      daily: { date: "2026-12-10", count: 3 },
    };
    const cloud = {
      questions: {
        "logistics:0:181": {
          slug: "logistics",
          lessonIdx: 0,
          questionNo: "181",
          lastAnswer: "B",
          correct: true,
          wrongCount: 2,
          everWrong: true,
          updatedAt: 200,
        },
      },
      rounds: { "logistics:0": { best: 10, worst: 8, last: 10, count: 3 } },
    };
    const merged = mergeProgressStores(local, cloud);
    expect(merged.questions["logistics:0:181"]?.correct).toBe(true);
    expect(merged.questions["logistics:0:181"]?.wrongCount).toBe(2);
    expect(merged.rounds["logistics:0"]).toEqual({ best: 10, worst: 6, last: 10, count: 3 });
  });
});

describe("keyboard optionKey helper", () => {
  it("maps 1-4 and A-D to option indices", () => {
    expect(optionKey("1", 4)).toBe(0);
    expect(optionKey("4", 4)).toBe(3);
    expect(optionKey("a", 4)).toBe(0);
    expect(optionKey("D", 4)).toBe(3);
    expect(optionKey("5", 4)).toBe(-1);
    expect(optionKey("e", 4)).toBe(-1);
  });
});
