import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { Page } from "@/components/site-chrome";
import { VocabStudio, type VocabCardData } from "@/components/vocab-studio";
import { loadTopic } from "@/data/topics";
import { VOCAB_GROUPS } from "@/data/vocab-groups";
import { isVocabDue, useProgress } from "@/lib/progress";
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

function VocabPage() {
  const store = useProgress();
  const [tab, setTabState] = useState<"today" | "groups">(() =>
    readPref(TAB_KEY) === "groups" ? "groups" : "today"
  );
  const setTab = (t: "today" | "groups") => {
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

  const [studiedTopicCards, setStudiedTopicCards] = useState<VocabCardData[]>([]);
  const [loadingToday, setLoadingToday] = useState(false);

  useEffect(() => {
    if (tab !== "today") return;
    if (studiedBySlug.size === 0) {
      setStudiedTopicCards([]);
      return;
    }
    let cancelled = false;
    setLoadingToday(true);
    void (async () => {
      try {
        const entries = [...studiedBySlug.entries()];
        const loaded = await Promise.all(
          entries.map(async ([slug, lessonSet]) => {
            const raw = await loadTopic(slug);
            const parsed = parseTopic(raw);
            return buildTopicVocabCards(slug, parsed).filter(
              (c) => c.context && lessonSet.has(c.context.lessonIdx)
            );
          })
        );
        if (!cancelled) setStudiedTopicCards(loaded.flat());
      } finally {
        if (!cancelled) setLoadingToday(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [tab, studiedBySlug]);

  // Ôn hôm nay: từ của các bài đã làm đứng trước (được ưu tiên khi lấy từ mới), sau đó 14 nhóm từ.
  // Hàng đợi trong VocabStudio tự lọc: hay quên → đến hạn → tối đa 10 từ mới/ngày.
  const todayCards = useMemo(() => [...studiedTopicCards, ...allGroupCards], [studiedTopicCards, allGroupCards]);

  const activeGroupObj = VOCAB_GROUPS.find((g) => g.id === selectedGroup);
  const totalGroupWords = VOCAB_GROUPS.reduce((n, g) => n + g.items.length, 0);
  const totalGroupReview = Object.values(groupReviewCount).reduce((a, b) => a + b, 0);

  const chipCls = (active: boolean) =>
    `inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-xl border-2 px-2.5 py-1 text-xs font-semibold transition ${
      active ? "border-teal-600 bg-teal-500 text-white" : "border-orange-100 bg-white hover:bg-orange-50"
    }`;
  const badge = (n: number, active: boolean) =>
    n > 0 ? (
      <span
        className={`rounded-full px-1.5 text-[10px] font-bold leading-4 ${
          active ? "bg-white/25 text-white" : "bg-orange-500 text-white"
        }`}
        title={`${n} từ cần ôn`}
      >
        {n}
      </span>
    ) : null;

  return (
    <Page>
      <section className="mx-auto max-w-6xl space-y-4 px-4 py-6">
        <div className="grid w-full grid-cols-2 rounded-2xl border-2 border-orange-100 bg-white p-1 text-xs sm:w-auto sm:inline-grid sm:text-sm">
          <button
            type="button"
            onClick={() => setTab("today")}
            className={`whitespace-nowrap rounded-xl px-3 py-1.5 font-semibold transition ${
              tab === "today" ? "bg-orange-500 text-white shadow-sm" : "text-muted-foreground hover:bg-orange-50"
            }`}
          >
            🔥 Ôn hôm nay
          </button>
          <button
            type="button"
            onClick={() => setTab("groups")}
            className={`whitespace-nowrap rounded-xl px-3 py-1.5 font-semibold transition ${
              tab === "groups" ? "bg-teal-500 text-white shadow-sm" : "text-muted-foreground hover:bg-orange-50"
            }`}
          >
            Nhóm từ ({VOCAB_GROUPS.length})
          </button>
        </div>

        {tab === "today" ? (
          loadingToday ? (
            <div className="card p-8 text-center text-sm text-muted-foreground">
              Đang tổng hợp từ vựng từ các bài bạn đã học...
            </div>
          ) : (
            <VocabStudio
              title={
                studiedTopicCards.length > 0
                  ? `Ôn hôm nay · ${studiedBySlug.size} chuyên đề đã làm + 14 nhóm từ`
                  : "Ôn hôm nay · 14 nhóm từ ngữ nghĩa"
              }
              cards={todayCards}
              defaultMode="flashcard"
              storageKey="tu-vung-today"
            />
          )
        ) : (
          <div className="space-y-3">
            {/* Dải nhóm 1 dòng, vuốt ngang; huy hiệu cam = số từ cần ôn */}
            <div className="card flex gap-1.5 overflow-x-auto p-2.5 [scrollbar-width:none]">
              {VOCAB_GROUPS.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => setSelectedGroup(g.id)}
                  className={chipCls(selectedGroup === g.id)}
                  title={`${g.items.length} từ`}
                >
                  {g.title}
                  {badge(groupReviewCount[g.id] ?? 0, selectedGroup === g.id)}
                </button>
              ))}
              <button type="button" onClick={() => setSelectedGroup("all")} className={chipCls(selectedGroup === "all")}>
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
            />
          </div>
        )}
      </section>
    </Page>
  );
}
