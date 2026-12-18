export type Et24CategoryId =
  | "word-form"
  | "verb-tense-voice"
  | "pronouns-determiners"
  | "prep-conj"
  | "vocab-collocation"
  | "p6-sentence"
  | "p7-main-idea"
  | "p7-detail-paraphrase"
  | "p7-not-true"
  | "p7-inference"
  | "p7-vocab-insert"
  | "p7-cross-ref";

export interface Et24Option {
  k: "A" | "B" | "C" | "D";
  text: string;
  textVi?: string;
}

export interface Et24VocabItem {
  term: string;
  meaning: string;
  /** Collocation / cụm đi kèm hoặc paraphrase hay gặp. */
  colloc?: string;
}

export interface Et24Question {
  no: number;
  part: 5 | 6 | 7;
  stem: string;
  stemVi: string;
  options: Et24Option[];
  answer: "A" | "B" | "C" | "D";
  explanation: string;
  category: Et24CategoryId;
  /** Câu/cụm NGUYÊN VĂN trong đề làm căn cứ chọn đáp án (Part 6/7 được tô vàng trong đoạn văn). */
  clue?: string[];
  /** Dịch nghĩa phần manh mối. */
  clueVi?: string;
  /** Cặp diễn đạt tương đương giữa bài đọc và đáp án, vd "'all of the reviews were excellent' ⇄ 'rated very highly'". */
  paraphrase?: string;
  /** Lý do loại từng phương án sai, mở đầu bằng tên loại bẫy. */
  traps?: Partial<Record<"A" | "B" | "C" | "D", string>>;
  /** Từ vựng & collocation đáng nhớ trong câu/đoạn. */
  vocab?: Et24VocabItem[];
  /** Chỉ có ở bộ luyện chủ điểm gộp nhiều đề: đề gốc và số câu gốc để lưu tiến độ đúng chỗ. */
  srcTestId?: string;
  srcNo?: number;
  /** Nhãn hiển thị thay cho số câu (vd "T03·105") khi câu được gộp từ nhiều đề. */
  label?: string;
}

export interface Et24PassageGroup {
  id: string;
  startNo: number;
  endNo: number;
  part: 6 | 7;
  passageType: "part6" | "single" | "double" | "triple";
  header: string;
  enParagraphs: string[];
  viParagraphs: string[];
  questions: Et24Question[];
}

export interface Et24Test {
  id: string;
  title: string;
  testNumber: number;
  part5: Et24Question[];
  part6: Et24PassageGroup[];
  part7: Et24PassageGroup[];
  /** Có giá trị khi đây là bộ luyện một chủ điểm gộp từ cả 10 đề. */
  pooledCategory?: Et24CategoryId;
}

export interface Et24CategoryMeta {
  id: Et24CategoryId;
  name: string;
  shortName: string;
  partGroup: "Part 5–6" | "Part 7";
  targetTimeSec: number;
  description: string;
  studyTips: string[];
}

