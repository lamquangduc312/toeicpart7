import { describe, expect, it } from "vitest";
import { previewVocabInterval, scheduleVocab, type VocabRecord } from "@/lib/progress";

const rec = (p: Partial<VocabRecord>): VocabRecord =>
  ({ id: "x", lastRating: 3, ease: 2.5, intervalDays: 0, reps: 0, lapses: 0, nextReviewAt: 0, updatedAt: 0, ...p }) as VocabRecord;

describe("Lịch ôn từ vựng 1–4 (nhãn nút = lịch thật)", () => {
  it("từ mới: Quên 5 phút · Khó 1 ngày · Nhớ 1 ngày · Dễ 3 ngày", () => {
    expect([1, 2, 3, 4].map((r) => previewVocabInterval(undefined, r as 1 | 2 | 3 | 4))).toEqual([
      "5 phút",
      "1 ngày",
      "1 ngày",
      "3 ngày",
    ]);
  });

  it("đã nhớ 1 lần: Nhớ → 4 ngày, Dễ → 7 ngày; ôn lâu dần theo độ dễ", () => {
    const once = rec({ reps: 1, intervalDays: 1 });
    expect(previewVocabInterval(once, 3)).toBe("4 ngày");
    expect(previewVocabInterval(once, 4)).toBe("7 ngày");
    const twice = rec({ reps: 2, intervalDays: 4, ease: 2.5 });
    expect(previewVocabInterval(twice, 3)).toBe("10 ngày");
    expect(previewVocabInterval(rec({ reps: 4, intervalDays: 30, ease: 2.6 }), 4)).toBe("3 tháng");
  });

  it("Quên: đếm lại từ đầu, tăng số lần quên, giảm độ dễ (tối thiểu 1,3)", () => {
    const s = scheduleVocab(rec({ reps: 3, intervalDays: 20, ease: 1.4, lapses: 1 }), 1);
    expect(s).toMatchObject({ reps: 0, intervalDays: 0, lapses: 2 });
    expect(s.ease).toBe(1.3);
  });
});
