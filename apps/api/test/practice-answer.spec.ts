import { describe, expect, it } from "vitest";
import { parsePracticeAnswer } from "../src/coaching/practice-answer";
import { UnreadableAnswerError } from "../src/review/ai-answer";

const attempt = {
  situation: "A late train",
  answer: "I am late because…",
  result: "used",
  note: "Clear.",
};
const item = { ...attempt, point: 2 };
const answer = (...practice: unknown[]) => JSON.stringify({ practice });

describe("parsePracticeAnswer", () => {
  it("links attempts by the number in the request", () => {
    expect(parsePracticeAnswer(answer(item, { ...item, result: "not_yet" }), ["a", "b"])).toEqual({
      attempts: [
        { ...attempt, priorityId: "b" },
        { ...attempt, result: "not_yet", priorityId: "b" },
      ],
      skippedCount: 0,
    });
  });

  it.each([
    ["an unknown point", { ...item, point: 3 }],
    ["a dismissed priority", { ...item, point: 1 }],
    ["an unknown result", { ...item, result: "great" }],
    ["no learner answer", { ...item, answer: " " }],
    ["a NUL character", { ...item, note: "a\0" }],
    ["a non-object", null],
  ])("skips an attempt with %s", (_name, broken) => {
    const practice = parsePracticeAnswer(answer(broken, item), [null, "b"]);
    expect(practice.attempts).toHaveLength(1);
    expect(practice.skippedCount).toBe(1);
  });

  it.each([["prose", "Well done!"], ["no attempts", answer()], ["a review", '{"observations": []}']])(
    "rejects %s",
    (_name, text) => {
      expect(() => parsePracticeAnswer(text, ["a"])).toThrow(UnreadableAnswerError);
    },
  );
});
