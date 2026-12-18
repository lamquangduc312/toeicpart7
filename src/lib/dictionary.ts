/** Tạo đường dẫn tra cứu Longman Dictionary (xử lý cả từ đơn và cụm nhiều từ). */
export function longmanUrl(term: string): string {
  const clean = cleanTermForLookup(term);
  if (!clean) return "https://www.ldoceonline.com/dictionary";
  if (!clean.includes(" ")) {
    return `https://www.ldoceonline.com/dictionary/${encodeURIComponent(clean.toLowerCase())}`;
  }
  return `https://www.ldoceonline.com/search/english/direct/?q=${encodeURIComponent(clean)}`;
}

/** Tạo đường dẫn tra cứu Oxford Learner's Dictionaries (xử lý cả từ đơn và cụm nhiều từ). */
export function oxfordUrl(term: string): string {
  const clean = cleanTermForLookup(term);
  if (!clean) return "https://www.oxfordlearnersdictionaries.com/";
  if (!clean.includes(" ")) {
    return `https://www.oxfordlearnersdictionaries.com/definition/english/${encodeURIComponent(clean.toLowerCase())}`;
  }
  return `https://www.oxfordlearnersdictionaries.com/search/english/?q=${encodeURIComponent(clean)}`;
}

/**
 * Mở Longman hoặc Oxford:
 * - Trên máy tính: tái sử dụng 1 tab đặt tên "toeic-dict" để tránh mở tràn nhiều tab.
 * - Trên điện thoại (iOS/Android): mở trực tiếp với "_blank" (đồng bộ trong click handler)
 *   vì trình duyệt mobile không cho phép JS focus() lại tab nền "toeic-dict" ở lần bấm thứ 2.
 */
export function openDictTab(url: string): void {
  if (typeof window === "undefined") return;
  const isMobile =
    window.matchMedia?.("(pointer: coarse)").matches ||
    /iPhone|iPad|iPod|Android/i.test(window.navigator.userAgent);
  if (isMobile) {
    window.open(url, "_blank", "noopener,noreferrer");
    return;
  }
  const win = window.open(url, "toeic-dict");
  try {
    win?.focus();
  } catch {
    // ignore cross-origin focus restrictions
  }
}

const DICT_STOP_WORDS = new Set([
  // ký hiệu mẫu câu trong collocation ("be estimated to V", "remind sb of sth"), không phải từ cần tra
  "v", "n", "ving", "v-ing", "sb", "sth", "adj", "adv", "o", "s",
  "a", "an", "the", "in", "on", "at", "to", "for", "of", "with", "by", "from",
  "and", "or", "as", "into", "onto", "upon", "about", "over", "under",
  "between", "among", "through", "during", "before", "after", "is", "are",
  "be", "was", "were", "been", "being", "it", "its", "this", "that", "these",
  "those", "your", "our", "their", "my", "his", "her",
]);

const wordIpaCache = new Map<string, Promise<string>>();

/** Phiên âm 1 từ từ Free Dictionary API (bỏ dấu "/"); rỗng nếu không tra được. Có cache trong phiên. */
function lookupWordIpa(word: string): Promise<string> {
  const key = word.toLowerCase();
  const hit = wordIpaCache.get(key);
  if (hit) return hit;
  const p = (async () => {
    try {
      const res = await fetch(`https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(key)}`);
      if (!res.ok) return "";
      const data = (await res.json()) as Array<{ phonetic?: string; phonetics?: Array<{ text?: string }> }>;
      const e = data[0];
      const raw = e?.phonetic || e?.phonetics?.find((x) => x.text)?.text || "";
      return raw.replace(/^[/[]+|[/\]]+$/g, "").trim();
    } catch {
      return "";
    }
  })();
  wordIpaCache.set(key, p);
  return p;
}

/**
 * Phiên âm cho từ hoặc cụm từ (tối đa 6 từ): tra từng từ rồi ghép, ví dụ "/miːt haɪ ˈstændədz/".
 * Trả rỗng nếu có từ không tra được (không đoán phiên âm).
 */
export async function lookupIpa(rawTerm: string): Promise<string> {
  const words = cleanTermForLookup(rawTerm).split(/\s+/).filter(Boolean);
  if (words.length === 0 || words.length > 6) return "";
  const parts = await Promise.all(words.map(lookupWordIpa));
  return parts.every(Boolean) ? `/${parts.join(" ")}/` : "";
}

/** Tách các từ khóa chính trong cụm collocation (lọc bỏ từ nối/giới từ) để tra từ điển chính xác. */
export function extractLookupKeywords(raw: string): string[] {
  const clean = cleanTermForLookup(raw);
  if (!clean) return [];
  const words = clean.split(/\s+/).filter(Boolean);
  if (words.length <= 1) return words;
  const seen = new Set<string>();
  const filtered: string[] = [];
  for (const w of words) {
    const low = w.toLowerCase();
    if (DICT_STOP_WORDS.has(low) || seen.has(low)) continue;
    seen.add(low);
    filtered.push(w);
  }
  return filtered.length > 0 ? filtered : words;
}

