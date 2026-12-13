import type { Et24Test } from "@/lib/et24";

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
  { id: "test-01", testNumber: 1, title: "ET24 Reading — Test 01", part5Count: 30, part6Count: 16, part7Count: 42, totalCount: 88 },
  { id: "test-02", testNumber: 2, title: "ET24 Reading — Test 02", part5Count: 30, part6Count: 16, part7Count: 42, totalCount: 88 },
  { id: "test-03", testNumber: 3, title: "ET24 Reading — Test 03", part5Count: 30, part6Count: 16, part7Count: 34, totalCount: 80 },
  { id: "test-04", testNumber: 4, title: "ET24 Reading — Test 04", part5Count: 30, part6Count: 16, part7Count: 54, totalCount: 100 },
  { id: "test-05", testNumber: 5, title: "ET24 Reading — Test 05", part5Count: 30, part6Count: 0, part7Count: 54, totalCount: 84 },
  { id: "test-06", testNumber: 6, title: "ET24 Reading — Test 06", part5Count: 0, part6Count: 0, part7Count: 52, totalCount: 52 },
  { id: "test-07", testNumber: 7, title: "ET24 Reading — Test 07", part5Count: 0, part6Count: 0, part7Count: 54, totalCount: 54 },
  { id: "test-08", testNumber: 8, title: "ET24 Reading — Test 08", part5Count: 0, part6Count: 12, part7Count: 54, totalCount: 66 },
  { id: "test-09", testNumber: 9, title: "ET24 Reading — Test 09", part5Count: 0, part6Count: 16, part7Count: 54, totalCount: 70 },
  { id: "test-10", testNumber: 10, title: "ET24 Reading — Test 10", part5Count: 0, part6Count: 8, part7Count: 52, totalCount: 60 },
];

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