export const ET24_CATEGORIES: Record<Et24CategoryId, Et24CategoryMeta> = {
  "word-form": {
    id: "word-form",
    name: "Từ loại (N / V / Adj / Adv)",
    shortName: "Từ loại",
    partGroup: "Part 5–6",
    targetTimeSec: 15,
    description: "Chọn đúng danh từ, động từ, tính từ hoặc trạng từ dựa vào vị trí trong câu.",
    studyTips: [
      "Nhìn ngay 2 từ đứng trước và sau chỗ trống — 80% câu từ loại không cần dịch hết câu.",
      "Nhớ cụm cố định: a/the + (Adv) + Adj + N; Adv bổ nghĩa cho V, Adj hoặc cả câu.",
      "Cẩn thận bẫy danh từ ghép (N + N) và tính từ đuôi -ed / -ing.",
    ],
  },
  "verb-tense-voice": {
    id: "verb-tense-voice",
    name: "Thì, Thể & Dạng động từ",
    shortName: "Động từ",
    partGroup: "Part 5–6",
    targetTimeSec: 20,
    description: "Chia thì, câu bị động, rút gọn mệnh đề quan hệ, To-V và V-ing.",
    studyTips: [
      "Xác định xem câu đã có động từ chia thì chính chưa; nếu rồi thì chỗ trống thường là To-V / V-ing / V3.",
      "Kiểm tra tân ngữ sau chỗ trống: thiếu tân ngữ trực tiếp thường là bị động (be + V3).",
      "Thuộc dấu hiệu mệnh đề thời gian (until, once, when + hiện tại đơn/HTHT).",
    ],
  },
  "pronouns-determiners": {
    id: "pronouns-determiners",
    name: "Đại từ & Hạn định từ",
    shortName: "Đại từ",
    partGroup: "Part 5–6",
    targetTimeSec: 15,
    description: "Phân biệt đại từ nhân xưng, tân ngữ, tính từ sở hữu, đại từ sở hữu/phản thân và lượng từ.",
    studyTips: [
      "Trước danh từ dùng tính từ sở hữu (his/their); đứng một mình làm chủ/tân ngữ dùng đại từ sở hữu (his/theirs).",
      "Đại từ phản thân (-self/-selves) chỉ dùng khi chủ ngữ và tân ngữ là cùng một đối tượng hoặc để nhấn mạnh.",
      "Chú ý sự hòa hợp số ít/số nhiều với some of, any, those, each.",
    ],
  },
  "prep-conj": {
    id: "prep-conj",
    name: "Giới từ & Liên từ",
    shortName: "Giới / Liên từ",
    partGroup: "Part 5–6",
    targetTimeSec: 22,
    description: "Phân biệt giới từ (+ cụm N/V-ing) với liên từ (+ mệnh đề S + V) và trạng từ liên kết.",
    studyTips: [
      "Tách nhanh cấu trúc sau chỗ trống: nếu là cụm danh từ -> loại ngay liên từ (Although, Because, While).",
      "Nhóm hay nhầm: Despite/In spite of (+ N) vs Although/Even though (+ S+V); Due to/Owing to (+ N) vs Because (+ S+V).",
      "Học kỹ cặp giới từ thời gian/nơi chốn: within, until, by, throughout, prior to.",
    ],
  },
  "vocab-collocation": {
    id: "vocab-collocation",
    name: "Từ vựng & Collocations",
    shortName: "Từ vựng",
    partGroup: "Part 5–6",
    targetTimeSec: 25,
    description: "Chọn từ đúng nghĩa theo ngữ cảnh công sở và cụm từ kết hợp tự nhiên.",
    studyTips: [
      "Học theo cụm (make deliveries, extended warranty, tentative schedule) thay vì học từ đơn lẻ.",
      "Nếu không chắc nghĩa 1 từ, hãy loại trừ trước các đáp án bạn biết chắc sai ngữ cảnh.",
      "Ghi các từ hay sai vào mục Từ vựng của app để ôn lặp lại mỗi ngày.",
    ],
  },
  "p6-sentence": {
    id: "p6-sentence",
    name: "Điền câu vào đoạn văn (Part 6)",
    shortName: "Điền câu",
    partGroup: "Part 5–6",
    targetTimeSec: 40,
    description: "Chọn câu hoàn chỉnh phù hợp với mạch logic giữa câu trước và câu sau.",
    studyTips: [
      "Đọc kỹ 1 câu trước và 1 câu sau chỗ trống để tìm từ nối (However, Therefore, This, Such...).",
      "Kiểm tra đại từ thay thế (it, they, these, he/she) trong 4 đáp án xem có khớp danh từ câu trước không.",
      "Chú ý thì động từ của câu cần điền phải nhất quán với mạch thời gian của đoạn.",
    ],
  },
  "p7-main-idea": {
    id: "p7-main-idea",
    name: "Ý chính & Mục đích văn bản",
    shortName: "Ý chính",
    partGroup: "Part 7",
    targetTimeSec: 45,
    description: "Xác định mục đích email, thông báo, bài báo (Main purpose / Why written).",
    studyTips: [
      "Đọc tiêu đề (Subject/Title) và 2–3 câu đầu tiên của văn bản trước.",
      "Cảnh giác với bẫy: đáp án đúng thường paraphrase động từ mục đích (inform -> announce, request -> ask for).",
      "Tránh chọn đáp án chỉ nhắc đến một chi tiết nhỏ ở cuối bài.",
    ],
  },
  "p7-detail-paraphrase": {
    id: "p7-detail-paraphrase",
    name: "Tìm chi tiết & Paraphrase",
    shortName: "Chi tiết",
    partGroup: "Part 7",
    targetTimeSec: 55,
    description: "Tìm thông tin cụ thể trong đoạn đơn bằng kỹ năng quét từ khóa và nhận diện cách diễn đạt tương đương.",
    studyTips: [
      "Gạch chân từ khóa khó thay thế trong câu hỏi (tên riêng, ngày tháng, số tiền, địa điểm) để định vị nhanh.",
      "Đáp án đúng hiếm khi chép nguyên văn từ trong bài mà thường dùng từ đồng nghĩa (paraphrase).",
      "Đọc trọn vẹn cả câu chứa từ khóa và câu kế tiếp để tránh bẫy đổi ý ở vế sau.",
    ],
  },
  "p7-not-true": {
    id: "p7-not-true",
    name: "Câu hỏi phủ định (NOT / TRUE)",
    shortName: "NOT / TRUE",
    partGroup: "Part 7",
    targetTimeSec: 70,
    description: "Tìm phương án KHÔNG được nhắc đến hoặc SAI so với nội dung bài đọc.",
    studyTips: [
      "Dùng phương pháp loại trừ ngược: gạch nhanh 3 phương án ĐÚNG có xuất hiện trong bài.",
      "Nếu thiếu thời gian ở cuối giờ, có thể đánh dấu làm sau cùng vì câu này tốn nhiều thời gian nhất.",
      "Chú ý các từ cực đoan (only, all, never, free) — đây thường là dấu hiệu bẫy sai sự thật.",
    ],
  },
  "p7-inference": {
    id: "p7-inference",
    name: "Suy luận & Ngụ ý (Inference)",
    shortName: "Suy luận",
    partGroup: "Part 7",
    targetTimeSec: 65,
    description: "Suy ra thông tin được gợi ý (suggested, implied, most likely) từ dữ kiện bài đọc.",
    studyTips: [
      "Suy luận trong TOEIC luôn bám sát dữ kiện thực tế trong bài, không suy diễn theo kiến thức ngoài.",
      "Kiểm tra chức danh người gửi/nhận, ngày tháng và lý do viết thư để suy ra bối cảnh.",
      "Loại ngay phương án chứa thông tin trái ngược hoặc quá đà so với đoạn văn.",
    ],
  },
  "p7-vocab-insert": {
    id: "p7-vocab-insert",
    name: "Từ vựng ngữ cảnh & Chèn câu [1]-[4]",
    shortName: "Từ / Chèn câu",
    partGroup: "Part 7",
    targetTimeSec: 50,
    description: "Tìm từ đồng nghĩa gần nhất trong ngữ cảnh hoặc chọn vị trí [1]–[4] để chèn câu.",
    studyTips: [
      "Với câu đồng nghĩa: thay thử từng đáp án vào đúng vị trí trong câu gốc để kiểm tra nghĩa.",
      "Với câu chèn [1]–[4]: tìm từ nối, đại từ (it, they, this, such) trong câu cần chèn để khớp câu trước đó.",
    ],
  },
  "p7-cross-ref": {
    id: "p7-cross-ref",
    name: "Liên kết đa văn bản (Double / Triple)",
    shortName: "Đa văn bản",
    partGroup: "Part 7",
    targetTimeSec: 75,
    description: "Tổng hợp thông tin từ 2 hoặc 3 văn bản liên quan (email + hóa đơn + lịch trình).",
    studyTips: [
      "Đọc lướt tiêu đề và mối quan hệ giữa các văn bản (ai gửi cho ai, bảng biểu nói về gì).",
      "Khi câu hỏi có tên riêng hoặc mã đơn hàng ở văn bản 1, hãy tra đối chiếu sang bảng/lịch ở văn bản 2–3.",
      "Ghi chú nhanh các mốc thay đổi (ví dụ: dời lịch, giảm giá mới, lỗi giao hàng) giữa các văn bản.",
    ],
  },
};

