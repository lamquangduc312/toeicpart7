import type { Et24TestMeta } from "@/data/et24";
import type { Et24Test } from "@/lib/et24";

export const ET26_TESTS: Et24TestMeta[] = [
  { id: "test-01", testNumber: 1, title: "ET26 Reading — Test 01", part5Count: 30, part6Count: 16, part7Count: 54, totalCount: 100 },
  { id: "test-02", testNumber: 2, title: "ET26 Reading — Test 02", part5Count: 30, part6Count: 16, part7Count: 54, totalCount: 100 },
];

export function loadAllEt26Tests(): Promise<Et24Test[]> {
  return Promise.all(ET26_TESTS.map((t) => loadEt26Test(t.id)));
}

const loaders: Record<string, () => Promise<{ default: Et24Test }>> = {
  "test-01": () => import("./test-01.json") as Promise<{ default: Et24Test }>,
  "test-02": () => import("./test-02.json") as Promise<{ default: Et24Test }>,
};

export function getEt26TestMeta(testId: string): Et24TestMeta | undefined {
  return ET26_TESTS.find((t) => t.id === testId);
}

export async function loadEt26Test(testId: string): Promise<Et24Test> {
  const loader = loaders[testId];
  if (!loader) throw new Error(`Không tìm thấy đề ET26: ${testId}`);
  const mod = await loader();
  return mod.default;
}
