import type { ReactNode } from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { Et24Workspace } from "@/components/et24-workspace";
import { ET24_TESTS, loadEt24Test } from "@/data/et24";
import { ET26_TESTS, loadEt26Test } from "@/data/et26";

vi.mock("@tanstack/react-router", () => ({
  Link: ({ children, to, ...rest }: { children: ReactNode; to: string }) => (
    <a href={to} {...rest}>
      {children}
    </a>
  ),
}));

describe("Part 6: câu hỏi gọn & câu ngữ cảnh", () => {
  it("mọi câu Part 6 (ET24 + ET26) có đúng 1 chỗ trống, có bản dịch, và thẻ không in câu dài", async () => {
    const all = [
      ...(await Promise.all(ET24_TESTS.map((m) => loadEt24Test(m.id)))),
      ...(await Promise.all(ET26_TESTS.map((m) => loadEt26Test(m.id)))),
    ];
    let n = 0;
    for (const test of all) {
      for (const g of test.part6) {
        for (const q of g.questions) {
          const id = `${test.id} Q${q.no}`;
          expect(q.stem, id).not.toMatch(/^Blank\b|^Chọn câu/);
          expect(q.stem.match(/-{3,}/g)?.length ?? 0, id).toBe(1);
          expect(q.stemVi ?? "", id).toMatch(/-{3,}|_{3,}/);
          n++;
        }
      }
      const html = renderToString(<Et24Workspace test={test} initialMode="part6" />);
      // Thẻ câu chỉ hiện số + loại câu, không lặp lại câu chứa chỗ trống (chưa nộp bài).
      // Trong bài đọc, chỗ trống được vẽ thành khung riêng nên "chữ + -------" liền nhau chỉ có khi thẻ in lại câu.
      const esc = (s: string) =>
        s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#x27;");
      for (const q of test.part6.flatMap((g) => g.questions)) {
        const k = q.stem.indexOf("-------");
        // Chỗ trống ở đầu câu → lấy "------- + chữ phía sau"; còn lại lấy "chữ phía trước + -------"
        const snippet = k >= 8 ? q.stem.slice(k - 8, k + 7) : q.stem.slice(k, k + 15);
        expect(html, `${test.id} Q${q.no}`).not.toContain(esc(snippet));
      }
    }
    expect(n).toBe(all.length * 16);
  });
});

describe("Et24Workspace render regression", () => {
  it("renders all 10 ET24 tests (part5, part6, part7) without throwing", async () => {
    for (const meta of ET24_TESTS) {
      const test = await loadEt24Test(meta.id);
      for (const initialMode of ["part5", "part6", "part7"] as const) {
        const html = renderToString(<Et24Workspace test={test} initialMode={initialMode} />);
        expect(html.length, `${meta.id} ${initialMode}`).toBeGreaterThan(200);
      }
    }
  });

  it("renders every ET26 test (part5, part6, part7) with 100 questions and valid review data", async () => {
    for (const meta of ET26_TESTS) {
      const test = await loadEt26Test(meta.id);
      const qs = [...test.part5, ...test.part6.flatMap((g) => g.questions), ...test.part7.flatMap((g) => g.questions)];
      expect(qs.length, meta.id).toBe(meta.totalCount);
      for (const q of qs) expect(q.traps?.[q.answer], `${meta.id} Q${q.no}`).toBeUndefined();
      for (const initialMode of ["part5", "part6", "part7"] as const) {
        const html = renderToString(<Et24Workspace test={test} initialMode={initialMode} series="et26" />);
        expect(html.length, `${meta.id} ${initialMode}`).toBeGreaterThan(200);
      }
    }
  });
});
