import { describe, expect, it } from "vitest";
import {
  compactLessonSource,
  docNamesFromHeader,
  passageKindFromText,
  passageKindOfQuestion,
  shortQuestionRange,
} from "@/components/passage-type";

describe("Nhãn loại đoạn Single / Double / Triple", () => {
  it("theo số câu ETS", () => {
    expect([150, 176, 185, 186, 200, 131].map(passageKindOfQuestion)).toEqual(["single", "double", "double", "triple", "triple", null]);
  });

  it("đọc được từ dòng nguồn chuyên đề, kể cả khi không ghi loại đoạn", () => {
    expect(passageKindFromText("ETS TOEIC Part 7 - Double Passage (Test 1, Questions 181 - 185)")).toBe("double");
    expect(passageKindFromText("ETS TOEIC 2024 - Test 02 (Questions 191-195)")).toBe("triple");
  });

  it("đầu nhóm câu & dòng nguồn gọn", () => {
    const h = "Questions 196-200 refer to the following e-mail, review, and notice.";
    expect(shortQuestionRange(h)).toBe("Q196–200");
    expect(docNamesFromHeader(h)).toEqual(["e-mail", "review", "notice"]);
    expect(docNamesFromHeader("Questions 176-180 refer to the following article and e-mail.")).toEqual(["article", "e-mail"]);
    expect(compactLessonSource("ETS TOEIC Part 7 - Double Passage (Test 1, Questions 181 - 185)")).toBe("ETS · Test 1 · Q181–185");
    expect(compactLessonSource("ETS TOEIC 2024 - Test 02 (Questions 191-195)")).toBe("ETS 2024 · Test 02 · Q191–195");
    expect(compactLessonSource("Nguồn: ETS TOEIC Part 7 — Triple Passage (A, B & C)")).toBe("A, B & C");
  });
});
