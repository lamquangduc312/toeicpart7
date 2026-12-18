import { doc, getDoc, setDoc } from "firebase/firestore";
import { useEffect, useState } from "react";
import { auth, db, TOEIC_PROGRESS_COLLECTION } from "./firebase";

export interface QuestionRecord {
  slug: string;
  lessonIdx: number;
  questionNo: string;
  lastAnswer: string;
  correct: boolean;
  wrongCount: number;
  everWrong: boolean;
  updatedAt: number;
  part?: 5 | 6 | 7;
  category?: string;
  timeSec?: number | undefined;
}

export interface RoundSummary {
  best: number;
  worst: number;
  last: number;
  count: number;
  rcScore?: number;
  durationSec?: number;
}

export interface VocabRecord {
  id: string;
  /** 1 = Quên, 2 = Khó, 3 = Nhớ, 4 = Dễ */
  lastRating: 1 | 2 | 3 | 4;
  ease: number;
  intervalDays: number;
  reps: number;
  lapses: number;
  nextReviewAt: number;
  updatedAt: number;
  /** Lần đầu học từ này (dùng để giới hạn số từ mới mỗi ngày). */
  firstSeenAt?: number;
}

export interface CustomVocabEntry {
  id: string;
  slug: string;
  lessonIdx: number;
  lessonLabel: string;
  term: string;
  ipa: string;
  pos: string;
  meaning: string;
  synonyms: string[];
  antonyms: string[];
  collocations: string;
  example: string;
  createdAt: number;
  updatedAt: number;
}

export interface ProgressStore {
  version: 1;
  questions: Record<string, QuestionRecord>;
  rounds: Record<string, RoundSummary>;
  vocab: Record<string, VocabRecord>;
  customVocab: Record<string, CustomVocabEntry>;
  daily: { date: string; count: number };
}

export type TopicLevel = "good" | "ok" | "weak" | "few" | "none";
export type SyncStatus = "local" | "syncing" | "synced" | "error";

const STORAGE_KEY = "toeicpart7:progress:v1";
const CHANGE_EVENT = "toeicpart7:progress-changed";
const SYNC_EVENT = "toeicpart7:sync-changed";
const FIREBASE_TIMEOUT_MS = 8000;
export const MIN_SAMPLE = 5;
export const DAILY_GOAL = 10;
/** Số từ mới tối đa đưa vào hàng đợi "Hôm nay" mỗi ngày. */
export const DAILY_NEW_VOCAB = 10;

let memoryFallback: string | null = null;
let currentSyncStatus: SyncStatus = "local";
let pushTimer: ReturnType<typeof setTimeout> | null = null;

function setSyncStatus(status: SyncStatus): void {
  currentSyncStatus = status;
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(SYNC_EVENT));
  }
}

function withTimeout<T>(promise: Promise<T>): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((_, reject) =>
      setTimeout(() => reject(new Error("Hết thời gian kết nối Firebase")), FIREBASE_TIMEOUT_MS)
    ),
  ]);
}

function todayKey(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function emptyStore(): ProgressStore {
  return {
    version: 1,
    questions: {},
    rounds: {},
    vocab: {},
    customVocab: {},
    daily: { date: todayKey(), count: 0 },
  };
}

function readRawStorage(): string | null {
  if (typeof window === "undefined") return null;
  try {
    const val = window.localStorage.getItem(STORAGE_KEY);
    return val ?? memoryFallback;
  } catch {
    return memoryFallback;
  }
}

function writeRawStorage(value: string): void {
  memoryFallback = value;
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, value);
  } catch {
    // ignore storage quota or Node localStorage warning
  }
}

export function questionKey(slug: string, lessonIdx: number, questionNo: string): string {
  return `${slug}:${lessonIdx}:${questionNo}`;
}

export function loadProgress(): ProgressStore {
  if (typeof window === "undefined") return emptyStore();
  try {
    const raw = readRawStorage();
    if (!raw) return emptyStore();
    const parsed = JSON.parse(raw) as Partial<ProgressStore>;
    const today = todayKey();
    const daily =
      parsed.daily && parsed.daily.date === today ? parsed.daily : { date: today, count: 0 };
    return {
      version: 1,
      questions: parsed.questions ?? {},
      rounds: parsed.rounds ?? {},
      vocab: parsed.vocab ?? {},
      customVocab: parsed.customVocab ?? {},
      daily,
    };
  } catch {
    return emptyStore();
  }
}

