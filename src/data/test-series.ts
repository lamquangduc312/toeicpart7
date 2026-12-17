/**
 * Danh sách bộ đề luyện thi Reading dùng chung cho trang Luyện đề, Tiến độ và Từ vựng.
 *
 * Thêm bộ đề mới (ví dụ ET27):
 *  1. Thêm "et27" vào TEST_SERIES_IDS trong src/lib/progress.ts.
 *  2. Tạo src/data/et27/index.ts (giống et26) và route src/routes/et27.$testId.tsx (chép et26.$testId.tsx).
 *  3. Thêm 1 mục vào TEST_SERIES bên dưới. Trang Luyện đề, Tiến độ, Từ vựng tự nhận bộ mới.
 */
import { ET24_TESTS, loadEt24Test, type Et24TestMeta } from "@/data/et24";
import { ET26_TESTS, loadEt26Test } from "@/data/et26";
import type { Et24Test } from "@/lib/et24";
import type { TestSeries } from "@/lib/progress";

export interface TestSeriesMeta {
  id: TestSeries;
  /** Nhãn ngắn trên chip / thẻ, ví dụ "ET26". */
  short: string;
  /** Tên đầy đủ, ví dụ "ETS TOEIC 2026 Reading". */
  name: string;
  badge?: string;
  /** Route trang làm đề của bộ này. */
  route: "/et24/$testId" | "/et26/$testId";
  tests: Et24TestMeta[];
  load: (testId: string) => Promise<Et24Test>;
}

/** Bộ mới nhất đứng trước. */
export const TEST_SERIES: TestSeriesMeta[] = [
  {
    id: "et26",
    short: "ET26",
    name: "ETS TOEIC 2026 Reading",
    badge: "Mới nhất",
    route: "/et26/$testId",
    tests: ET26_TESTS,
    load: loadEt26Test,
  },
  {
    id: "et24",
    short: "ET24",
    name: "ETS TOEIC 2024 Reading",
    route: "/et24/$testId",
    tests: ET24_TESTS,
    load: loadEt24Test,
  },
];

export function getTestSeries(id: TestSeries): TestSeriesMeta {
  const s = TEST_SERIES.find((x) => x.id === id);
  if (!s) throw new Error(`Chưa khai báo bộ đề ${id} trong TEST_SERIES`);
  return s;
}

/** Bộ đề theo tiêu đề đề thi ("ET26 Reading — Test 02" → ET26); mặc định ET24 (bộ chủ điểm gộp từ ET24). */
export function seriesFromTitle(title: string): TestSeriesMeta {
  return TEST_SERIES.find((s) => title.toUpperCase().startsWith(s.short)) ?? getTestSeries("et24");
}

export const pad2 = (n: number | string) => String(n).padStart(2, "0");

/** Nhãn nhóm "ET26 · Test 02" của một đề. */
export function testGroupLabel(series: TestSeries, testNumber: number | string): string {
  return `${getTestSeries(series).short} · Test ${pad2(testNumber)}`;
}

/**
 * Từ vựng đã lưu thuộc đề nào. Đọc được cả mã mới (custom:et26:test-02:L131:...) lẫn từ lưu kiểu cũ
 * (mã custom:et24:L131:..., nhãn "ET26 Reading — Test 02 · Câu 131" hoặc câu bộ chủ điểm "Câu 8131" = Test 08 câu 131).
 */
export function savedVocabSource(entry: { id: string; lessonLabel: string }): {
  series: TestSeries;
  testNumber: number;
  questionNo: number | null;
  group: string;
} | null {
  const m = entry.id.match(/^custom:([a-z0-9]+):test-(\d+):L(\d+):/);
  if (m && TEST_SERIES.some((s) => s.id === m[1])) {
    const series = m[1] as TestSeries;
    return { series, testNumber: Number(m[2]), questionNo: Number(m[3]), group: testGroupLabel(series, m[2]!) };
  }
  const label = entry.lessonLabel ?? "";
  const no = label.match(/Câu\s*(\d+)/)?.[1];
  const t = label.match(/Test\s*(\d+)/i)?.[1];
  if (t) {
    const series = seriesFromTitle(label).id;
    return { series, testNumber: Number(t), questionNo: no ? Number(no) : null, group: testGroupLabel(series, t) };
  }
  if (no && no.length >= 4) {
    const n = Number(no);
    const testNumber = Math.floor(n / 1000);
    return { series: "et24", testNumber, questionNo: n % 1000, group: testGroupLabel("et24", testNumber) };
  }
  return null;
}
