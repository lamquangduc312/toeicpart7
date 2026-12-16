import type { ReactNode } from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { Et24Workspace } from "@/components/et24-workspace";
import { ET24_TESTS, loadEt24Test } from "@/data/et24";

vi.mock("@tanstack/react-router", () => ({
  Link: ({ children, to, ...rest }: { children: ReactNode; to: string }) => (
    <a href={to} {...rest}>
      {children}
    </a>
  ),
}));

describe("Et24Workspace render regression", () => {
  it("renders all 10 ET24 tests (part5, part6, part7) without throwing", async () => {
    for (const meta of ET24_TESTS) {
      const test = await loadEt24Test(meta.id);
      for (const initialMode of ["part5", "part6", "part7"] as const) {
        const html = renderToString(<Et24Workspace test={test} initialMode={initialMode} />);
        expect(html.length, `${meta.id} ${initialMode}`).toBeGreaterThan(200);
      }
    }
  });
});
