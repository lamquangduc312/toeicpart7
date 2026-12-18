import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Layers } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Et24CategoryChips } from "@/components/et24-category-chips";
import { Et24GmailGate } from "@/components/et24-gmail-gate";
import { Et24Workspace } from "@/components/et24-workspace";
import { Page } from "@/components/site-chrome";
import { ET24_CATEGORY_COUNTS, loadAllEt24Tests } from "@/data/et24";
import { ET24_CATEGORIES, type Et24CategoryId, type Et24Test } from "@/lib/et24";
import { buildCategorySets } from "@/lib/et24-pool";

function isCategoryId(v: string): v is Et24CategoryId {
  return Object.prototype.hasOwnProperty.call(ET24_CATEGORIES, v);
}

export const Route = createFileRoute("/et24/chu-de/$cat")({
  validateSearch: (search: Record<string, unknown>): { set?: number } => {
    const n = Number(search["set"]);
    return Number.isInteger(n) && n >= 1 ? { set: n } : {};
  },
  head: ({ params }) => {
    const name = isCategoryId(params.cat) ? ET24_CATEGORIES[params.cat].name : "Chủ điểm";
    return { meta: [{ title: `Luyện chủ điểm: ${name} — ET24` }] };
  },
  component: Et24CategoryPage,
});

function Et24CategoryPage() {
  const { cat } = Route.useParams();
  const { set } = Route.useSearch();
  const navigate = useNavigate();
  const [tests, setTests] = useState<Et24Test[] | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    loadAllEt24Tests()
      .then((data) => {
        if (active) setTests(data);
      })
      .catch((e: unknown) => {
        if (active) setErr(e instanceof Error ? e.message : "Không thể tải dữ liệu ET24");
      });
    return () => {
      active = false;
    };
  }, []);

  const validCat = isCategoryId(cat) ? cat : null;
  const sets = useMemo(
    () => (tests && validCat ? buildCategorySets(tests, validCat) : []),
    [tests, validCat],
  );
  const setIdx = Math.min(Math.max((set ?? 1) - 1, 0), Math.max(sets.length - 1, 0));
  const current = sets[setIdx];

  return (
    <Page hideHeader={Boolean(current)}>
      <Et24GmailGate>
        {!validCat ? (
          <div className="mx-auto max-w-xl px-4 py-12 text-center">
            <div className="card p-6 text-sm font-semibold text-rose-600">
              Không tìm thấy chủ điểm "{cat}".{" "}
              <Link to="/et24" className="underline">
                Quay lại ET24
              </Link>
            </div>
          </div>
        ) : err ? (
          <div className="mx-auto max-w-xl px-4 py-12 text-center">
            <div className="card p-6 text-sm font-semibold text-rose-600">{err}</div>
          </div>
        ) : !current ? (
          <div className="mx-auto max-w-xl px-4 py-12 text-center">
            <div className="card p-6 text-sm text-muted-foreground">
              Đang gom câu hỏi từ 10 đề...
            </div>
          </div>
        ) : (
          <>
            <div className="w-full px-3 pt-4 sm:px-6 lg:px-8">
              <div className="rounded-2xl border-2 border-teal-200 bg-teal-50/60 p-2.5 dark:border-slate-700 dark:bg-slate-900/95 sm:p-3.5">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                  <Layers className="h-4 w-4 text-teal-700 dark:text-teal-400" />
                  <span className="text-sm font-extrabold text-slate-900 dark:text-white">
                    {ET24_CATEGORIES[validCat].name}
                  </span>
                  <span className="text-xs text-slate-600 dark:text-slate-300">
                    {ET24_CATEGORY_COUNTS[validCat]} câu từ 10 đề · chia {sets.length} lượt
                  </span>
                </div>
                <div data-hscroll className="mt-2 flex items-center gap-1.5 overflow-x-auto">
                  <span className="shrink-0 text-xs font-bold text-slate-600 dark:text-slate-200">Lượt:</span>
                  {sets.map((s, i) => (
                    <Link
                      key={i}
                      to="/et24/chu-de/$cat"
                      params={{ cat: validCat }}
                      search={{ set: i + 1 }}
                      className={`shrink-0 rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${
                        i === setIdx
                          ? "bg-teal-600 text-white"
                          : "bg-white text-slate-700 hover:bg-teal-100 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
                      }`}
                      title={s.title}
                      aria-current={i === setIdx ? "true" : undefined}
                    >
                      {i + 1}
                    </Link>
                  ))}
                </div>
                <div className="mt-2 border-t border-teal-100 pt-2 dark:border-slate-700/80">
                  <Et24CategoryChips
                    label="Đổi chủ điểm"
                    selected={validCat}
                    counts={ET24_CATEGORY_COUNTS}
                    onPick={(cid) => void navigate({ to: "/et24/chu-de/$cat", params: { cat: cid }, search: {} })}
                  />
                </div>
              </div>
            </div>
            <Et24Workspace
              key={`${validCat}-${setIdx}`}
              test={current}
              initialMode="category"
              initialCategory={validCat}
            />
          </>
        )}
      </Et24GmailGate>
    </Page>
  );
}