async function pushToCloud(uid: string, email: string, store: ProgressStore): Promise<void> {
  if (!db) return;
  setSyncStatus("syncing");
  try {
    await withTimeout(
      setDoc(doc(db, TOEIC_PROGRESS_COLLECTION, uid), {
        version: 1,
        ownerUid: uid,
        email: email.slice(0, 120),
        questions: store.questions,
        rounds: store.rounds,
        vocab: store.vocab,
        customVocab: store.customVocab,
        daily: store.daily,
        updatedAt: Date.now(),
      })
    );
    setSyncStatus("synced");
  } catch {
    setSyncStatus("error");
  }
}

function scheduleCloudPush(store: ProgressStore): void {
  const user = auth?.currentUser;
  if (!db || !user) return;
  if (pushTimer) clearTimeout(pushTimer);
  pushTimer = setTimeout(() => {
    void pushToCloud(user.uid, user.email ?? "", store);
  }, 400);
}

function saveProgress(store: ProgressStore, syncCloud = true): void {
  if (typeof window === "undefined") return;
  try {
    writeRawStorage(JSON.stringify(store));
    window.dispatchEvent(new Event(CHANGE_EVENT));
    if (syncCloud) scheduleCloudPush(store);
  } catch {
    // ignore storage quota errors
  }
}

/** Gộp dữ liệu local và cloud (giữ bản mới hơn cho từng câu, giữ everWrong và max wrongCount). */
export function mergeProgressStores(
  local: ProgressStore,
  cloud: Partial<ProgressStore>
): ProgressStore {
  const questions: Record<string, QuestionRecord> = { ...local.questions };
  for (const [k, cRec] of Object.entries(cloud.questions ?? {})) {
    const lRec = questions[k];
    if (!lRec) {
      questions[k] = cRec;
    } else {
      const newer = cRec.updatedAt >= lRec.updatedAt ? cRec : lRec;
      questions[k] = {
        ...newer,
        wrongCount: Math.max(lRec.wrongCount, cRec.wrongCount),
        everWrong: lRec.everWrong || cRec.everWrong,
      };
    }
  }

  const rounds: Record<string, RoundSummary> = { ...local.rounds };
  for (const [k, cRound] of Object.entries(cloud.rounds ?? {})) {
    const lRound = rounds[k];
    if (!lRound) {
      rounds[k] = cRound;
    } else {
      rounds[k] = {
        best: Math.max(lRound.best, cRound.best),
        worst: Math.min(lRound.worst, cRound.worst),
        last: cRound.count >= lRound.count ? cRound.last : lRound.last,
        count: Math.max(lRound.count, cRound.count),
      };
    }
  }

  const vocab: Record<string, VocabRecord> = { ...local.vocab };
  for (const [k, cRec] of Object.entries(cloud.vocab ?? {})) {
    const lRec = vocab[k];
    if (!lRec || cRec.updatedAt >= lRec.updatedAt) {
      vocab[k] = cRec;
    }
  }

  const customVocab: Record<string, CustomVocabEntry> = { ...local.customVocab };
  for (const [k, cRec] of Object.entries(cloud.customVocab ?? {})) {
    const lRec = customVocab[k];
    if (!lRec || cRec.updatedAt >= lRec.updatedAt) {
      customVocab[k] = cRec;
    }
  }

  const today = todayKey();
  const lCount = local.daily.date === today ? local.daily.count : 0;
  const cCount = cloud.daily?.date === today ? cloud.daily.count : 0;

  return {
    version: 1,
    questions,
    rounds,
    vocab,
    customVocab,
    daily: { date: today, count: Math.max(lCount, cCount) },
  };
}

