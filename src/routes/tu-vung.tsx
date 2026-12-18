import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { Page } from "@/components/site-chrome";
import { VocabStudio, type VocabCardData } from "@/components/vocab-studio";
import { loadTopic, TOPICS } from "@/data/topics";
import { VOCAB_GROUPS } from "@/data/vocab-groups";
import { filledExampleForSavedVocab, savedVocabSource, TEST_SERIES } from "@/data/test-series";
import { lookupIpa } from "@/lib/dictionary";
import { isVocabDue, patchCustomVocab, setCustomVocabIpa, useProgress } from "@/lib/progress";
import { parseTopic } from "@/lib/topic-parser";
import { buildGroupVocabCards, buildTopicVocabCards } from "@/lib/vocab-cards";

export const Route = createFileRoute("/tu-vung")({
  head: () => ({
    meta: [
      { title: "Học từ vựng theo nhóm & bài đã học — TOEIC ETS Part 7" },
      {
        name: "description",
        content:
          "Học từ vựng TOEIC Part 7 theo nhóm ngữ nghĩa và ôn tập kết hợp từ mới trong các bài đọc đã làm với Flashcard SM-2, phát âm chuẩn và tra Longman/Oxford.",
      },
    ],
  }),
  component: VocabPage,
});

function readPref(key: string): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}
function writePref(key: string, val: string) {
  try {
    window.localStorage.setItem(key, val);
  } catch {
    // bỏ qua
  }
}

const TAB_KEY = "toeicpart7:vocab-ui:tu-vung-tab";
const GROUP_KEY = "toeicpart7:vocab-ui:tu-vung-group";
const TOPIC_KEY = "toeicpart7:vocab-ui:tu-vung-topic";

type VocabTab = "today" | "topics" | "groups" | "tests";