export const PACE_BENCHMARKS: Record<5 | 6 | 7, { targetSec: number; warnSec: number; targetMinutes: number }> = {
  5: { targetSec: 22, warnSec: 30, targetMinutes: 10 },
  6: { targetSec: 30, warnSec: 45, targetMinutes: 8 },
  7: { targetSec: 60, warnSec: 80, targetMinutes: 55 },
};

/**
 * Quy đổi số câu đúng Reading (trên thang 100 câu) sang điểm TOEIC RC (5 - 495).
 */
export function estimateRcScore(correctCount: number, totalCount = 100): number {
  if (totalCount <= 0) return 5;
  const scaled100 = Math.round((correctCount / totalCount) * 100);
  if (scaled100 <= 10) return 5;
  if (scaled100 >= 97) return 495;
  // Bảng quy đổi sát chuẩn ETS: ~50 câu ≈ 225, ~65 câu ≈ 315, ~78 câu ≈ 385, ~85 câu ≈ 425
  const raw = Math.round((scaled100 * 5.2 - 30) / 5) * 5;
  return Math.max(5, Math.min(495, raw));
}

/** Số câu mỗi Part trong một đề Reading thật (100 câu / 75 phút). */
export const PART_QUESTION_COUNTS: Record<5 | 6 | 7, number> = { 5: 30, 6: 16, 7: 54 };
export const READING_TIME_SEC = 75 * 60;