/** Làm sạch chuỗi thuật ngữ (bỏ phần ghi chú trong ngoặc, dấu gạch chéo...) để tra từ điển chính xác. */
export function cleanTermForLookup(raw: string): string {
  const firstVariant = raw.split("/")[0] ?? raw;
  return firstVariant
    .replace(/\([^)]*\)/g, " ")
    .replace(/[^\w\s'-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Phát âm tiếng Anh bằng Web Speech API của trình duyệt (miễn phí, chọn giọng bản xứ). */
export function speakEnglish(text: string, rate: 0.8 | 1.0 = 1.0): void {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  const clean = cleanTermForLookup(text) || text.trim();
  if (!clean) return;

  window.speechSynthesis.cancel();
  const utter = new SpeechSynthesisUtterance(clean);
  utter.lang = "en-US";
  utter.rate = rate;

  const voices = window.speechSynthesis.getVoices();
  const preferred =
    voices.find((v) => /en[-_]US/i.test(v.lang) && /natural|google|samantha|aria|jenny|guy/i.test(v.name)) ??
    voices.find((v) => /en[-_](US|GB)/i.test(v.lang));
  if (preferred) utter.voice = preferred;

  window.speechSynthesis.speak(utter);
}

export interface DictLookupResult {
  term: string;
  ipa: string;
  pos: string;
  audioUrl: string;
  viMeaning: string;
  viDetails: { pos: string; meanings: string[] }[];
  definitions: { pos: string; text: string; example?: string }[];
  synonyms: string[];
  antonyms: string[];
}

/**
 * Tra từ điển tích hợp miễn phí ngay trên Webapp (Free Dictionary API + Datamuse + Google Translate EN→VI),
 * không cần API key và không bị chặn iframe.
 */
export async function lookupWordOnline(rawTerm: string): Promise<DictLookupResult> {
  const clean = cleanTermForLookup(rawTerm);
  const query = clean.toLowerCase();
  const empty: DictLookupResult = {
    term: clean || rawTerm.trim(),
    ipa: "",
    pos: "",
    audioUrl: "",
    viMeaning: "",
    viDetails: [],
    definitions: [],
    synonyms: [],
    antonyms: [],
  };
  if (!query) return empty;

  const synSet = new Set<string>();
  const antSet = new Set<string>();
  let ipa = "";
  let pos = "";
  let audioUrl = "";
  let viMeaning = "";
  const viDetails: DictLookupResult["viDetails"] = [];
  const definitions: DictLookupResult["definitions"] = [];

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6000);
    const [dictRes, viRes] = await Promise.all([
      fetch(`https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(query)}`, {
        signal: controller.signal,
      }).catch(() => null),
      fetch(
        `https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=vi&dt=t&dt=bd&q=${encodeURIComponent(query)}`,
        { signal: controller.signal }
      ).catch(() => null),
    ]);
    clearTimeout(timer);
    if (viRes?.ok) {
      try {
        const viData = (await viRes.json()) as unknown[];
        if (Array.isArray(viData[0])) {
          viMeaning = (viData[0] as Array<[string?]>).map((x) => x?.[0] ?? "").join("").trim();
        }
        if (Array.isArray(viData[1])) {
          for (const group of viData[1] as Array<[string?, string[]?]>) {
            const gPos = typeof group?.[0] === "string" ? group[0] : "";
            const gList = Array.isArray(group?.[1]) ? group[1].filter(Boolean).slice(0, 5) : [];
            if (gList.length) viDetails.push({ pos: gPos, meanings: gList });
          }
        }
        if (!viMeaning && viDetails[0]?.meanings[0]) {
          viMeaning = viDetails[0].meanings[0];
        }
      } catch {
        // ignore parse error
      }
    }
    if (dictRes?.ok) {
      const data = (await dictRes.json()) as Array<{
        phonetic?: string;
        phonetics?: Array<{ text?: string; audio?: string }>;
        meanings?: Array<{
          partOfSpeech?: string;
          synonyms?: string[];
          antonyms?: string[];
          definitions?: Array<{
            definition?: string;
            example?: string;
            synonyms?: string[];
            antonyms?: string[];
          }>;
        }>;
      }>;
      const entry = data[0];
      if (entry) {
        ipa =
          entry.phonetic ||
          entry.phonetics?.find((p) => p.text)?.text ||
          "";
        audioUrl = entry.phonetics?.find((p) => p.audio)?.audio || "";
        for (const m of entry.meanings ?? []) {
          if (!pos && m.partOfSpeech) pos = m.partOfSpeech;
          m.synonyms?.forEach((s) => synSet.add(s));
          m.antonyms?.forEach((a) => antSet.add(a));
          for (const d of (m.definitions ?? []).slice(0, 2)) {
            if (d.definition) {
              definitions.push({
                pos: m.partOfSpeech ?? "",
                text: d.definition,
                ...(d.example ? { example: d.example } : {}),
              });
            }
            d.synonyms?.forEach((s) => synSet.add(s));
            d.antonyms?.forEach((a) => antSet.add(a));
          }
        }
      }
    }
  } catch {
    // fallback silently to Datamuse / Web Speech
  }

  // Bổ sung đồng nghĩa / trái nghĩa từ Datamuse nếu còn ít
  if (synSet.size < 3 || antSet.size < 2) {
    try {
      const [synRes, antRes] = await Promise.all([
        synSet.size < 3
          ? fetch(`https://api.datamuse.com/words?rel_syn=${encodeURIComponent(query)}&max=6`)
          : Promise.resolve(null),
        antSet.size < 2
          ? fetch(`https://api.datamuse.com/words?rel_ant=${encodeURIComponent(query)}&max=6`)
          : Promise.resolve(null),
      ]);
      if (synRes?.ok) {
        const list = (await synRes.json()) as Array<{ word: string }>;
        list.forEach((x) => synSet.add(x.word));
      }
      if (antRes?.ok) {
        const list = (await antRes.json()) as Array<{ word: string }>;
        list.forEach((x) => antSet.add(x.word));
      }
    } catch {
      // ignore network error
    }
  }

  synSet.delete(query);
  antSet.delete(query);

  return {
    term: clean || rawTerm.trim(),
    ipa,
    pos,
    audioUrl,
    viMeaning,
    viDetails,
    definitions: definitions.slice(0, 5),
    synonyms: [...synSet].slice(0, 6),
    antonyms: [...antSet].slice(0, 6),
  };
}
