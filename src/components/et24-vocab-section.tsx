import { useState } from "react";
import {
  extractLookupKeywords,
  longmanUrl,
  lookupIpa,
  openDictTab,
  oxfordUrl,
  speakEnglish,
} from "@/lib/dictionary";
import { pad2, seriesFromTitle, testGroupLabel } from "@/data/test-series";
import type { Et24Question } from "@/lib/et24";
import {
  customVocabId,
  etVocabId,
  saveCustomVocab,
  setCustomVocabIpa,
  useProgress,
  type TestSeries,
} from "@/lib/progress";

/**
 * Xác định đề gốc của câu: bộ chủ điểm (gộp nhiều đề ET24) có srcTestId/srcNo,
 * còn trang đề lấy từ tiêu đề "ET24 Reading — Test 08" / "ET26 Reading — Test 02".
 */
export function vocabSource(q: Et24Question, testTitle: string) {
  // Bộ chủ điểm chỉ gộp câu ET24 nên có srcTestId thì là ET24
  const series: TestSeries = q.srcTestId ? "et24" : seriesFromTitle(testTitle).id;
  const num = q.srcTestId?.match(/\d+/)?.[0] ?? testTitle.match(/Test\s*(\d+)/i)?.[1];
  const testId = q.srcTestId ?? (num ? `test-${pad2(num)}` : "unknown");
  const no = q.srcNo ?? q.no;
  const label = num ? `${testGroupLabel(series, num)} · Câu ${no}` : `${testTitle} · Câu ${no}`;
  return { series, testId, no, label };
}

interface Et24VocabSectionProps {
  q: Et24Question;
  testTitle: string;
  compact?: boolean;
  onOpenDict: (term: string) => void;
}

function fillBlankText(text: string, answer?: string): string {
  const m = text.match(/-{3,}|_{3,}/);
  if (!m || m.index === undefined || !answer?.trim()) return text;
  return `${text.slice(0, m.index)}${answer.trim()}${text.slice(m.index + m[0].length)}`;
}

/**
 * Hiển thị danh sách từ vựng & collocations của một câu hỏi ET24/ET26
 * với đầy đủ 3 công cụ: Phát âm (1.0x / 0.8x), Tra từ điển (tại chỗ + Longman/Oxford),
 * và Lưu ôn lặp lại ngắt quãng (SM-2).
 */