/** Đồng bộ tiến độ khi người dùng đăng nhập Gmail. */
export async function syncProgressWithCloud(uid: string, email: string): Promise<void> {
  if (!db) {
    setSyncStatus("local");
    return;
  }
  setSyncStatus("syncing");
  const local = loadProgress();
  try {
    const snap = await withTimeout(getDoc(doc(db, TOEIC_PROGRESS_COLLECTION, uid)));
    if (snap.exists()) {
      const cloud = snap.data() as Partial<ProgressStore>;
      const merged = mergeProgressStores(local, cloud);
      saveProgress(merged, false);
      // Nếu máy cục bộ có thêm dữ liệu chưa lên cloud → đẩy ngược lên cloud
      if (
        Object.keys(merged.questions).length > Object.keys(cloud.questions ?? {}).length ||
        Object.keys(merged.rounds).length > Object.keys(cloud.rounds ?? {}).length ||
        Object.keys(merged.vocab).length > Object.keys(cloud.vocab ?? {}).length ||
        Object.keys(merged.customVocab).length > Object.keys(cloud.customVocab ?? {}).length
      ) {
        await pushToCloud(uid, email, merged);
      } else {
        setSyncStatus("synced");
      }
    } else if (Object.keys(local.questions).length > 0 || Object.keys(local.rounds).length > 0) {
      await pushToCloud(uid, email, local);
    } else {
      setSyncStatus("synced");
    }
  } catch {
    setSyncStatus("error");
  }
}

export function recordAnswer(
  slug: string,
  lessonIdx: number,
  questionNo: string,
  userAnswer: string,
  correct: boolean
): ProgressStore {
  const store = loadProgress();
  const key = questionKey(slug, lessonIdx, questionNo);
  const prev = store.questions[key];
  store.questions[key] = {
    slug,
    lessonIdx,
    questionNo,
    lastAnswer: userAnswer,
    correct,
    wrongCount: (prev?.wrongCount ?? 0) + (correct ? 0 : 1),
    everWrong: (prev?.everWrong ?? false) || !correct,
    updatedAt: Date.now(),
  };
  const today = todayKey();
  if (store.daily.date !== today) {
    store.daily = { date: today, count: 1 };
  } else {
    store.daily = { date: today, count: store.daily.count + 1 };
  }
  saveProgress(store);
  return store;
}

export function recordLessonRound(
  slug: string,
  lessonIdx: number,
  correctCount: number,
  totalCount: number
): ProgressStore {
  if (totalCount <= 0) return loadProgress();
  const store = loadProgress();
  const key = `${slug}:${lessonIdx}`;
  const score10 = Math.round((correctCount / totalCount) * 100) / 10;
  const prev = store.rounds[key];
  store.rounds[key] = prev
    ? {
        best: Math.max(prev.best, score10),
        worst: Math.min(prev.worst, score10),
        last: score10,
        count: prev.count + 1,
      }
    : { best: score10, worst: score10, last: score10, count: 1 };
  saveProgress(store);
  return store;
}

export function clearProgress(): void {
  saveProgress(emptyStore());
}

/** Tạo mã ổn định cho từ vựng tự thêm từ bài đọc. */
export function customVocabId(slug: string, lessonIdx: number, term: string): string {
  const norm = term
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return `custom:${slug}:L${lessonIdx}:${norm || "term"}`;
}

/**
 * Mã từ vựng lưu từ đề ET24/ET26: gắn bộ đề + mã đề để câu 131 của Test 01 và Test 08
 * không bị coi là cùng một từ đã lưu. Ví dụ `custom:et26:test-02:L131:before-long`.
 */
export function etVocabId(series: TestSeries, testId: string, questionNo: number, term: string): string {
  return customVocabId(`${series}:${testId}`, questionNo, term);
}

/** Bổ sung phiên âm cho từ đã lưu (chỉ khi còn trống, không ghi đè phiên âm người dùng tự nhập). */
export function setCustomVocabIpa(id: string, ipa: string): void {
  if (!ipa) return;
  const store = loadProgress();
  const e = store.customVocab[id];
  if (!e || e.ipa) return;
  store.customVocab[id] = { ...e, ipa, updatedAt: Date.now() };
  saveProgress(store);
}

