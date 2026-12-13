import {
  ET24_CATEGORIES,
  type Et24CategoryId,
  type Et24PassageGroup,
  type Et24Question,
  type Et24Test,
} from "@/lib/et24";

/** Số câu mục tiêu mỗi lượt luyện chủ điểm (một đoạn văn Part 6/7 không bị cắt đôi nên có thể nhỉnh hơn). */
export const POOL_SET_SIZE = 20;

const pad2 = (n: number) => String(n).padStart(2, "0");

/** Số câu ảo duy nhất trong bộ gộp: tránh trùng số câu giữa các đề (vd câu 105 của Test 01 và Test 02). */
export function pooledQuestionNo(testNumber: number, no: number): number {
  return testNumber * 1000 + no;
}

function toPooled(test: Et24Test, q: Et24Question): Et24Question {
  return {
    ...q,
    no: pooledQuestionNo(test.testNumber, q.no),
    srcTestId: test.id,
    srcNo: q.no,
    label: `T${pad2(test.testNumber)}·${q.no}`,
  };
}

type PoolUnit =
  | { kind: "p5"; q: Et24Question; size: 1 }
  | { kind: "group"; part: 6 | 7; g: Et24PassageGroup; size: number };

/** Gom mọi câu thuộc một chủ điểm từ các đề, giữ thứ tự đề → số câu; đoạn văn chỉ giữ các câu đúng chủ điểm. */
export function collectCategoryUnits(tests: Et24Test[], cat: Et24CategoryId): PoolUnit[] {
  const units: PoolUnit[] = [];
  const sorted = [...tests].sort((a, b) => a.testNumber - b.testNumber);
  for (const test of sorted) {
    for (const q of test.part5) {
      if (q.category === cat) units.push({ kind: "p5", q: toPooled(test, q), size: 1 });
    }
    for (const [part, groups] of [
      [6, test.part6],
      [7, test.part7],
    ] as const) {
      for (const g of groups) {
        const qs = g.questions.filter((q) => q.category === cat);
        if (qs.length === 0) continue;
        units.push({
          kind: "group",
          part,
          size: qs.length,
          g: {
            ...g,
            id: `${test.id}-${g.id}`,
            header: `Test ${pad2(test.testNumber)} · ${g.header}`,
            questions: qs.map((q) => toPooled(test, q)),
          },
        });
      }
    }
  }
  return units;
}

/** Chia các câu của một chủ điểm thành nhiều lượt ~POOL_SET_SIZE câu, mỗi lượt là một Et24Test ảo. */
export function buildCategorySets(
  tests: Et24Test[],
  cat: Et24CategoryId,
  setSize = POOL_SET_SIZE,
): Et24Test[] {
  const units = collectCategoryUnits(tests, cat);
  const chunks: PoolUnit[][] = [];
  let cur: PoolUnit[] = [];
  let curSize = 0;
  for (const u of units) {
    if (curSize > 0 && curSize + u.size > setSize) {
      chunks.push(cur);
      cur = [];
      curSize = 0;
    }
    cur.push(u);
    curSize += u.size;
  }
  if (cur.length) chunks.push(cur);

  const name = ET24_CATEGORIES[cat].name;
  return chunks.map((chunk, i) => {
    const part5 = chunk.flatMap((u) => (u.kind === "p5" ? [u.q] : []));
    const part6 = chunk.flatMap((u) => (u.kind === "group" && u.part === 6 ? [u.g] : []));
    const part7 = chunk.flatMap((u) => (u.kind === "group" && u.part === 7 ? [u.g] : []));
    const count = chunk.reduce((s, u) => s + u.size, 0);
    return {
      id: `pool-${cat}`,
      title: `Chủ điểm: ${name} — Lượt ${i + 1}/${chunks.length} (${count} câu)`,
      testNumber: 0,
      part5,
      part6,
      part7,
      pooledCategory: cat,
    };
  });
}
