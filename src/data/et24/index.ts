import type { Et24CategoryId, Et24Test } from "@/lib/et24";

export interface Et24TestMeta {
  id: string;
  testNumber: number;
  title: string;
  part5Count: number;
  part6Count: number;
  part7Count: number;
  totalCount: number;
}

export const ET24_TESTS: Et24TestMeta[] = [
  { id: "test-01", testNumber: 1, title: "ET24 Reading — Test 01", part5Count: 30, part6Count: 16, part7Count: 54, totalCount: 100 },
  { id: "test-02", testNumber: 2, title: "ET24 Reading — Test 02", part5Count: 30, part6Count: 16, part7Count: 54, totalCount: 100 },
  { id: "test-03", testNumber: 3, title: "ET24 Reading — Test 03", part5Count: 30, part6Count: 16, part7Count: 54, totalCount: 100 },
  { id: "test-04", testNumber: 4, title: "ET24 Reading — Test 04", part5Count: 30, part6Count: 16, part7Count: 54, totalCount: 100 },
  { id: "test-05", testNumber: 5, title: "ET24 Reading — Test 05", part5Count: 30, part6Count: 16, part7Count: 54, totalCount: 100 },
  { id: "test-06", testNumber: 6, title: "ET24 Reading — Test 06", part5Count: 30, part6Count: 16, part7Count: 54, totalCount: 100 },
  { id: "test-07", testNumber: 7, title: "ET24 Reading — Test 07", part5Count: 30, part6Count: 16, part7Count: 54, totalCount: 100 },
  { id: "test-08", testNumber: 8, title: "ET24 Reading — Test 08", part5Count: 30, part6Count: 16, part7Count: 54, totalCount: 100 },
  { id: "test-09", testNumber: 9, title: "ET24 Reading — Test 09", part5Count: 30, part6Count: 16, part7Count: 54, totalCount: 100 },
  { id: "test-10", testNumber: 10, title: "ET24 Reading — Test 10", part5Count: 30, part6Count: 16, part7Count: 54, totalCount: 100 },
];

/** Số câu của mỗi chủ điểm gộp trên cả 10 đề (test kiểm tra khớp với dữ liệu thật). */
export const ET24_CATEGORY_COUNTS: Record<Et24CategoryId, number> = {
  "word-form": 96,
  "verb-tense-voice": 55,
  "pronouns-determiners": 38,
  "prep-conj": 74,
  "vocab-collocation": 158,
  "p6-sentence": 39,
  "p7-main-idea": 42,
  "p7-detail-paraphrase": 162,
  "p7-not-true": 22,
  "p7-inference": 132,
  "p7-vocab-insert": 48,
  "p7-cross-ref": 134,
};

export function loadAllEt24Tests(): Promise<Et24Test[]> {
  return Promise.all(ET24_TESTS.map((t) => loadEt24Test(t.id)));
}

const loaders: Record<string, () => Promise<{ default: Et24Test }>> = {
  "test-01": () => import("./test-01.json") as Promise<{ default: Et24Test }>,
  "test-02": () => import("./test-02.json") as Promise<{ default: Et24Test }>,
  "test-03": () => import("./test-03.json") as Promise<{ default: Et24Test }>,
  "test-04": () => import("./test-04.json") as Promise<{ default: Et24Test }>,
  "test-05": () => import("./test-05.json") as Promise<{ default: Et24Test }>,
  "test-06": () => import("./test-06.json") as Promise<{ default: Et24Test }>,
  "test-07": () => import("./test-07.json") as Promise<{ default: Et24Test }>,
  "test-08": () => import("./test-08.json") as Promise<{ default: Et24Test }>,
  "test-09": () => import("./test-09.json") as Promise<{ default: Et24Test }>,
  "test-10": () => import("./test-10.json") as Promise<{ default: Et24Test }>,
};

export function getEt24TestMeta(testId: string): Et24TestMeta | undefined {
  return ET24_TESTS.find((t) => t.id === testId);
}

export async function loadEt24Test(testId: string): Promise<Et24Test> {
  const loader = loaders[testId];
  if (!loader) throw new Error(`Không tìm thấy đề ET24: ${testId}`);
  const mod = await loader();
  return mod.default;
}