export function Et24VocabSection({
  q,
  testTitle,
  compact = false,
  onOpenDict,
}: Et24VocabSectionProps) {
  const store = useProgress();
  const [selectedKwByKey, setSelectedKwByKey] = useState<Record<string, string>>({});

  if (!q.vocab || q.vocab.length === 0) return null;

  const answerOpt = q.options.find((o) => o.k === q.answer);
  const exEn = q.part === 6 ? fillBlankText(q.stem, answerOpt?.text) : q.stem;
  const exVi = q.stemVi ? (q.part === 6 ? fillBlankText(q.stemVi, answerOpt?.textVi) : q.stemVi) : "";
  const exampleText = exVi ? `${exEn} — ${exVi}` : exEn;
  const src = vocabSource(q, testTitle);

  return (
    <div
      className={
        compact
          ? "mt-2 space-y-2 rounded-xl border border-teal-200/80 bg-teal-50/40 p-2.5 dark:border-teal-800/60 dark:bg-teal-950/25"
          : "space-y-2.5 rounded-2xl border border-teal-200 bg-teal-50/40 p-4 dark:border-teal-800/60 dark:bg-teal-950/25"
      }
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p
          className={
            compact
              ? "text-xs font-extrabold text-teal-800 dark:text-teal-300"
              : "text-xs font-extrabold uppercase tracking-wide text-teal-800 dark:text-teal-300 sm:text-sm"
          }
        >
          📚 Từ vựng & Collocations cần nhớ
        </p>
        {!compact ? (
          <span className="text-xs text-slate-600 dark:text-slate-300">
            Nghe phát âm · Tra từ điển · Lưu vào mục Từ vựng để ôn lặp lại
          </span>
        ) : null}
      </div>

      <div className={compact ? "space-y-2" : "grid gap-2.5 sm:grid-cols-2"}>
        {q.vocab.map((v) => {
          const savedId = etVocabId(src.series, src.testId, src.no, v.term);
          // Từ lưu bằng mã cũ (chỉ có số câu) chỉ tính là đã lưu nếu đúng đề này
          const legacy = store.customVocab[customVocabId("et24", q.no, v.term)];
          const isSaved = !!store.customVocab[savedId] || !!legacy?.lessonLabel.startsWith(testTitle);
          const keywords = extractLookupKeywords(v.term);
          const kwKey = `${q.no}:${v.term}`;
          const activeKw =
            selectedKwByKey[kwKey] ??
            (keywords.length > 1 ? keywords[keywords.length - 1] : v.term);

          return (
            <div
              key={v.term}
              className={
                compact
                  ? "flex flex-col gap-1.5 rounded-lg border border-teal-200/80 bg-white p-2.5 dark:border-slate-700 dark:bg-slate-900/80"
                  : "flex flex-col justify-between gap-2 rounded-xl border border-teal-200/80 bg-white p-3 dark:border-slate-700 dark:bg-slate-900/80"
              }
            >
              <div>
                <div className="flex flex-wrap items-baseline gap-1.5">
                  <span
                    className={
                      compact
                        ? "font-display text-sm font-extrabold text-slate-900 dark:text-white"
                        : "font-display text-base font-extrabold text-slate-900 dark:text-white"
                    }
                  >
                    {v.term}
                  </span>
                  <span
                    className={
                      compact
                        ? "text-xs text-slate-700 dark:text-slate-200"
                        : "text-sm text-slate-700 dark:text-slate-200"
                    }
                  >
                    — {v.meaning}
                  </span>
                </div>
                {v.colloc ? (
                  <p
                    className={
                      compact
                        ? "mt-0.5 text-xs italic text-sky-700 dark:text-sky-300"
                        : "mt-1 text-xs italic text-sky-700 dark:text-sky-300 sm:text-sm"
                    }
                  >
                    Collocations: {v.colloc}
                  </p>
                ) : null}
                {keywords.length > 1 ? (
                  <div className="mt-1.5 flex flex-wrap items-center gap-1 text-[11px]">
                    <span className="font-semibold text-slate-500 dark:text-slate-400">
                      Từ khóa tra:
                    </span>
                    {keywords.map((kw) => (
                      <button
                        key={kw}
                        type="button"
                        onClick={() =>
                          setSelectedKwByKey((prev) => ({ ...prev, [kwKey]: kw }))
                        }
                        className={`rounded-md border px-1.5 py-0.5 font-semibold transition ${
                          activeKw === kw
                            ? "border-sky-600 bg-sky-600 text-white"
                            : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                        }`}
                      >
                        {kw}
                      </button>
                    ))}
                  </div>
                ) : null}
              </div>

              <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                <button
                  type="button"
                  onClick={() => speakEnglish(v.term, 1.0)}
                  title="Nghe phát âm chuẩn cả cụm"
                  className="btn btn-sm border-2 border-b-[3px] border-sky-300 bg-sky-50 px-2 text-sky-800 hover:bg-sky-100 dark:border-sky-700 dark:bg-sky-950/70 dark:text-sky-200 dark:hover:bg-sky-900/80"
                >
                  🔊 Đọc
                </button>
                <button
                  type="button"
                  onClick={() => speakEnglish(v.term, 0.8)}
                  title="Nghe đọc chậm cả cụm"
                  className="btn btn-sm border-2 border-b-[3px] border-teal-300 bg-teal-50 px-2 text-teal-800 hover:bg-teal-100 dark:border-teal-700 dark:bg-teal-950/70 dark:text-teal-200 dark:hover:bg-teal-900/80"
                >
                  🐢 Chậm
                </button>
                <button
                  type="button"
                  onClick={() => onOpenDict(v.term)}
                  title="Tra từ điển ngay trên app"
                  className="btn btn-sm btn-white text-emerald-700 dark:text-emerald-300"
                >
                  Tra từ
                </button>
                <button
                  type="button"
                  onClick={() => openDictTab(longmanUrl(activeKw))}
                  title={`Tra "${activeKw}" trên Longman`}
                  className="btn btn-sm btn-white"
                >
                  Longman{keywords.length > 1 ? ` (${activeKw})` : ""}
                </button>
                <button
                  type="button"
                  onClick={() => openDictTab(oxfordUrl(activeKw))}
                  title={`Tra "${activeKw}" trên Oxford`}
                  className="btn btn-sm btn-white"
                >
                  Oxford{keywords.length > 1 ? ` (${activeKw})` : ""}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    void lookupIpa(v.term).then((ipa) => setCustomVocabIpa(savedId, ipa));
                    saveCustomVocab({
                      id: savedId,
                      slug: src.series,
                      lessonIdx: src.no,
                      lessonLabel: src.label,
                      term: v.term,
                      ipa: "",
                      pos: "",
                      meaning: v.meaning,
                      synonyms: [],
                      antonyms: [],
                      collocations: v.colloc ?? "",
                      example: exampleText,
                    });
                  }}
                  disabled={isSaved}
                  className={`ml-auto btn btn-sm ${
                    isSaved
                      ? "border-emerald-500 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300"
                      : "btn-amber"
                  }`}
                >
                  {isSaved ? "✅ Đã lưu" : "+ Lưu để ôn"}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
