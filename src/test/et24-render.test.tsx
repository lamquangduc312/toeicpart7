import type { ReactNode } from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { Et24VocabSection } from "@/components/et24-vocab-section";
import { buildBlankFills, Et24Workspace, fillBlankMarkers } from "@/components/et24-workspace";
import { splitPassageSegments } from "@/components/et24-passage-frame";
import { ET24_TESTS, loadEt24Test } from "@/data/et24";
import { ET26_TESTS, loadEt26Test } from "@/data/et26";

vi.mock("@tanstack/react-router", () => ({
  Link: ({ children, to, ...rest }: { children: ReactNode; to: string }) => (
    <a href={to} {...rest}>
      {children}
    </a>
  ),
  useRouter: () => ({
    history: { back: vi.fn() },
    navigate: vi.fn(),
  }),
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

describe("Cụm 2–3 văn bản Part 7", () => {
  it("đoạn kép tách đúng 2 văn bản, đoạn ba tách đúng 3 (cả bản gốc lẫn bản dịch)", async () => {
    const all = [
      ...(await Promise.all(ET24_TESTS.map((m) => loadEt24Test(m.id)))),
      ...(await Promise.all(ET26_TESTS.map((m) => loadEt26Test(m.id)))),
    ];
    let checked = 0;
    for (const test of all) {
      for (const g of test.part7) {
        if (g.passageType !== "double" && g.passageType !== "triple") continue;
        const want = g.passageType === "double" ? 2 : 3;
        const id = `${test.id} Q${g.questions[0]?.no}`;
        expect(splitPassageSegments(g.enParagraphs).length, `${id} EN`).toBe(want);
        if (g.viParagraphs.length > 0) expect(splitPassageSegments(g.viParagraphs).length, `${id} VI`).toBe(want);
        checked++;
      }
    }
    expect(checked).toBe(all.length * 5);
  });
});

describe("Dữ liệu lời giải hiển thị sạch", () => {
  it("các trường chữ luôn là chuỗi (không có mảng/đối tượng gây lỗi [object Object])", async () => {
    const all = [
      ...(await Promise.all(ET24_TESTS.map((m) => loadEt24Test(m.id)))),
      ...(await Promise.all(ET26_TESTS.map((m) => loadEt26Test(m.id)))),
    ];
    for (const test of all) {
      const qs = [...test.part5, ...test.part6.flatMap((g) => g.questions), ...test.part7.flatMap((g) => g.questions)];
      for (const q of qs) {
        for (const k of ["stem", "stemVi", "explanation", "paraphrase", "clueVi"] as const) {
          if (q[k] !== undefined) expect(typeof q[k], `${test.id} Q${q.no} ${k}`).toBe("string");
        }
        for (const c of q.clue ?? []) expect(typeof c, `${test.id} Q${q.no} clue`).toBe("string");
      }
    }
  });

  it("ký hiệu ---(131)--- trong manh mối được thay bằng đáp án, không in thô", async () => {
    const all = [
      ...(await Promise.all(ET24_TESTS.map((m) => loadEt24Test(m.id)))),
      ...(await Promise.all(ET26_TESTS.map((m) => loadEt26Test(m.id)))),
    ];
    let checked = 0;
    for (const test of all) {
      for (const g of test.part6) {
        const fills = buildBlankFills(g.questions);
        for (const q of g.questions) {
          for (const [text, vi] of [...(q.clue ?? []).map((c) => [c, false] as const), [q.clueVi ?? "", true] as const]) {
            if (!/-{3}\(?\d{3}\)?-{3}/.test(text)) continue;
            const html = renderToString(<>{fillBlankMarkers(text, q.no, fills, vi)}</>);
            expect(html, `${test.id} Q${q.no}`).not.toMatch(/-{3}\(?\d{3}\)?-{3}/);
            expect(html, `${test.id} Q${q.no}`).not.toContain("_____");
            checked++;
          }
        }
      }
    }
    expect(checked).toBeGreaterThan(100);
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

describe("ET24/ET26 Vocab & Collocation", () => {
  it("mọi mục từ vựng trong tất cả đề ET24 và ET26 đều có collocation không rỗng", async () => {
    const all = [
      ...(await Promise.all(ET24_TESTS.map((m) => loadEt24Test(m.id)))),
      ...(await Promise.all(ET26_TESTS.map((m) => loadEt26Test(m.id)))),
    ];
    for (const test of all) {
      const qs = [...test.part5, ...test.part6.flatMap((g) => g.questions), ...test.part7.flatMap((g) => g.questions)];
      for (const q of qs) {
        for (const v of q.vocab ?? []) {
          expect(v.colloc?.trim().length ?? 0, `${test.id} Q${q.no} (${v.term})`).toBeGreaterThan(0);
        }
      }
    }
  });

  it("Et24VocabSection hiển thị đủ 3 công cụ tương tác (Phát âm, Tra từ điển, Lưu SM-2)", async () => {
    const test = await loadEt24Test("test-01");
    const q = test.part5[0]!;
    const html = renderToString(
      <Et24VocabSection q={q} testTitle={test.title} compact onOpenDict={() => {}} />,
    );
    // Thẻ gọn: nút nghe dạng biểu tượng cạnh từ, 1 hàng nút nhỏ
    expect(html).toContain(`aria-label="Nghe &quot;${q.vocab![0]!.term}&quot;"`);
    expect(html).toContain("Nghe chậm");
    expect(html).toContain(q.vocab![0]!.colloc!);
    expect(html).toContain("Tra từ");
    expect(html).toContain("Longman");
    expect(html).toContain("Oxford");
    expect(html).toContain("Lưu ôn");
    // Bản đầy đủ (cửa sổ Câu sai) giữ nhãn chữ
    const full = renderToString(<Et24VocabSection q={q} testTitle={test.title} onOpenDict={() => {}} />);
    expect(full).toContain("Collocations:");
    expect(full).toContain("Lưu để ôn");
  });
});
