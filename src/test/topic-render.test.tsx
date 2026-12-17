import type { ReactNode } from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { PracticeWorkspace } from "@/components/practice-workspace";
import { TOPICS, loadTopic } from "@/data/topics";
import { parseTopic } from "@/lib/topic-parser";

vi.mock("@tanstack/react-router", () => ({
  Link: ({ children, to, ...rest }: { children: ReactNode; to: string }) => (
    <a href={to} {...rest}>
      {children}
    </a>
  ),
}));

describe("Chuyên đề: Phần 1 song ngữ & Phần 3 dạng thẻ", () => {
  it("dựng được mọi bài của mọi chuyên đề", async () => {
    let bilingual = 0;
    let cards = 0;
    for (const meta of TOPICS) {
      const topic = parseTopic(await loadTopic(meta.slug));
      for (let i = 0; i < topic.lessons.length; i++) {
        const html = renderToString(
          <PracticeWorkspace slug={meta.slug} topicName={meta.name} topic={topic} initialLesson={i} />,
        );
        const lesson = topic.lessons[i]!;
        const id = `${meta.slug} bài ${i + 1}`;
        expect(html, id).not.toContain("[object Object]");
        if (lesson.parts.some((p) => p.n === 1 && p.subs.some((s) => s.id === "1.1"))) {
          expect(html, id).toContain('aria-label="Phần 1"');
          bilingual++;
        }
        for (const a of lesson.answers) {
          expect(html, `${id} câu ${a.no}`).toContain(`id="p3-${a.no}"`);
          cards++;
        }
      }
    }
    expect(bilingual).toBeGreaterThan(150);
    expect(cards).toBeGreaterThan(900);
  }, 30_000); // dựng ~210 bài, máy chậm có thể quá 5 giây mặc định
});
