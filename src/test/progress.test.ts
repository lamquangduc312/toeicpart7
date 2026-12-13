import { beforeEach, describe, expect, it } from "vitest";
import { longmanUrl, oxfordUrl } from "@/lib/dictionary";
import { optionKey } from "@/lib/keys";
import {
  buildVocabQueue,
  clearProgress,
  customVocabId,
  getAllWrongItems,
  getTopicProgress,
  isVocabDue,
  loadProgress,
  mergeProgressStores,
  recordAnswer,
  recordLessonRound,
  newVocabLearnedToday,
  recordVocabReview,
  saveCustomVocab,
  vocabStatus,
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
      vocab: {},
      customVocab: {},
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

  it("saves and deduplicates custom vocabulary entries by topic and lesson", () => {
    const entry = saveCustomVocab({
      term: "Expedite",
      meaning: "Xúc tiến, đẩy nhanh",
      ipa: "/ˈekspədaɪt/",
      pos: "v",
      synonyms: ["accelerate", "speed up"],
      antonyms: ["delay"],
      collocations: "expedite shipment",
      example: "We will expedite your shipment.",
      slug: "logistics",
      lessonIdx: 0,
      lessonLabel: "Bài 1 · Vận chuyển",
    });
    expect(entry.id).toBe(customVocabId("logistics", 0, "Expedite"));
    const store = loadProgress();
    expect(store.customVocab[entry.id]?.meaning).toBe("Xúc tiến, đẩy nhanh");
    expect(store.customVocab[entry.id]?.antonyms).toEqual(["delay"]);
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

describe("SM-2 vocabulary spaced repetition & dictionary URLs", () => {
  beforeEach(() => {
    clearProgress();
  });

  it("schedules next review with SM-2 ratings", () => {
    const t0 = 1_700_000_000_000;
    recordVocabReview("grp:oth-verify", 3, t0);
    let rec = loadProgress().vocab["grp:oth-verify"];
    expect(rec?.intervalDays).toBe(1);
    expect(rec?.reps).toBe(1);
    expect(isVocabDue(rec, t0 + 1000)).toBe(false);
    expect(isVocabDue(rec, t0 + 2 * 24 * 3600 * 1000)).toBe(true);

    // Quên -> reset reps=0, lapses=1
    recordVocabReview("grp:oth-verify", 1, t0 + 2 * 24 * 3600 * 1000);
    rec = loadProgress().vocab["grp:oth-verify"];
    expect(rec?.reps).toBe(0);
    expect(rec?.lapses).toBe(1);
  });

  it("treats never-studied words as new (not due) and classifies statuses", () => {
    const t0 = 1_700_000_000_000;
    const DAY = 24 * 3600 * 1000;
    expect(isVocabDue(undefined, t0)).toBe(false);
    expect(vocabStatus(undefined, t0)).toBe("new");

    recordVocabReview("a", 3, t0);
    expect(vocabStatus(loadProgress().vocab["a"], t0 + 1000)).toBe("learning");
    expect(vocabStatus(loadProgress().vocab["a"], t0 + 2 * DAY)).toBe("due");

    recordVocabReview("a", 4, t0 + 2 * DAY);
    expect(vocabStatus(loadProgress().vocab["a"], t0 + 2 * DAY + 1000)).toBe("mastered");

    recordVocabReview("b", 1, t0);
    expect(vocabStatus(loadProgress().vocab["b"], t0 + 10 * 60 * 1000)).toBe("weak");
  });

  it("orders today queue: weak → due (most overdue first) → limited new words", () => {
    const t0 = 1_700_000_000_000;
    const DAY = 24 * 3600 * 1000;
    recordVocabReview("due-old", 3, t0 - 10 * DAY);
    recordVocabReview("due-new", 3, t0 - 3 * DAY);
    recordVocabReview("weak", 1, t0 - DAY);
    recordVocabReview("later", 4, t0);
    const cards = ["n1", "due-new", "n2", "later", "weak", "n3", "due-old"].map((id) => ({ id }));
    const q = buildVocabQueue(cards, loadProgress().vocab, 2, t0 + 1000).map((c) => c.id);
    expect(q).toEqual(["weak", "due-old", "due-new", "n1", "n2"]);
    expect(newVocabLearnedToday(loadProgress().vocab, t0 + 1000)).toBeGreaterThanOrEqual(1);
  });

  it("builds valid Longman and Oxford URLs for single words and phrases", () => {
    expect(longmanUrl("Verify")).toBe("https://www.ldoceonline.com/dictionary/verify");
    expect(longmanUrl("Out of order")).toContain("ldoceonline.com/search/english/direct/?q=");
    expect(oxfordUrl("Verify")).toBe("https://www.oxfordlearnersdictionaries.com/definition/english/verify");
    expect(oxfordUrl("Out of order")).toContain("oxfordlearnersdictionaries.com/search/english/?q=");
  });
});
