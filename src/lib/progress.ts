import { useEffect, useState } from "react";

export interface QuestionRecord {
  slug: string;
  lessonIdx: number;
  questionNo: string;
  lastAnswer: string;
  correct: boolean;
  wrongCount: number;
  everWrong: boolean;
  updatedAt: number;
}

export interface RoundSummary {
  best: number;
  worst: number;
  last: number;
  count: number;
}

export interface ProgressStore {
  version: 1;
  questions: Record<string, QuestionRecord>;
  rounds: Record<string, RoundSummary>;
  daily: { date: string; count: number };
}

export type TopicLevel = "good" | "ok" | "weak" | "few" | "none";

const STORAGE_KEY = "toeicpart7:progress:v1";
const CHANGE_EVENT = "toeicpart7:progress-changed";
export const MIN_SAMPLE = 5;
export const DAILY_GOAL = 10;

function todayKey(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function emptyStore(): ProgressStore {
  return { version: 1, questions: {}, rounds: {}, daily: { date: todayKey(), count: 0 } };
}

export function questionKey(slug: string, lessonIdx: number, questionNo: string): string {
  return `${slug}:${lessonIdx}:${questionNo}`;
}

let memoryFallback: string | null = null;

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
      daily,
    };
  } catch {
    return emptyStore();
  }
}

function saveProgress(store: ProgressStore): void {
  if (typeof window === "undefined") return;
  try {
    writeRawStorage(JSON.stringify(store));
    window.dispatchEvent(new Event(CHANGE_EVENT));
  } catch {
    // ignore storage quota errors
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
    .filter((q) => !q.correct)
    .sort((a, b) => a.slug.localeCompare(b.slug) || a.lessonIdx - b.lessonIdx || Number(a.questionNo) - Number(b.questionNo));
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