/** Lưu hoặc cập nhật một từ vựng tự thêm (đồng bộ Firebase). */
export function saveCustomVocab(
  input: Omit<CustomVocabEntry, "id" | "createdAt" | "updatedAt"> & { id?: string }
): CustomVocabEntry {
  const store = loadProgress();
  const now = Date.now();
  const id = input.id || customVocabId(input.slug, input.lessonIdx, input.term);
  const prev = store.customVocab[id];
  const entry: CustomVocabEntry = {
    ...input,
    id,
    createdAt: prev?.createdAt ?? now,
    updatedAt: now,
  };
  store.customVocab[id] = entry;
  saveProgress(store);
  return entry;
}

/** Sửa vài trường của từ đã lưu (vd. điền chỗ trống trong câu ví dụ lưu từ bản cũ). */
export function patchCustomVocab(id: string, patch: Partial<Pick<CustomVocabEntry, "example" | "ipa" | "lessonLabel">>): void {
  const store = loadProgress();
  const e = store.customVocab[id];
  if (!e) return;
  store.customVocab[id] = { ...e, ...patch, updatedAt: Date.now() };
  saveProgress(store);
}

export function deleteCustomVocab(id: string): void {
  const store = loadProgress();
  if (!store.customVocab[id]) return;
  delete store.customVocab[id];
  saveProgress(store);
}

const DAY_MS = 24 * 60 * 60 * 1000;

/** Thuật toán Spaced Repetition SM-2 cho từ vựng (1=Quên, 2=Khó, 3=Nhớ, 4=Dễ). */
/**
 * Lịch ôn SM-2 rút gọn cho 1 lần chấm (dùng chung cho lưu kết quả và nhãn "lần ôn tới" trên nút 1–4).
 * 1 Quên  → học lại sau 5 phút, đếm lại từ đầu, giảm độ dễ.
 * 2 Khó   → 1 ngày (lần đầu) hoặc khoảng cách cũ × 1,2; giảm độ dễ.
 * 3 Nhớ   → 1 ngày → 4 ngày → khoảng cách × độ dễ (~2,5).
 * 4 Dễ    → 3 ngày → 7 ngày → khoảng cách × độ dễ × 1,3; tăng độ dễ.
 */
export function scheduleVocab(prev: VocabRecord | undefined, rating: 1 | 2 | 3 | 4) {
  let ease = prev?.ease ?? 2.5;
  let reps = prev?.reps ?? 0;
  let intervalDays = prev?.intervalDays ?? 0;
  let lapses = prev?.lapses ?? 0;

  if (rating === 1) {
    reps = 0;
    intervalDays = 0;
    lapses += 1;
    ease = Math.max(1.3, ease - 0.2);
  } else {
    if (rating === 2) {
      intervalDays = reps === 0 ? 1 : Math.max(1, Math.round(intervalDays * 1.2));
      ease = Math.max(1.3, ease - 0.15);
    } else if (rating === 3) {
      if (reps === 0) intervalDays = 1;
      else if (reps === 1) intervalDays = 4;
      else intervalDays = Math.round(intervalDays * ease);
    } else {
      if (reps === 0) intervalDays = 3;
      else if (reps === 1) intervalDays = 7;
      else intervalDays = Math.round(intervalDays * ease * 1.3);
      ease = Math.min(3.0, ease + 0.1);
    }
    reps += 1;
  }
  return { ease, reps, intervalDays, lapses };
}

/** Nhãn "lần ôn tới" cho nút chấm 1–4 của đúng từ đang học: "5 phút", "1 ngày", "4 ngày", "2 tháng"... */
export function previewVocabInterval(prev: VocabRecord | undefined, rating: 1 | 2 | 3 | 4): string {
  if (rating === 1) return "5 phút";
  const d = scheduleVocab(prev, rating).intervalDays;
  if (d >= 60) return `${Math.round(d / 30)} tháng`;
  return `${d} ngày`;
}

export function recordVocabReview(
  vocabId: string,
  rating: 1 | 2 | 3 | 4,
  now = Date.now()
): ProgressStore {
  const store = loadProgress();
  const prev = store.vocab[vocabId];
  const { ease, reps, intervalDays, lapses } = scheduleVocab(prev, rating);
  const nextReviewAt = rating === 1 ? now + 5 * 60 * 1000 : now + intervalDays * DAY_MS;

  store.vocab[vocabId] = {
    id: vocabId,
    lastRating: rating,
    ease: Math.round(ease * 100) / 100,
    intervalDays,
    reps,
    lapses,
    nextReviewAt,
    updatedAt: now,
    firstSeenAt: prev?.firstSeenAt ?? (prev ? prev.updatedAt : now),
  };

  saveProgress(store);
  return store;
}

