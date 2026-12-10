import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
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

function VocabPage() {
  const store = useProgress();
  const [tab, setTab] = useState<"groups" | "combined">("groups");
  const [selectedGroup, setSelectedGroup] = useState<string>("all");

  const groupCards = useMemo(
    () => buildGroupVocabCards(selectedGroup === "all" ? undefined : selectedGroup),
    [selectedGroup]
  );

  // Tìm các (slug, lessonIdx) mà người học đã từng làm đề
  const studiedBySlug = useMemo(() => {
    const map = new Map<string, Set<number>>();
    for (const q of Object.values(store.questions)) {
      if (!map.has(q.slug)) map.set(q.slug, new Set());
      map.get(q.slug)!.add(q.lessonIdx);
    }
    return map;
  }, [store.questions]);

  const [studiedTopicCards, setStudiedTopicCards] = useState<VocabCardData[]>([]);
  const [loadingCombined, setLoadingCombined] = useState(false);

  useEffect(() => {
    if (tab !== "combined") return;
    if (studiedBySlug.size === 0) {
      setStudiedTopicCards([]);
      return;
    }
    let cancelled = false;
    setLoadingCombined(true);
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
        if (!cancelled) {
          setStudiedTopicCards(loaded.flat());
        }
      } finally {
        if (!cancelled) setLoadingCombined(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [tab, studiedBySlug]);

  // Kết hợp từ mới của các bài đã học + các từ đến hạn trong Nhóm từ ngữ nghĩa
  const combinedCards = useMemo(() => {
    const allGroup = buildGroupVocabCards();
    const dueGroup = allGroup.filter((c) => isVocabDue(store.vocab[c.id]));
    return [...studiedTopicCards, ...dueGroup];
  }, [studiedTopicCards, store.vocab]);

  const activeGroupObj = VOCAB_GROUPS.find((g) => g.id === selectedGroup);

  return (
    <Page>
      <section className="mx-auto max-w-6xl px-4 py-8 space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-3xl font-extrabold md:text-4xl">Học từ vựng TOEIC Part 7</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Học theo nhóm ngữ nghĩa & collocations, kết hợp ôn tập từ mới trong các bài bạn đã từng làm.
            </p>
          </div>

          <div className="flex rounded-lg border border-border bg-secondary/60 p-1 text-xs sm:text-sm">
            <button
              type="button"
              onClick={() => setTab("groups")}
              className={`rounded-md px-3 py-1.5 font-semibold transition ${
                tab === "groups"
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Theo Nhóm ngữ nghĩa ({VOCAB_GROUPS.length})
            </button>
            <button
              type="button"
              onClick={() => setTab("combined")}
              className={`rounded-md px-3 py-1.5 font-semibold transition ${
                tab === "combined"
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Ôn kết hợp ({studiedBySlug.size} chuyên đề đã học)
            </button>
          </div>
        </div>

        {tab === "groups" ? (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-1.5 rounded-xl border border-border bg-card p-3">
              <button
                type="button"
                onClick={() => setSelectedGroup("all")}
                className={`rounded-md border px-2.5 py-1 text-xs font-semibold transition ${
                  selectedGroup === "all"
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-background hover:bg-secondary"
                }`}
              >
                Tất cả nhóm ({VOCAB_GROUPS.reduce((n, g) => n + g.items.length, 0)})
              </button>
              {VOCAB_GROUPS.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => setSelectedGroup(g.id)}
                  className={`rounded-md border px-2.5 py-1 text-xs font-medium transition ${
                    selectedGroup === g.id
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-background hover:bg-secondary"
                  }`}
                >
                  {g.title} ({g.items.length})
                </button>
              ))}
            </div>

            {activeGroupObj ? (
              <p className="text-sm text-muted-foreground">{activeGroupObj.description}</p>
            ) : null}

            <VocabStudio
              title={activeGroupObj ? `Nhóm: ${activeGroupObj.title}` : "Toàn bộ 14 nhóm từ ngữ nghĩa"}
              cards={groupCards}
              defaultMode="table"
            />
          </div>
        ) : loadingCombined ? (
          <div className="rounded-xl border border-border bg-card p-8 text-center text-sm text-muted-foreground">
            Đang tổng hợp từ vựng từ các bài bạn đã học...
          </div>
        ) : (
          <VocabStudio
            title="Ôn kết hợp: Các bài đã học + Nhóm từ đến hạn"
            cards={combinedCards}
            defaultMode="flashcard"
            emptyMessage="Bạn chưa làm bài đọc nào và đã ôn hết nhóm từ đến hạn."
          />
        )}
      </section>
    </Page>
  );
}
