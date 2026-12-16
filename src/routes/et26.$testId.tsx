import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Et24GmailGate } from "@/components/et24-gmail-gate";
import { Et24Workspace, type Et24Mode } from "@/components/et24-workspace";
import { Page } from "@/components/site-chrome";
import { getEt26TestMeta, loadEt26Test } from "@/data/et26";
import type { Et24CategoryId, Et24Test } from "@/lib/et24";

export const Route = createFileRoute("/et26/$testId")({
  validateSearch: (search: Record<string, unknown>): { mode?: Et24Mode; cat?: Et24CategoryId } => {
    const out: { mode?: Et24Mode; cat?: Et24CategoryId } = {};
    if (typeof search["mode"] === "string") out.mode = search["mode"] as Et24Mode;
    if (typeof search["cat"] === "string") out.cat = search["cat"] as Et24CategoryId;
    return out;
  },
  head: ({ params }) => {
    const meta = getEt26TestMeta(params.testId);
    return {
      meta: [{ title: `${meta?.title ?? "Luyện đề ET26"} — TOEIC` }],
    };
  },
  component: Et26TestPage,
});

function Et26TestPage() {
  const { testId } = Route.useParams();
  const { mode, cat } = Route.useSearch();
  const [test, setTest] = useState<Et24Test | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setTest(null);
    setErr(null);
    loadEt26Test(testId)
      .then((data) => {
        if (active) setTest(data);
      })
      .catch((e: unknown) => {
        if (active) setErr(e instanceof Error ? e.message : "Không thể tải đề ET26");
      });
    return () => {
      active = false;
    };
  }, [testId]);

  return (
    <Page hideHeader={Boolean(test)}>
      <Et24GmailGate>
        {err ? (
          <div className="mx-auto max-w-xl px-4 py-12 text-center">
            <div className="card p-6 text-sm font-semibold text-rose-600">{err}</div>
          </div>
        ) : !test ? (
          <div className="mx-auto max-w-xl px-4 py-12 text-center">
            <div className="card p-6 text-sm text-muted-foreground">Đang tải đề {testId}...</div>
          </div>
        ) : (
          <Et24Workspace
            key={`et26-${test.id}-${mode ?? "default"}-${cat ?? "none"}`}
            test={test}
            series="et26"
            initialMode={mode}
            initialCategory={cat}
          />
        )}
      </Et24GmailGate>
    </Page>
  );
}