/** Từ đã học và đã đến hạn ôn. Từ chưa học lần nào KHÔNG tính là đến hạn (đó là "từ mới"). */
export function isVocabDue(rec: VocabRecord | undefined, now = Date.now()): boolean {
  if (!rec) return false;
  return rec.nextReviewAt <= now;
}

/**
 * Trạng thái hiển thị của 1 từ:
 * - new: chưa học lần nào
 * - weak: đến hạn và hay quên (quên ≥ 2 lần hoặc lần gần nhất chấm Quên/Khó)
 * - due: đến hạn ôn
 * - learning: đã học, chưa đến hạn, chưa vững
 * - mastered: ôn ≥ 2 lần, lần gần nhất Nhớ/Dễ và chưa đến hạn
 */
export type VocabStatus = "new" | "weak" | "due" | "learning" | "mastered";

export function vocabStatus(rec: VocabRecord | undefined, now = Date.now()): VocabStatus {
  if (!rec) return "new";
  const struggling = rec.lapses >= 2 || rec.lastRating <= 2;
  if (rec.nextReviewAt <= now) return struggling ? "weak" : "due";
  if (rec.reps >= 2 && !struggling) return "mastered";
  return "learning";
}

function startOfToday(now: number): number {
  const d = new Date(now);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

/** Số từ mới đã bắt đầu học trong hôm nay (tính chung mọi nơi học). */
export function newVocabLearnedToday(vocab: Record<string, VocabRecord>, now = Date.now()): number {
  const start = startOfToday(now);
  let n = 0;
  for (const r of Object.values(vocab)) if ((r.firstSeenAt ?? 0) >= start) n++;
  return n;
}

/**
 * Hàng đợi ôn "Hôm nay" theo thứ tự ưu tiên:
 * 1) Từ hay quên đến hạn, 2) từ đến hạn (quá hạn lâu nhất trước), 3) tối đa `newLimit` từ mới
 * (giữ thứ tự đầu vào – nơi gọi tự xếp từ của bài đã làm lên trước).
 */
export function buildVocabQueue<T extends { id: string }>(
  cards: T[],
  vocab: Record<string, VocabRecord>,
  newLimit: number,
  now = Date.now()
): T[] {
  const reviews: T[] = [];
  const fresh: T[] = [];
  for (const c of cards) {
    const st = vocabStatus(vocab[c.id], now);
    if (st === "weak" || st === "due") reviews.push(c);
    else if (st === "new") fresh.push(c);
  }
  reviews.sort((a, b) => {
    const wa = vocabStatus(vocab[a.id], now) === "weak" ? 0 : 1;
    const wb = vocabStatus(vocab[b.id], now) === "weak" ? 0 : 1;
    if (wa !== wb) return wa - wb;
    return (vocab[a.id]?.nextReviewAt ?? 0) - (vocab[b.id]?.nextReviewAt ?? 0);
  });
  return [...reviews, ...fresh.slice(0, Math.max(0, newLimit))];
}

export function levelOf(accuracy: number | null, answered: number): TopicLevel {
  if (accuracy === null || answered === 0) return "none";
  if (answered < MIN_SAMPLE) return "few";
  if (accuracy >= 0.85) return "good";
  if (accuracy >= 0.6) return "ok";
  return "weak";
}

export interface TopicProgress {
  answered: number;
  correct: number;
  accuracy: number | null;
  level: TopicLevel;
  wrongItems: QuestionRecord[];
  everWrongItems: QuestionRecord[];
}

export function getTopicProgress(store: ProgressStore, slug: string): TopicProgress {
  const items = Object.values(store.questions).filter((q) => q.slug === slug);
  const answered = items.length;
  const correct = items.filter((q) => q.correct).length;
  const accuracy = answered > 0 ? correct / answered : null;
  const wrongItems = items
    .filter((q) => !q.correct)
    .sort((a, b) => a.lessonIdx - b.lessonIdx || Number(a.questionNo) - Number(b.questionNo));
  const everWrongItems = items
    .filter((q) => q.everWrong)
    .sort((a, b) => a.lessonIdx - b.lessonIdx || Number(a.questionNo) - Number(b.questionNo));
  return {
    answered,
    correct,
    accuracy,
    level: levelOf(accuracy, answered),
    wrongItems,
    everWrongItems,
  };
}

export function getAllWrongItems(store: ProgressStore): QuestionRecord[] {
  return Object.values(store.questions)
    .filter((q) => !q.correct && !isTestSlug(q.slug))
    .sort(
      (a, b) =>
        a.slug.localeCompare(b.slug) ||
        a.lessonIdx - b.lessonIdx ||
        Number(a.questionNo) - Number(b.questionNo)
    );
}

export interface Et24AnswerEntry {
  questionNo: number;
  part: 5 | 6 | 7;
  category: string;
  userAnswer: string;
  correct: boolean;
  timeSec?: number | undefined;
}

/**
 * Các bộ đề luyện thi. Thêm bộ mới: thêm mã vào đây + 1 mục trong src/data/test-series.ts.
 * Dữ liệu tiến độ luôn mang tiền tố bộ đề ("et26:test-01") để Test 01 của các bộ không ghi đè nhau.
 */
export const TEST_SERIES_IDS = ["et24", "et26"] as const;
export type TestSeries = (typeof TEST_SERIES_IDS)[number];

/** Mã tiến độ thuộc phần luyện đề (bất kỳ bộ nào), ví dụ "et24:test-01" hoặc "et26:test-02:full". */
export function isTestSlug(slug: string): boolean {
  return TEST_SERIES_IDS.some((id) => slug.startsWith(`${id}:`));
}

export function recordEt24AnswersBatch(
  testId: string,
  entries: Et24AnswerEntry[],
  series: TestSeries = "et24"
): ProgressStore {
  const store = loadProgress();
  const slug = `${series}:${testId}`;
  const now = Date.now();
  for (const e of entries) {
    const qStr = String(e.questionNo);
    const key = questionKey(slug, e.part, qStr);
    const prev = store.questions[key];
    store.questions[key] = {
      slug,
      lessonIdx: e.part,
      questionNo: qStr,
      lastAnswer: e.userAnswer,
      correct: e.correct,
      wrongCount: (prev?.wrongCount ?? 0) + (e.correct ? 0 : 1),
      everWrong: (prev?.everWrong ?? false) || !e.correct,
      updatedAt: now,
      part: e.part,
      category: e.category,
      ...(e.timeSec !== undefined ? { timeSec: e.timeSec } : {}),
    };
  }
  const today = todayKey();
  if (store.daily.date !== today) {
    store.daily = { date: today, count: entries.length };
  } else {
    store.daily = { date: today, count: store.daily.count + entries.length };
  }
  saveProgress(store);
  return store;
}

export function recordEt24Round(
  testId: string,
  mode: string,
  correctCount: number,
  totalCount: number,
  rcScore: number,
  durationSec: number,
  series: TestSeries = "et24"
): ProgressStore {
  if (totalCount <= 0) return loadProgress();
  const store = loadProgress();
  const key = `${series}:${testId}:${mode}`;
  const score10 = Math.round((correctCount / totalCount) * 100) / 10;
  const prev = store.rounds[key];
  store.rounds[key] = prev
    ? {
        best: Math.max(prev.best, score10),
        worst: Math.min(prev.worst, score10),
        last: score10,
        count: prev.count + 1,
        rcScore: Math.max(prev.rcScore ?? 0, rcScore),
        durationSec,
      }
    : { best: score10, worst: score10, last: score10, count: 1, rcScore, durationSec };
  saveProgress(store);
  return store;
}

export interface Et24CategoryStat {
  category: string;
  answered: number;
  correct: number;
  wrong: number;
  accuracy: number;
}

export interface Et24PartStat {
  part: 5 | 6 | 7;
  answered: number;
  correct: number;
  accuracy: number;
  avgTimeSec: number | null;
}

export function getEt24Analytics(store: ProgressStore, scope: "all" | TestSeries = "all") {
  const matchPrefix = (s: string) =>
    scope === "all" ? isTestSlug(s) : s.startsWith(`${scope}:`);
  const records = Object.values(store.questions).filter((q) => matchPrefix(q.slug));
  const wrongItems = records
    .filter((q) => !q.correct)
    .sort((a, b) => b.wrongCount - a.wrongCount || b.updatedAt - a.updatedAt);

  const partStats: Record<5 | 6 | 7, Et24PartStat> = {
    5: { part: 5, answered: 0, correct: 0, accuracy: 0, avgTimeSec: null },
    6: { part: 6, answered: 0, correct: 0, accuracy: 0, avgTimeSec: null },
    7: { part: 7, answered: 0, correct: 0, accuracy: 0, avgTimeSec: null },
  };
  const timeSums: Record<5 | 6 | 7, { total: number; count: number }> = {
    5: { total: 0, count: 0 },
    6: { total: 0, count: 0 },
    7: { total: 0, count: 0 },
  };

  const catMap = new Map<string, { answered: number; correct: number; wrong: number }>();

  for (const r of records) {
    const p = (r.part ?? (r.lessonIdx === 5 || r.lessonIdx === 6 || r.lessonIdx === 7 ? r.lessonIdx : 7)) as 5 | 6 | 7;
    partStats[p].answered += 1;
    if (r.correct) partStats[p].correct += 1;
    if (typeof r.timeSec === "number" && r.timeSec > 0) {
      timeSums[p].total += r.timeSec;
      timeSums[p].count += 1;
    }

    if (r.category) {
      const c = catMap.get(r.category) ?? { answered: 0, correct: 0, wrong: 0 };
      c.answered += 1;
      if (r.correct) c.correct += 1;
      else c.wrong += 1;
      catMap.set(r.category, c);
    }
  }

  for (const p of [5, 6, 7] as const) {
    if (partStats[p].answered > 0) {
      partStats[p].accuracy = Math.round((partStats[p].correct / partStats[p].answered) * 100);
    }
    if (timeSums[p].count > 0) {
      partStats[p].avgTimeSec = Math.round(timeSums[p].total / timeSums[p].count);
    }
  }

  const categoryStats: Et24CategoryStat[] = [...catMap.entries()]
    .map(([category, v]) => ({
      category,
      answered: v.answered,
      correct: v.correct,
      wrong: v.wrong,
      accuracy: v.answered > 0 ? Math.round((v.correct / v.answered) * 100) : 0,
    }))
    .sort((a, b) => b.wrong - a.wrong || a.accuracy - b.accuracy);

  const et24Rounds = Object.entries(store.rounds)
    .filter(([k]) => matchPrefix(k))
    .map(([key, summary]) => ({ key, ...summary }));

  // Chỉ lượt làm trọn đề (chế độ Full) mới có điểm RC đáng tin; lượt luyện lẻ vài câu sẽ thổi phồng điểm.
  const bestRcScore = et24Rounds
    .filter((r) => r.key.endsWith(":full"))
    .reduce((mx, r) => Math.max(mx, r.rcScore ?? 0), 0);

  // Part 7 theo loại đoạn (cấu trúc đề ETS: 147–175 Single, 176–185 Double, 186–200 Triple)
  const passageStats = { single: { answered: 0, correct: 0 }, double: { answered: 0, correct: 0 }, triple: { answered: 0, correct: 0 } };
  for (const r of records) {
    const no = Number(r.questionNo);
    const k = no >= 147 && no <= 175 ? "single" : no >= 176 && no <= 185 ? "double" : no >= 186 && no <= 200 ? "triple" : null;
    if (!k) continue;
    passageStats[k].answered += 1;
    if (r.correct) passageStats[k].correct += 1;
  }

  return {
    passageStats,
    totalAnswered: records.length,
    totalCorrect: records.filter((r) => r.correct).length,
    wrongItems,
    partStats,
    categoryStats,
    et24Rounds,
    bestRcScore,
  };
}

export function useProgress(): ProgressStore {
  const [store, setStore] = useState<ProgressStore>(() => emptyStore());

  useEffect(() => {
    setStore(loadProgress());
    const sync = () => setStore(loadProgress());
    window.addEventListener(CHANGE_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(CHANGE_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  return store;
}

export function useSyncStatus(): SyncStatus {
  const [status, setStatus] = useState<SyncStatus>(() => currentSyncStatus);
  useEffect(() => {
    setStatus(currentSyncStatus);
    const onChange = () => setStatus(currentSyncStatus);
    window.addEventListener(SYNC_EVENT, onChange);
    return () => window.removeEventListener(SYNC_EVENT, onChange);
  }, []);
  return status;
}

export interface TestScoreRow {
  series: TestSeries;
  testId: string;
  /** Số câu khác nhau đã làm trong đề (mỗi câu tính lần làm gần nhất). */
  answered: number;
  correct: number;
  wrong: number;
  accuracy: number;
  /** Điểm RC cao nhất của các lượt làm trọn đề (0 nếu chưa làm Full). */
  bestRc: number;
  /** Tổng số lượt nộp bài (mọi chế độ). */
  attempts: number;
  updatedAt: number;
  /** Thống kê từng Part của đề (để ước tính điểm RC có tính tốc độ). */
  parts: Record<5 | 6 | 7, { answered: number; correct: number; avgSec: number | null }>;
}

/** Bảng điểm từng đề đã làm của mọi bộ đề (hoặc 1 bộ), đề làm gần nhất đứng trước. */
export function getTestScoreboard(store: ProgressStore, scope: "all" | TestSeries = "all"): TestScoreRow[] {
  const rows = new Map<string, TestScoreRow>();
  const rowOf = (series: TestSeries, testId: string) => {
    const key = `${series}:${testId}`;
    let r = rows.get(key);
    if (!r) {
      r = {
        series,
        testId,
        answered: 0,
        correct: 0,
        wrong: 0,
        accuracy: 0,
        bestRc: 0,
        attempts: 0,
        updatedAt: 0,
        parts: {
          5: { answered: 0, correct: 0, avgSec: null },
          6: { answered: 0, correct: 0, avgSec: null },
          7: { answered: 0, correct: 0, avgSec: null },
        },
      };
      rows.set(key, r);
    }
    return r;
  };
  const split = (s: string): [TestSeries, string] | null => {
    const [series, testId] = s.split(":");
    if (!series || !testId || !(TEST_SERIES_IDS as readonly string[]).includes(series)) return null;
    if (scope !== "all" && series !== scope) return null;
    return [series as TestSeries, testId];
  };
  const timeAcc = new Map<string, { sum: number; n: number }>();
  for (const q of Object.values(store.questions)) {
    const k = split(q.slug);
    if (!k) continue;
    const r = rowOf(...k);
    r.answered += 1;
    if (q.correct) r.correct += 1;
    else r.wrong += 1;
    r.updatedAt = Math.max(r.updatedAt, q.updatedAt);
    const part = (q.part ?? (q.lessonIdx === 5 || q.lessonIdx === 6 ? q.lessonIdx : 7)) as 5 | 6 | 7;
    const ps = r.parts[part];
    ps.answered += 1;
    if (q.correct) ps.correct += 1;
    if (typeof q.timeSec === "number" && q.timeSec > 0) {
      const key = `${k[0]}:${k[1]}:${part}`;
      const t = timeAcc.get(key) ?? { sum: 0, n: 0 };
      t.sum += q.timeSec;
      t.n += 1;
      timeAcc.set(key, t);
    }
  }
  for (const r of rows.values()) {
    for (const part of [5, 6, 7] as const) {
      const t = timeAcc.get(`${r.series}:${r.testId}:${part}`);
      r.parts[part].avgSec = t && t.n > 0 ? Math.round(t.sum / t.n) : null;
    }
  }
  for (const [key, sum] of Object.entries(store.rounds)) {
    const k = split(key);
    if (!k || !rows.has(`${k[0]}:${k[1]}`)) continue;
    const r = rowOf(...k);
    r.attempts += sum.count;
    if (key.endsWith(":full")) r.bestRc = Math.max(r.bestRc, sum.rcScore ?? 0);
  }
  for (const r of rows.values()) r.accuracy = r.answered > 0 ? Math.round((r.correct / r.answered) * 100) : 0;
  return [...rows.values()].sort((a, b) => b.updatedAt - a.updatedAt);
}
