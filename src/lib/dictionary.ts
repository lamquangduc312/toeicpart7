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
