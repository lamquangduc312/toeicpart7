import { afterEach, describe, expect, it, vi } from "vitest";
import { vocabSource } from "@/components/et24-vocab-section";
import { lookupIpa } from "@/lib/dictionary";
import type { Et24Question } from "@/lib/et24";
import { savedVocabSource, TEST_SERIES } from "@/data/test-series";
import { etVocabId, getTestScoreboard, isTestSlug, TEST_SERIES_IDS, type ProgressStore } from "@/lib/progress";

const q = (extra: Partial<Et24Question> = {}) => ({ no: 131, ...extra }) as Et24Question;

describe("Lưu từ vựng từ đề ET", () => {
  it("cùng số câu, cùng từ nhưng khác đề / khác bộ đề → mã khác nhau", () => {
    const a = vocabSource(q(), "ET24 Reading — Test 01");
    const b = vocabSource(q(), "ET24 Reading — Test 08");
    const c = vocabSource(q(), "ET26 Reading — Test 01");
    const ids = [a, b, c].map((s) => etVocabId(s.series, s.testId, s.no, "before long"));
    expect(new Set(ids).size).toBe(3);
    expect(c).toMatchObject({ series: "et26", testId: "test-01", no: 131, label: "ET26 · Test 01 · Câu 131" });
  });

  it("bộ chủ điểm (gộp đề) lấy đúng đề gốc và số câu gốc", () => {
    const s = vocabSource(q({ no: 8131, srcTestId: "test-08", srcNo: 131 }), "Chủ điểm: Giới từ — Lượt 1/3");
    expect(s).toMatchObject({ series: "et24", testId: "test-08", no: 131, label: "ET24 · Test 08 · Câu 131" });
  });
});

describe("Danh sách bộ đề dùng chung", () => {
  it("mọi mã bộ đề đều được khai báo trong TEST_SERIES, đủ đề và tải được đề đầu", async () => {
    expect(TEST_SERIES.map((s) => s.id).sort()).toEqual([...TEST_SERIES_IDS].sort());
    for (const s of TEST_SERIES) {
      expect(s.tests.length, s.id).toBeGreaterThan(0);
      expect(s.route, s.id).toBe(`/${s.id}/$testId`);
      const t = await s.load(s.tests[0]!.id);
      expect(t.title.startsWith(s.short), s.id).toBe(true);
    }
    expect(isTestSlug("et26:test-02")).toBe(true);
    expect(isTestSlug("logistics")).toBe(false);
  });

  it("nhận ra đề của từ đã lưu theo mã mới lẫn kiểu cũ", () => {
    expect(savedVocabSource({ id: "custom:et26:test-02:L131:before-long", lessonLabel: "" })?.group).toBe("ET26 · Test 02");
    expect(savedVocabSource({ id: "custom:et24:L131:x", lessonLabel: "ET26 Reading — Test 02 · Câu 131" })).toMatchObject({
      series: "et26",
      testNumber: 2,
      questionNo: 131,
    });
    expect(savedVocabSource({ id: "custom:et24:L8131:x", lessonLabel: "Chủ điểm: Giới từ — Lượt 1/3 (20 câu) · Câu 8131" })).toMatchObject({
      series: "et24",
      group: "ET24 · Test 08",
      questionNo: 131,
    });
    expect(savedVocabSource({ id: "custom:logistics:L1:x", lessonLabel: "Bài 1" })).toBeNull();
  });

  it("bảng điểm tách đúng từng đề của từng bộ (Test 01 ET24 ≠ Test 01 ET26)", () => {
    const rec = (slug: string, no: number, correct: boolean, updatedAt: number) => ({
      slug,
      lessonIdx: 5,
      questionNo: String(no),
      lastAnswer: "A",
      correct,
      wrongCount: correct ? 0 : 1,
      everWrong: !correct,
      updatedAt,
    });
    const store = {
      questions: {
        a: rec("et24:test-01", 101, true, 1),
        b: rec("et24:test-01", 102, false, 2),
        c: rec("et26:test-01", 101, true, 5),
        d: rec("logistics", 1, false, 9),
      },
      rounds: {
        "et24:test-01:full": { best: 5, worst: 5, last: 5, count: 1, rcScore: 250 },
        "et24:test-01:part5": { best: 5, worst: 5, last: 5, count: 2, rcScore: 0 },
      },
    } as unknown as ProgressStore;
    const all = getTestScoreboard(store);
    expect(all.map((r) => `${r.series}:${r.testId}`)).toEqual(["et26:test-01", "et24:test-01"]);
    expect(all[1]).toMatchObject({ answered: 2, wrong: 1, accuracy: 50, bestRc: 250, attempts: 3 });
    expect(getTestScoreboard(store, "et26")).toHaveLength(1);
  });
});

describe("lookupIpa", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("ghép phiên âm từng từ của cụm; thiếu 1 từ thì trả rỗng", async () => {
    const table: Record<string, string> = { meet: "/miːt/", high: "/haɪ/", standards: "/ˈstændədz/" };
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        const w = decodeURIComponent(url.split("/").pop() ?? "");
        return table[w]
          ? { ok: true, json: async () => [{ phonetic: table[w] }] }
          : { ok: false, json: async () => ({}) };
      }),
    );
    expect(await lookupIpa("meet high standards")).toBe("/miːt haɪ ˈstændədz/");
    expect(await lookupIpa("meet zzqx")).toBe("");
  });
});