export interface PartPerf {
  answered: number;
  correct: number;
  /** Giây trung bình mỗi câu (null nếu chưa đo). */
  avgSec: number | null;
}

export interface RcProjection {
  /** Điểm RC ước tính khi thi thật 75 phút với độ chính xác + tốc độ hiện tại. */
  rc: number;
  /** Điểm RC nếu đủ thời gian làm hết 100 câu (chỉ tính độ chính xác). */
  rcNoTime: number;
  /** Số câu đúng dự kiến trên 100. */
  projectedCorrect: number;
  /** Thời gian cần để làm hết 100 câu với tốc độ hiện tại (giây). */
  neededSec: number;
  /** Số câu không kịp làm trong 75 phút (tính đoán bừa 25%). */
  unanswered: number;
  /** Part chưa có dữ liệu → dùng giả định (độ chính xác TB các Part đã làm, tốc độ mục tiêu). */
  assumedParts: (5 | 6 | 7)[];
  /** Điểm RC tương đương nếu cả bài giữ đúng tỉ lệ của riêng từng Part (null nếu chưa làm Part đó). */
  perPartRc: Record<5 | 6 | 7, number | null>;
}

/**
 * Ước tính điểm RC từ kết quả từng Part (kể cả khi chỉ luyện lẻ từng Part):
 * 1. Mỗi Part dùng tỉ lệ đúng và tốc độ thật của bạn; Part chưa làm dùng tỉ lệ đúng trung bình các Part đã làm
 *    và tốc độ mục tiêu (đánh dấu "giả định").
 * 2. Làm lần lượt Part 5 → 6 → 7 trong 75 phút; câu không kịp làm tính đoán bừa đúng 25%.
 * 3. Quy đổi số câu đúng /100 sang RC bằng estimateRcScore.
 */
export function projectRcScore(parts: Record<5 | 6 | 7, PartPerf>): RcProjection {
  const ps = [5, 6, 7] as const;
  const known = ps.filter((p) => parts[p].answered > 0);
  const knownAnswered = known.reduce((a, p) => a + parts[p].answered, 0);
  const knownCorrect = known.reduce((a, p) => a + parts[p].correct, 0);
  const fallbackAcc = knownAnswered > 0 ? knownCorrect / knownAnswered : 0.5;
  const assumedParts = ps.filter((p) => parts[p].answered === 0);

  let remaining = READING_TIME_SEC;
  let correct = 0;
  let correctNoTime = 0;
  let unanswered = 0;
  let neededSec = 0;
  const perPartRc = { 5: null, 6: null, 7: null } as Record<5 | 6 | 7, number | null>;
  for (const p of ps) {
    const n = PART_QUESTION_COUNTS[p];
    const perf = parts[p];
    const acc = perf.answered > 0 ? perf.correct / perf.answered : fallbackAcc;
    const sec = Math.max(1, perf.avgSec ?? PACE_BENCHMARKS[p].targetSec);
    if (perf.answered > 0) perPartRc[p] = estimateRcScore(Math.round(acc * 100), 100);
    neededSec += n * sec;
    const done = Math.min(n, Math.floor(remaining / sec));
    remaining -= done * sec;
    correct += acc * done + 0.25 * (n - done);
    correctNoTime += acc * n;
    unanswered += n - done;
  }
  const projectedCorrect = Math.round(correct);
  return {
    rc: estimateRcScore(projectedCorrect, 100),
    rcNoTime: estimateRcScore(Math.round(correctNoTime), 100),
    projectedCorrect,
    neededSec: Math.round(neededSec),
    unanswered,
    assumedParts,
    perPartRc,
  };
}
