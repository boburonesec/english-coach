import { describe, expect, it } from "vitest";
import { parseReviewAnswer, UnreadableAnswerError } from "../src/review/review-answer";

const turns = [
  { position: 0, speaker: "partner" as const, text: "What would you do?" },
  { position: 1, speaker: "learner" as const, text: "I’d wait, because we  not ready." },
];
const valid = { category: "language", turn: 1, quote: "we not ready", note: "“We are not ready”." };
const answer = (...observations: unknown[]) => JSON.stringify({ observations });

describe("parseReviewAnswer", () => {
  it.each([
    ["plain JSON", answer(valid)],
    ["a code block", `Here you go:\n\`\`\`json\n${answer(valid)}\n\`\`\`\nGood luck {friend}!`],
    ["surrounding prose", `Here you go: ${answer(valid)} Good luck!`],
  ])("reads an answer given as %s", (_name, text) => {
    expect(parseReviewAnswer(text, turns)).toEqual({ observations: [valid], skippedCount: 0 });
  });

  it("matches quotes despite typographic apostrophes and letter case", () => {
    const observation = { ...valid, quote: "i'd wait" };
    expect(parseReviewAnswer(answer(observation), turns).observations).toEqual([observation]);
  });

  it.each([
    ["an invented quote", { ...valid, quote: "we should ship" }],
    ["a partner turn", { ...valid, turn: 0, quote: "What would you do?" }],
    ["an unknown turn", { ...valid, turn: 9 }],
    ["a turn given as text", { ...valid, turn: "1" }],
    ["an unknown category", { ...valid, category: "accent" }],
    ["an empty quote", { ...valid, quote: " " }],
    ["an empty note", { ...valid, note: "" }],
    ["a NUL character", { ...valid, note: "a\0b" }],
    ["a non-object", null],
  ])("skips %s and keeps the rest", (_name, observation) => {
    expect(parseReviewAnswer(answer(observation, valid), turns)).toEqual({
      observations: [valid],
      skippedCount: 1,
    });
  });

  it.each([
    ["prose only", "You did great!"],
    ["cut-off JSON", answer(valid).slice(0, -5)],
    ["another shape", '{"feedback": []}'],
    ["no observations", answer()],
    ["only invented quotes", answer({ ...valid, quote: "never said" })],
  ])("rejects %s", (_name, text) => {
    expect(() => parseReviewAnswer(text, turns)).toThrow(UnreadableAnswerError);
  });
});
