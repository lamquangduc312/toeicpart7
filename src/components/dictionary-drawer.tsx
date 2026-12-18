import { useEffect, useMemo, useRef, useState } from "react";
import {
  cleanTermForLookup,
  extractLookupKeywords,
  longmanUrl,
  lookupWordOnline,
  openDictTab,
  oxfordUrl,
  speakEnglish,
  type DictLookupResult,
} from "@/lib/dictionary";
import { saveCustomVocab } from "@/lib/progress";

interface DictionaryModalProps {
  term: string;
  onClose: () => void;
  onAddWord?: ((prefill: {
    term: string;
    ipa: string;
    pos: string;
    meaning: string;
    synonyms: string[];
    antonyms: string[];
    example: string;
  }) => void) | undefined;
}

/**
 * Khung Tra từ điển tích hợp ngay trên Webapp (Free Dictionary API + Datamuse).
 * Hỗ trợ nút Back của trình duyệt/điện thoại (history.pushState) và Esc để quay lại đúng chỗ đang học.
 */
export function DictionaryModal({ term, onClose, onAddWord }: DictionaryModalProps) {
  const keywords = useMemo(() => extractLookupKeywords(term), [term]);
  const [activeQuery, setActiveQuery] = useState(term);
  const [data, setData] = useState<DictLookupResult | null>(null);
  const [loading, setLoading] = useState(true);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    setActiveQuery(term);
  }, [term]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    void lookupWordOnline(activeQuery).then((res) => {
      if (!cancelled) {
        setData(res);
        setLoading(false);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [activeQuery]);

  const handleClose = () => {
    if (typeof window !== "undefined" && window.history.state?.dictModal) {
      window.history.back();
      return;
    }
    onCloseRef.current();
  };

  // Hỗ trợ nút Back trình duyệt + Esc (an toàn với React StrictMode)
  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    if (!window.history.state?.dictModal) {
      window.history.pushState({ dictModal: true }, "");
    }
    const onPop = () => {
      onCloseRef.current();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") handleClose();
    };
    window.addEventListener("popstate", onPop);
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("popstate", onPop);
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  const playAudio = () => {
    if (data?.audioUrl) {
      const a = new Audio(data.audioUrl);
      void a.play().catch(() => speakEnglish(activeQuery, 1.0));
    } else {
      speakEnglish(activeQuery, 1.0);
    }
  };

  const externalQuery =
    activeQuery === term && keywords.length > 1 ? keywords[keywords.length - 1] : activeQuery;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Tra từ ${term}`}
      onClick={handleClose}
    >
      <div
        className="flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border-2 border-orange-100 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-orange-100 bg-orange-50/50 px-4 py-3 dark:border-slate-700 dark:bg-slate-800/80 sm:px-5">
          <div className="min-w-0">
            <h3 className="truncate font-display text-xl font-extrabold text-slate-800 dark:text-white">
              {data?.term || cleanTermForLookup(activeQuery) || activeQuery}
            </h3>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              {data?.ipa ? <span className="ipa text-base text-sky-800 dark:text-sky-300">{data.ipa}</span> : null}
              {data?.pos ? (
                <span className="rounded bg-sky-50 px-2 py-0.5 font-semibold text-sky-700 dark:bg-sky-950/60 dark:text-sky-200">
                  {data.pos}
                </span>
              ) : null}
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={playAudio}
              className="btn btn-sm border-2 border-b-[3px] border-sky-300 bg-sky-50 text-sky-800 hover:bg-sky-100 dark:border-sky-700 dark:bg-sky-950/70 dark:text-sky-200 dark:hover:bg-sky-900/80"
              title="Nghe phát âm"
            >
              🔊 Đọc
            </button>
            <button
              type="button"
              onClick={() => speakEnglish(activeQuery, 0.8)}
              className="btn btn-sm border-2 border-b-[3px] border-teal-300 bg-teal-50 text-teal-800 hover:bg-teal-100 dark:border-teal-700 dark:bg-teal-950/70 dark:text-teal-200 dark:hover:bg-teal-900/80"
              title="Đọc chậm"
            >
              🐢
            </button>
            <button type="button" onClick={handleClose} className="btn btn-sm btn-white">
              ✕ Đóng
            </button>
          </div>
        </div>

        {keywords.length > 1 ? (
          <div className="flex flex-wrap items-center gap-1.5 border-b border-border bg-muted/40 px-4 py-2 text-xs dark:bg-slate-900/90 sm:px-5">
            <span className="font-semibold text-slate-600 dark:text-slate-300">Tra từ khóa:</span>
            <button
              type="button"
              onClick={() => setActiveQuery(term)}
              className={`rounded-lg border px-2 py-0.5 font-semibold transition ${
                activeQuery === term
                  ? "border-sky-600 bg-sky-600 text-white"
                  : "border-border bg-background text-slate-700 hover:bg-secondary dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              }`}
            >
              Cả cụm
            </button>
            {keywords.map((kw) => (
              <button
                key={kw}
                type="button"
                onClick={() => setActiveQuery(kw)}
                className={`rounded-lg border px-2 py-0.5 font-semibold transition ${
                  activeQuery === kw
                    ? "border-sky-600 bg-sky-600 text-white"
                    : "border-border bg-background text-slate-700 hover:bg-secondary dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                }`}
              >
                {kw}
              </button>
            ))}
          </div>
        ) : null}

        <div className="flex-1 space-y-4 overflow-y-auto p-4 text-sm sm:p-5">
          {loading ? (
            <p className="py-8 text-center text-muted-foreground">Đang tra từ điển...</p>
          ) : data ? (
            <>
              {data.viMeaning || data.viDetails.length > 0 ? (
                <div className="rounded-2xl border-2 border-emerald-200 bg-emerald-50/70 p-4 dark:border-emerald-700/60 dark:bg-emerald-950/35">
                  <p className="text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                    Nghĩa tiếng Việt
                  </p>
                  {data.viMeaning ? (
                    <p className="mt-1 text-lg font-bold text-emerald-950 dark:text-white">{data.viMeaning}</p>
                  ) : null}
                  {data.viDetails.length > 0 ? (
                    <div className="mt-1.5 space-y-1 text-sm text-emerald-900 dark:text-emerald-100">
                      {data.viDetails.map((g, idx) => (
                        <p key={idx}>
                          {g.pos ? <span className="mr-1 font-semibold text-emerald-700 dark:text-emerald-300">[{g.pos}]</span> : null}
                          {g.meanings.join(", ")}
                        </p>
                      ))}
                    </div>
                  ) : null}
                </div>
              ) : null}

              {data.definitions.length > 0 ? (
                <div className="space-y-2.5">
                  <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                    Nghĩa tiếng Anh
                  </p>
                  {data.definitions.map((d, i) => (
                    <div key={i} className="rounded-xl border border-orange-100 bg-orange-50/30 p-3.5 dark:border-slate-700 dark:bg-slate-800/80">
                      <p className="text-[15px] leading-relaxed text-slate-800 dark:text-white">
                        {d.pos ? (
                          <span className="mr-2 rounded bg-white px-2 py-0.5 text-xs font-semibold text-sky-700 dark:bg-slate-900 dark:text-sky-300">
                            {d.pos}
                          </span>
                        ) : null}
                        {d.text}
                      </p>
                      {d.example ? (
                        <p className="mt-1.5 text-sm italic text-slate-600 dark:text-slate-300">"{d.example}"</p>
                      ) : null}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-muted-foreground">
                  Chưa có mục từ trực tiếp cho cụm này — hãy bấm Longman hoặc Oxford bên dưới.
                </p>
              )}

              {data.synonyms.length > 0 ? (
                <div className="rounded-2xl border-2 border-sky-100 bg-sky-50/50 p-3.5 dark:border-sky-800/60 dark:bg-sky-950/35">
                  <p className="mb-2 text-xs font-bold text-sky-700 dark:text-sky-300">≈ Đồng nghĩa</p>
                  <div className="flex flex-wrap gap-1.5">
                    {data.synonyms.map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => speakEnglish(s, 1.0)}
                        className="rounded-full border border-sky-200 bg-white px-3 py-1 text-xs font-semibold text-sky-900 transition hover:border-sky-400 dark:border-sky-700 dark:bg-slate-800 dark:text-sky-200 dark:hover:border-sky-400"
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                </div>
              ) : null}

              {data.antonyms.length > 0 ? (
                <div className="rounded-2xl border-2 border-rose-100 bg-rose-50/50 p-3.5 dark:border-rose-800/60 dark:bg-rose-950/35">
                  <p className="mb-2 text-xs font-bold text-rose-700 dark:text-rose-300">≠ Trái nghĩa</p>
                  <div className="flex flex-wrap gap-1.5">
                    {data.antonyms.map((a) => (
                      <button
                        key={a}
                        type="button"
                        onClick={() => speakEnglish(a, 1.0)}
                        className="rounded-full border border-rose-200 bg-white px-3 py-1 text-xs font-semibold text-rose-900 transition hover:border-rose-400 dark:border-rose-700 dark:bg-slate-800 dark:text-rose-200 dark:hover:border-rose-400"
                      >
                        {a}
                      </button>
                    ))}
                  </div>
                </div>
              ) : null}
            </>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t-2 border-orange-100 bg-orange-50/40 px-4 py-3 dark:border-slate-700 dark:bg-slate-800/80 sm:px-5">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => openDictTab(longmanUrl(externalQuery))}
              title={`Tra "${externalQuery}" trên Longman`}
              className="btn btn-sm border-2 border-b-[3px] border-sky-300 bg-sky-50 text-sky-800 hover:bg-sky-100 dark:border-sky-700 dark:bg-sky-950/70 dark:text-sky-200 dark:hover:bg-sky-900/80"
            >
              Longman{keywords.length > 1 ? ` (${externalQuery})` : ""}
            </button>
            <button
              type="button"
              onClick={() => openDictTab(oxfordUrl(externalQuery))}
              title={`Tra "${externalQuery}" trên Oxford`}
              className="btn btn-sm border-2 border-b-[3px] border-blue-300 bg-blue-50 text-blue-800 hover:bg-blue-100 dark:border-blue-700 dark:bg-blue-950/70 dark:text-blue-200 dark:hover:bg-blue-900/80"
            >
              Oxford{keywords.length > 1 ? ` (${externalQuery})` : ""}
            </button>
          </div>
          {onAddWord ? (
            <button
              type="button"
              onClick={() =>
                onAddWord({
                  term: data?.term || cleanTermForLookup(term) || term,
                  ipa: data?.ipa ?? "",
                  pos: data?.pos ?? "",
                  meaning: data?.viMeaning ?? "",
                  synonyms: data?.synonyms ?? [],
                  antonyms: data?.antonyms ?? [],
                  example: data?.definitions.find((d) => d.example)?.example ?? "",
                })
              }
              className="btn btn-sm btn-emerald"
            >
              + Thêm từ
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
}

interface AddVocabModalProps {
  slug: string;
  lessonIdx: number;
  lessonLabel: string;
  initialTerm: string;
  initialExample?: string;
  initialPrefill?: {
    ipa?: string;
    pos?: string;
    meaning?: string;
    synonyms?: string[];
    antonyms?: string[];
  };
  onClose: () => void;
  onSaved?: () => void;
}

/** Form lưu nhanh từ mới từ bài đọc vào Từ vựng của bài & đồng bộ Firebase. */
export function AddVocabModal({
  slug,
  lessonIdx,
  lessonLabel,
  initialTerm,
  initialExample = "",
  initialPrefill,
  onClose,
  onSaved,
}: AddVocabModalProps) {
  const [term, setTerm] = useState(initialTerm);
  const [ipa, setIpa] = useState(initialPrefill?.ipa ?? "");
  const [pos, setPos] = useState(initialPrefill?.pos ?? "");
  const [meaning, setMeaning] = useState(initialPrefill?.meaning ?? "");
  const [synonymsText, setSynonymsText] = useState((initialPrefill?.synonyms ?? []).join(", "));
  const [antonymsText, setAntonymsText] = useState((initialPrefill?.antonyms ?? []).join(", "));
  const [collocations, setCollocations] = useState("");
  const [example, setExample] = useState(initialExample);
  const [fetching, setFetching] = useState(false);

  // Tự điền IPA, từ loại, đồng nghĩa, trái nghĩa nếu chưa có prefill
  useEffect(() => {
    if (initialPrefill) return;
    let cancelled = false;
    setFetching(true);
    void lookupWordOnline(initialTerm).then((res) => {
      if (cancelled) return;
      setFetching(false);
      if (res.ipa) setIpa((v) => v || res.ipa);
      if (res.pos) setPos((v) => v || res.pos);
      if (res.viMeaning) setMeaning((v) => v || res.viMeaning);
      if (res.synonyms.length) setSynonymsText((v) => v || res.synonyms.join(", "));
      if (res.antonyms.length) setAntonymsText((v) => v || res.antonyms.join(", "));
    });
    return () => {
      cancelled = true;
    };
  }, [initialTerm, initialPrefill]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!term.trim()) return;
    const splitList = (s: string) =>
      s
        .split(/[,;]+/)
        .map((x) => x.trim())
        .filter(Boolean);
    saveCustomVocab({
      slug,
      lessonIdx,
      lessonLabel,
      term: term.trim(),
      ipa: ipa.trim(),
      pos: pos.trim(),
      meaning: meaning.trim() || "(Chưa nhập nghĩa)",
      synonyms: splitList(synonymsText),
      antonyms: splitList(antonymsText),
      collocations: collocations.trim(),
      example: example.trim(),
    });
    onSaved?.();
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Thêm từ mới"
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-3xl border-2 border-orange-100 bg-white shadow-2xl"
      >
        <div className="flex items-center justify-between gap-2 border-b-2 border-orange-100 bg-orange-50/50 px-5 py-3">
          <div>
            <h3 className="font-display text-lg font-extrabold text-slate-800">Thêm từ mới</h3>
            <p className="text-xs text-muted-foreground">
              {lessonLabel} {fetching ? "· Đang lấy IPA & đồng/trái nghĩa..." : ""}
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => openDictTab(longmanUrl(term))}
              className="btn btn-sm btn-white"
            >
              Longman
            </button>
            <button
              type="button"
              onClick={() => openDictTab(oxfordUrl(term))}
              className="btn btn-sm btn-white"
            >
              Oxford
            </button>
            <button type="button" onClick={onClose} className="btn btn-sm btn-white">
              ✕
            </button>
          </div>
        </div>

        <div className="flex-1 space-y-3 overflow-y-auto p-5 text-sm">
          <div className="grid gap-3 sm:grid-cols-3">
            <label className="sm:col-span-2">
              <span className="mb-1 block text-xs font-semibold text-muted-foreground">Từ / Cụm từ *</span>
              <input
                value={term}
                onChange={(e) => setTerm(e.target.value)}
                required
                className="w-full rounded-xl border border-input bg-background px-3 py-2 text-sm font-semibold"
              />
            </label>
            <label>
              <span className="mb-1 block text-xs font-semibold text-muted-foreground">Từ loại</span>
              <input
                value={pos}
                onChange={(e) => setPos(e.target.value)}
                placeholder="v, n, adj..."
                className="w-full rounded-xl border border-input bg-background px-3 py-2 text-sm"
              />
            </label>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <label>
              <span className="mb-1 block text-xs font-semibold text-muted-foreground">Phiên âm IPA</span>
              <input
                value={ipa}
                onChange={(e) => setIpa(e.target.value)}
                placeholder="/.../"
                className="ipa w-full rounded-xl border border-input bg-background px-3 py-2 text-sm"
              />
            </label>
            <label className="sm:col-span-2">
              <span className="mb-1 block text-xs font-semibold text-muted-foreground">Nghĩa tiếng Việt *</span>
              <input
                value={meaning}
                onChange={(e) => setMeaning(e.target.value)}
                placeholder="Nhập nghĩa ngắn gọn..."
                autoFocus
                className="w-full rounded-xl border border-input bg-background px-3 py-2 text-sm"
              />
            </label>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <label>
              <span className="mb-1 block text-xs font-semibold text-indigo-700">≈ Đồng nghĩa</span>
              <input
                value={synonymsText}
                onChange={(e) => setSynonymsText(e.target.value)}
                placeholder="Cách nhau bằng dấu phẩy"
                className="w-full rounded-xl border border-input bg-background px-3 py-2 text-xs"
              />
            </label>
            <label>
              <span className="mb-1 block text-xs font-semibold text-rose-700">≠ Trái nghĩa</span>
              <input
                value={antonymsText}
                onChange={(e) => setAntonymsText(e.target.value)}
                placeholder="Cách nhau bằng dấu phẩy"
                className="w-full rounded-xl border border-input bg-background px-3 py-2 text-xs"
              />
            </label>
          </div>

          <label className="block">
            <span className="mb-1 block text-xs font-semibold text-muted-foreground">Collocations</span>
            <input
              value={collocations}
              onChange={(e) => setCollocations(e.target.value)}
              placeholder="Cụm từ hay đi kèm..."
              className="w-full rounded-xl border border-input bg-background px-3 py-2 text-xs"
            />
          </label>

          <label className="block">
            <span className="mb-1 block text-xs font-semibold text-muted-foreground">Ví dụ ngữ cảnh</span>
            <textarea
              value={example}
              onChange={(e) => setExample(e.target.value)}
              rows={2}
              className="w-full rounded-xl border border-input bg-background px-3 py-2 text-xs"
            />
          </label>
        </div>

        <div className="flex items-center justify-end gap-2 border-t-2 border-orange-100 bg-orange-50/40 px-5 py-3">
          <button type="button" onClick={onClose} className="btn btn-sm btn-white">
            Hủy
          </button>
          <button type="submit" className="btn btn-sm btn-emerald">
            Lưu từ
          </button>
        </div>
      </form>
    </div>
  );
}
