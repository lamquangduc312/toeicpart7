import { afterEach, describe, expect, it, vi } from "vitest";
import { vocabSource } from "@/components/et24-vocab-section";
import { lookupIpa } from "@/lib/dictionary";
import type { Et24Question } from "@/lib/et24";
import { etVocabId } from "@/lib/progress";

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