function VocabPage() {
  const store = useProgress();
  const [tab, setTabState] = useState<VocabTab>(() => {
    const t = readPref(TAB_KEY);
    return t === "groups" || t === "topics" || t === "tests" ? t : "today";
  });
  const setTab = (t: VocabTab) => {
    setTabState(t);
    writePref(TAB_KEY, t);
  };

  // Số từ cần ôn (đến hạn + hay quên) của từng nhóm → huy hiệu trên nút nhóm
  const groupReviewCount = useMemo(() => {
    const m: Record<string, number> = {};
    for (const g of VOCAB_GROUPS) {
      m[g.id] = g.items.filter((it) => isVocabDue(store.vocab[`grp:${it.id}`])).length;
    }
    return m;
  }, [store.vocab]);

  // Từ vựng chuyên đề: mã thẻ "<slug>:L…" / "<slug>:T…" hoặc "custom:<slug>:…"
  const slugOfVocabId = (id: string) => {
    if (id.startsWith("custom:")) return id.slice(7, id.indexOf(":", 7));
    return id.slice(0, id.indexOf(":"));
  };
  const topicReviewCount = useMemo(() => {
    const m: Record<string, number> = {};
    for (const [id, rec] of Object.entries(store.vocab)) {
      if (id.startsWith("grp:")) continue;
      const slug = slugOfVocabId(id);
      if (isVocabDue(rec)) m[slug] = (m[slug] ?? 0) + 1;
    }
    for (const c of Object.values(store.customVocab)) {
      if (!store.vocab[c.id] || isVocabDue(store.vocab[c.id])) {
        m[c.slug] = (m[c.slug] ?? 0) + 1;
      }
    }
    return m;
  }, [store.vocab, store.customVocab]);
  const vocabSlugsKey = useMemo(() => {
    const s = new Set<string>();
    for (const id of Object.keys(store.vocab)) if (!id.startsWith("grp:")) s.add(slugOfVocabId(id));
    for (const c of Object.values(store.customVocab)) s.add(c.slug);
    return [...s].sort().join(",");
  }, [store.vocab, store.customVocab]);

  // Nhóm mặc định: lần trước đã chọn → nhóm có nhiều từ cần ôn nhất → nhóm đầu tiên
  const [selectedGroup, setSelectedGroupState] = useState<string>(() => {
    const saved = readPref(GROUP_KEY);
    if (saved && (saved === "all" || VOCAB_GROUPS.some((g) => g.id === saved))) return saved;
    return VOCAB_GROUPS[0]?.id ?? "all";
  });
  const pickedByUser = useRef(readPref(GROUP_KEY) !== null);
  useEffect(() => {
    if (pickedByUser.current) return;
    const best = [...VOCAB_GROUPS].sort((a, b) => (groupReviewCount[b.id] ?? 0) - (groupReviewCount[a.id] ?? 0))[0];
    if (best && (groupReviewCount[best.id] ?? 0) > 0) setSelectedGroupState(best.id);
    // chỉ chọn tự động 1 lần khi mở trang
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const setSelectedGroup = (id: string) => {
    pickedByUser.current = true;
    setSelectedGroupState(id);
    writePref(GROUP_KEY, id);
  };

  // Chuyên đề mặc định: lần trước đã chọn → chuyên đề có nhiều từ đến hạn nhất → chuyên đề đầu tiên
  const [selectedTopic, setSelectedTopicState] = useState<string>(() => {
    const saved = readPref(TOPIC_KEY);
    return saved && TOPICS.some((t) => t.slug === saved) ? saved : (TOPICS[0]?.slug ?? "");
  });
  const topicPicked = useRef(readPref(TOPIC_KEY) !== null);
  useEffect(() => {
    if (topicPicked.current) return;
    const best = [...TOPICS].sort((a, b) => (topicReviewCount[b.slug] ?? 0) - (topicReviewCount[a.slug] ?? 0))[0];
    if (best && (topicReviewCount[best.slug] ?? 0) > 0) setSelectedTopicState(best.slug);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const setSelectedTopic = (slug: string) => {
    topicPicked.current = true;
    setSelectedTopicState(slug);
    writePref(TOPIC_KEY, slug);
  };

  const groupCards = useMemo(
    () => buildGroupVocabCards(selectedGroup === "all" ? undefined : selectedGroup),
    [selectedGroup]
  );
  const allGroupCards = useMemo(() => buildGroupVocabCards(), []);

  // Tìm các (slug, lessonIdx) mà người học đã từng làm đề
  const studiedKey = useMemo(() => {
    const pairs = new Set<string>();
    for (const q of Object.values(store.questions)) pairs.add(`${q.slug}:${q.lessonIdx}`);
    return [...pairs].sort().join(",");
  }, [store.questions]);
  const studiedBySlug = useMemo(() => {
    const map = new Map<string, Set<number>>();
    for (const p of studiedKey ? studiedKey.split(",") : []) {
      const i = p.lastIndexOf(":");
      const slug = p.slice(0, i);
      if (!map.has(slug)) map.set(slug, new Set());
      map.get(slug)!.add(Number(p.slice(i + 1)));
    }
    return map;
  }, [studiedKey]);

  // Ôn hôm nay: từ chuyên đề = từ của các bài đã làm đề + mọi từ chuyên đề đã từng ôn (kể cả ôn từ nút "Từ vựng"
  // trên thẻ chuyên đề) → từ đến hạn ở chuyên đề nào cũng quay lại đây.
  const [todayTopicCards, setTodayTopicCards] = useState<VocabCardData[]>([]);
  const [loadingToday, setLoadingToday] = useState(false);
  const vocabRef = useRef(store.vocab);
  vocabRef.current = store.vocab;

  const customVocabRef = useRef(store.customVocab);
  customVocabRef.current = store.customVocab;
  const customKey = useMemo(() => Object.keys(store.customVocab).sort().join(","), [store.customVocab]);

  useEffect(() => {
    if (tab !== "today") return;
    const slugs = new Set<string>([...studiedBySlug.keys(), ...(vocabSlugsKey ? vocabSlugsKey.split(",") : [])]);
    if (slugs.size === 0) {
      setTodayTopicCards([]);
      return;
    }
    const vocabSnapshot = vocabRef.current;
    const customSnapshot = customVocabRef.current;
    let cancelled = false;
    setLoadingToday(true);
    void (async () => {
      try {
        const loaded = await Promise.all(
          [...slugs].filter((s) => TOPICS.some((t) => t.slug === s)).map(async (slug) => {
            const lessonSet = studiedBySlug.get(slug) ?? new Set<number>();
            const cards = buildTopicVocabCards(slug, parseTopic(await loadTopic(slug)), customSnapshot);
            return cards.filter(
              (c) => (c.context && lessonSet.has(c.context.lessonIdx)) || !!vocabSnapshot[c.id] || !!customSnapshot[c.id]
            );
          })
        );
        if (!cancelled) setTodayTopicCards(loaded.flat());
      } finally {
        if (!cancelled) setLoadingToday(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [tab, studiedBySlug, vocabSlugsKey, customKey]);

  // Từ vựng lưu từ ET24 / câu sai (slug không nằm trong 16 chuyên đề)
  const extraCustomCards = useMemo<VocabCardData[]>(() => {
    const topicSlugs = new Set(TOPICS.map((t) => t.slug));
    return Object.values(store.customVocab)
      .filter((c) => !topicSlugs.has(c.slug))
      .map((c) => ({
        id: c.id,
        term: c.term,
        ipa: c.ipa,
        pos: c.pos,
        meaning: c.meaning,
        collocations: c.collocations,
        example: c.example,
        groupLabel: (() => {
          const src = savedVocabSource(c);
          return src ? `${src.group}${src.questionNo ? ` · Câu ${src.questionNo}` : ""}` : c.lessonLabel || "Từ lưu khác";
        })(),
        synonyms: c.synonyms.map((t) => ({ term: t })),
        antonyms: c.antonyms,
      }));
  }, [store.customVocab]);

  // Tab "Luyện đề": từ lưu từ mọi bộ đề, chia nhóm theo đề ("ET26 · Test 02"), bộ mới nhất trước
  const testVocabGroups = useMemo(() => {
    const order = new Map(TEST_SERIES.map((s, i) => [s.id, i]));
    const groups = new Map<string, { key: string; rank: number; cards: VocabCardData[]; due: number }>();
    for (const card of extraCustomCards) {
      const entry = store.customVocab[card.id];
      const src = entry ? savedVocabSource(entry) : null;
      const key = src?.group ?? "Từ lưu khác";
      const rank = src ? (order.get(src.series) ?? 99) * 1000 + src.testNumber : 1e9;
      const g = groups.get(key) ?? { key, rank, cards: [], due: 0 };
      g.cards.push(card);
      const rec = store.vocab[card.id];
      if (!rec || isVocabDue(rec)) g.due += 1;
      groups.set(key, g);
    }
    return [...groups.values()].sort((a, b) => a.rank - b.rank);
  }, [extraCustomCards, store.customVocab, store.vocab]);
  const [selectedTestGroup, setSelectedTestGroup] = useState<string>("all");
  const testTabCards =
    selectedTestGroup === "all"
      ? extraCustomCards
      : (testVocabGroups.find((g) => g.key === selectedTestGroup)?.cards ?? extraCustomCards);
  const testTabDue = testVocabGroups.reduce((a, g) => a + g.due, 0);

  // Từ lưu từ đề ET trước đây chưa có phiên âm → tra bổ sung (mỗi từ thử 1 lần/phiên, tuần tự để không dồn request)
  const ipaTriedRef = useRef(new Set<string>());
  useEffect(() => {
    const missing = extraCustomCards.filter((c) => !c.ipa && !ipaTriedRef.current.has(c.id)).slice(0, 30);
    if (missing.length === 0) return;
    for (const c of missing) ipaTriedRef.current.add(c.id);
    void (async () => {
      for (const c of missing) setCustomVocabIpa(c.id, await lookupIpa(c.term));
    })();
  }, [extraCustomCards]);

  // Câu ví dụ lưu từ bản cũ còn chỗ trống "-------" → điền đáp án từ câu gốc (mỗi từ thử 1 lần/phiên)
  const exampleTriedRef = useRef(new Set<string>());
  useEffect(() => {
    const blanks = Object.values(store.customVocab)
      .filter((c) => /-{3,}|_{3,}/.test(c.example) && !exampleTriedRef.current.has(c.id))
      .slice(0, 30);
    if (blanks.length === 0) return;
    for (const c of blanks) exampleTriedRef.current.add(c.id);
    void (async () => {
      for (const c of blanks) {
        try {
          const ex = await filledExampleForSavedVocab(c);
          if (ex && !/-{3,}|_{3,}/.test(ex)) patchCustomVocab(c.id, { example: ex });
        } catch {
          // bỏ qua: giữ câu cũ
        }
      }
    })();
  }, [store.customVocab]);

  // Từ chuyên đề + từ lưu từ ET24 đứng trước (được ưu tiên khi lấy từ mới), sau đó 14 nhóm từ.
  // Hàng đợi trong VocabStudio tự lọc: hay quên → đến hạn → tối đa 10 từ mới/ngày.
  const todayCards = useMemo(
    () => [...extraCustomCards, ...todayTopicCards, ...allGroupCards],
    [extraCustomCards, todayTopicCards, allGroupCards]
  );
  const todaySlugCount = useMemo(
    () => new Set(todayTopicCards.map((c) => c.id.slice(0, c.id.indexOf(":")))).size,
    [todayTopicCards]
  );

  // Tab Chuyên đề: toàn bộ từ của chuyên đề đang chọn, từ của bài đã làm đề lên trước
  const [topicCards, setTopicCards] = useState<VocabCardData[]>([]);
  const [loadingTopic, setLoadingTopic] = useState(false);
  useEffect(() => {
    if (tab !== "topics" || !selectedTopic) return;
    let cancelled = false;
    setLoadingTopic(true);
    void (async () => {
      try {
        const cards = buildTopicVocabCards(selectedTopic, parseTopic(await loadTopic(selectedTopic)), customVocabRef.current);
        const done = studiedBySlug.get(selectedTopic) ?? new Set<number>();
        const first = cards.filter((c) => c.context && done.has(c.context.lessonIdx));
        const rest = cards.filter((c) => !(c.context && done.has(c.context.lessonIdx)));
        if (!cancelled) setTopicCards([...first, ...rest]);
      } finally {
        if (!cancelled) setLoadingTopic(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [tab, selectedTopic, studiedBySlug]);
  const activeTopic = TOPICS.find((t) => t.slug === selectedTopic);

  const activeGroupObj = VOCAB_GROUPS.find((g) => g.id === selectedGroup);
  const totalGroupWords = VOCAB_GROUPS.reduce((n, g) => n + g.items.length, 0);
  const totalGroupReview = Object.values(groupReviewCount).reduce((a, b) => a + b, 0);

  const chipCls = (active: boolean) =>
    `inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-xl border-2 px-3 py-1.5 text-xs font-semibold transition ${
      active
        ? "border-teal-800 bg-teal-700 text-white shadow-sm"
        : "border-orange-100 bg-white text-slate-700 hover:bg-orange-50 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-200 dark:hover:border-slate-500 dark:hover:bg-slate-700 dark:hover:text-white"
    }`;
  const badge = (n: number, active: boolean) =>
    n > 0 ? (
      <span
        className={`rounded-full px-1.5 text-[11px] font-bold leading-4 ${
          active ? "bg-white text-teal-800" : "bg-orange-700 text-white"
        }`}
        title={`${n} từ cần ôn`}
      >
        {n}
      </span>
    ) : null;

  const TABS: [VocabTab, string, string][] = [
    ["today", "🔥 Ôn hôm nay", "bg-orange-700"],
    ["topics", `Chuyên đề (${TOPICS.length})`, "bg-pink-600"],
    ["groups", `Nhóm từ (${VOCAB_GROUPS.length})`, "bg-teal-700"],
    ["tests", `Luyện đề (${extraCustomCards.length})`, "bg-sky-700"],
  ];

  const tabsBar = (
    <div className="grid w-full grid-cols-2 rounded-xl border-2 border-orange-100 bg-white p-0.5 text-xs dark:border-slate-700 dark:bg-slate-900 sm:inline-flex sm:w-auto sm:items-center">
      {TABS.map(([k, label, on]) => (
        <button
          key={k}
          type="button"
          onClick={() => setTab(k)}
          className={`whitespace-nowrap rounded-lg px-2.5 py-1.5 font-semibold transition ${
            tab === k
              ? `${on} text-white shadow-sm`
              : "text-slate-600 hover:bg-orange-50 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
          }`}
        >
          {label}
        </button>
      ))}
    </div>
  );

  return (
    <Page>
      <section className="mx-auto w-full max-w-[1720px] space-y-4 px-3 py-5 sm:px-6 sm:py-6 lg:px-8 xl:px-10">
        {tab === "today" ? (
          loadingToday ? (
            <div className="space-y-4">
              <div className="card p-3">{tabsBar}</div>
              <div className="card p-8 text-center text-sm text-muted-foreground">Đang tổng hợp từ vựng…</div>
            </div>
          ) : (
            <VocabStudio
              title={
                todaySlugCount > 0
                  ? `Ôn hôm nay · ${todaySlugCount} chuyên đề + 14 nhóm từ`
                  : "Ôn hôm nay · 14 nhóm từ ngữ nghĩa"
              }
              cards={todayCards}
              defaultMode="flashcard"
              storageKey="tu-vung-today"
              headerLeft={tabsBar}
            />
          )
        ) : tab === "tests" ? (
          <div className="space-y-3">
            {/* Dải đề 1 dòng, vuốt ngang; huy hiệu cam = số từ cần ôn */}
            <div data-hscroll className="card flex gap-1.5 overflow-x-auto p-2.5">
              <button type="button" onClick={() => setSelectedTestGroup("all")} aria-pressed={selectedTestGroup === "all"} className={chipCls(selectedTestGroup === "all")}>
                Tất cả ({extraCustomCards.length}){badge(testTabDue, selectedTestGroup === "all")}
              </button>
              {testVocabGroups.map((g) => (
                <button
                  key={g.key}
                  type="button"
                  onClick={() => setSelectedTestGroup(g.key)}
                  aria-pressed={selectedTestGroup === g.key} className={chipCls(selectedTestGroup === g.key)}
                  title={`${g.cards.length} từ`}
                >
                  {g.key} <span className="opacity-60">({g.cards.length})</span>
                  {badge(g.due, selectedTestGroup === g.key)}
                </button>
              ))}
            </div>
            {extraCustomCards.length === 0 ? (
              <div className="space-y-4">
                <div className="card p-3">{tabsBar}</div>
                <div className="card p-8 text-center text-sm text-muted-foreground">
                  Chưa có từ nào. Khi làm đề, bấm <strong>+ Lưu để ôn</strong> ở phần từ vựng của câu để đưa từ vào đây.
                </div>
              </div>
            ) : (
              <VocabStudio
                title={selectedTestGroup === "all" ? "Từ lưu từ luyện đề · mọi bộ đề" : `Từ lưu từ luyện đề · ${selectedTestGroup}`}
                cards={testTabCards}
                defaultMode="flashcard"
                storageKey="tu-vung-tests"
                headerLeft={tabsBar}
              />
            )}
          </div>
        ) : tab === "topics" ? (
          <div className="space-y-3">
            {/* Dải chuyên đề 1 dòng, vuốt ngang; huy hiệu cam = số từ đến hạn */}
            <div data-hscroll className="card flex gap-1.5 overflow-x-auto p-2.5">
              {TOPICS.map((t, i) => (
                <button
                  key={t.slug}
                  type="button"
                  onClick={() => setSelectedTopic(t.slug)}
                  aria-pressed={selectedTopic === t.slug} className={chipCls(selectedTopic === t.slug)}
                  title={t.title}
                >
                  <span className="opacity-60">{String(i + 1).padStart(2, "0")}</span> {t.name}
                  {badge(topicReviewCount[t.slug] ?? 0, selectedTopic === t.slug)}
                </button>
              ))}
            </div>
            {loadingTopic ? (
              <div className="space-y-4">
                <div className="card p-3">{tabsBar}</div>
                <div className="card p-8 text-center text-sm text-muted-foreground">Đang tải từ vựng chuyên đề…</div>
              </div>
            ) : (
              <VocabStudio
                title={`Từ vựng · ${activeTopic?.name ?? ""}`}
                cards={topicCards}
                defaultMode="flashcard"
                storageKey="topic"
                headerLeft={tabsBar}
              />
            )}
          </div>
        ) : (
          <div className="space-y-3">
            {/* Dải nhóm 1 dòng, vuốt ngang; huy hiệu cam = số từ cần ôn */}
            <div data-hscroll className="card flex gap-1.5 overflow-x-auto p-2.5">
              {VOCAB_GROUPS.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => setSelectedGroup(g.id)}
                  aria-pressed={selectedGroup === g.id} className={chipCls(selectedGroup === g.id)}
                  title={`${g.items.length} từ`}
                >
                  {g.title}
                  {badge(groupReviewCount[g.id] ?? 0, selectedGroup === g.id)}
                </button>
              ))}
              <button type="button" onClick={() => setSelectedGroup("all")} aria-pressed={selectedGroup === "all"} className={chipCls(selectedGroup === "all")}>
                Tất cả ({totalGroupWords}){badge(totalGroupReview, selectedGroup === "all")}
              </button>
            </div>

            {activeGroupObj?.description ? (
              <p className="px-1 text-sm text-muted-foreground">{activeGroupObj.description}</p>
            ) : null}

            <VocabStudio
              title={activeGroupObj ? `Nhóm: ${activeGroupObj.title}` : "Toàn bộ 14 nhóm từ ngữ nghĩa"}
              cards={groupCards}
              defaultMode="flashcard"
              storageKey="tu-vung-groups"
              headerLeft={tabsBar}
            />
          </div>
        )}
      </section>
    </Page>
  );
}
