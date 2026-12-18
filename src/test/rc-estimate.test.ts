import { describe, expect, it } from "vitest";
import { estimateRcScore, projectRcScore } from "@/lib/et24";

const perf = (answered: number, correct: number, avgSec: number | null) => ({ answered, correct, avgSec });

describe("Ước tính điểm RC từ kết quả từng Part", () => {
  it("đủ 3 Part, kịp giờ → bằng quy đổi số câu đúng /100", () => {
    const pr = projectRcScore({ 5: perf(30, 24, 20), 6: perf(16, 12, 28), 7: perf(54, 40, 55) });
    expect(pr.unanswered).toBe(0);
    expect(pr.projectedCorrect).toBe(76);
    expect(pr.rc).toBe(estimateRcScore(76));
    expect(pr.rc).toBe(pr.rcNoTime);
    expect(pr.assumedParts).toEqual([]);
  });

  it("làm chậm quá 75 phút → câu cuối Part 7 không kịp, tính đoán 25%, điểm thấp hơn khi đủ giờ", () => {
    const pr = projectRcScore({ 5: perf(30, 24, 40), 6: perf(16, 12, 60), 7: perf(54, 40, 75) });
    expect(pr.neededSec).toBeGreaterThan(75 * 60);
    expect(pr.unanswered).toBeGreaterThan(0);
    expect(pr.rc).toBeLessThan(pr.rcNoTime);
  });

  it("chỉ luyện Part 5, 6 (như dữ liệu thật): Part 7 giả định theo tỉ lệ đúng TB, có điểm tương đương từng Part", () => {
    const pr = projectRcScore({ 5: perf(60, 43, 23), 6: perf(16, 7, 75), 7: perf(0, 0, null) });
    expect(pr.assumedParts).toEqual([7]);
    expect(pr.perPartRc[5]).toBe(estimateRcScore(72));
    expect(pr.perPartRc[6]).toBe(estimateRcScore(44));
    expect(pr.perPartRc[7]).toBeNull();
    // 23s·30 + 75s·16 + 60s·54 = 5130s > 4500s → không kịp ~11 câu
    expect(pr.neededSec).toBe(5130);
    expect(pr.unanswered).toBe(11);
    expect(pr.rc).toBeGreaterThan(200);
    expect(pr.rc).toBeLessThan(pr.rcNoTime);
  });
});
