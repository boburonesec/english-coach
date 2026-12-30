import { describe, expect, it } from "vitest";
import { UnreadableAnswerError } from "../src/review/ai-answer";
import { parseReviewAnswer } from "../src/review/review-answer";

const turns = [
  { position: 0, speaker: "partner" as const, text: "What would you do?" },
  { position: 1, speaker: "learner" as const, text: "I’d wait, because we  not ready." },
];
const valid = { category: "language", kind: null, turn: 1, quote: "we not ready", note: "“We are not ready”." };
const answer = (...observations: unknown[]) => JSON.stringify({ observations });
const improvement = (id: unknown) => ({ ...valid, id, kind: "improvement" });
const priority = (...observations: unknown[]) => ({
  focus: "Say the whole verb",
  reason: "Your partner knows at once who is not ready.",
  observations,
});
const kept = (...observations: number[]) => ({ ...priority(...observations), repeatedTargetId: null });
const parsePriorities = (observations: unknown[], priorities: unknown) =>
  parseReviewAnswer(JSON.stringify({ observations, priorities }), turns);

describe("parseReviewAnswer", () => {
  it.each([
    ["plain JSON", answer(valid)],
    ["a code block", `Here you go:\n\`\`\`json\n${answer(valid)}\n\`\`\`\nGood luck {friend}!`],
    ["surrounding prose", `Here you go: ${answer(valid)} Good luck!`],
  ])("reads an answer given as %s", (_name, text) => {
    expect(parseReviewAnswer(text, turns)).toEqual({
      observations: [valid],
      skippedCount: 0,
      priorities: [],
      skippedPriorityCount: 0,
      targetUses: [],
    });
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
    expect(parseReviewAnswer(answer(observation, valid), turns)).toMatchObject({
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

  it("tells strengths from improvements and leaves an unknown kind unmarked", () => {
    const kinds = ["strength", "improvement", "mixed", undefined];
    const { observations } = parseReviewAnswer(
      answer(...kinds.map((kind) => ({ ...valid, kind }))),
      turns,
    );
    expect(observations.map(({ kind }) => kind)).toEqual(["strength", "improvement", null, null]);
  });

  it("links a priority to kept observations by position, not by the answer's IDs", () => {
    const invented = { ...improvement(1), quote: "never said" };
    const review = parsePriorities([invented, improvement(2), improvement(7)], [priority(7, 1)]);
    expect(review).toMatchObject({
      skippedCount: 1,
      priorities: [kept(1)],
      skippedPriorityCount: 0,
    });
  });

  it("does not fill up to three priorities", () => {
    const observations = [1, 2, 3, 4].map(improvement);
    expect(parsePriorities(observations, [priority(2)]).priorities).toEqual([kept(1)]);
    expect(parsePriorities(observations, []).priorities).toEqual([]);
  });

  it("keeps the first three usable priorities in the answer's order", () => {
    const review = parsePriorities(
      [1, 2, 3, 4].map(improvement),
      [priority(9), priority(4), priority(3), priority(2), priority(1)],
    );
    expect(review.priorities).toEqual([kept(3), kept(2), kept(1)]);
    expect(review.skippedPriorityCount).toBe(2);
  });

  it("uses each observation for one priority only", () => {
    const review = parsePriorities(
      [1, 2].map(improvement),
      [priority(1, 1), priority(1), priority(1, 2)],
    );
    expect(review.priorities).toEqual([kept(0), kept(1)]);
    expect(review.skippedPriorityCount).toBe(1);
  });

  it.each([
    ["a strength", [{ ...improvement(1), kind: "strength" }], priority(1)],
    ["an unmarked observation", [{ ...improvement(1), kind: undefined }], priority(1)],
    ["an invented quote", [{ ...improvement(1), quote: "never said" }, valid], priority(1)],
    ["an ambiguous ID", [improvement(1), improvement(1)], priority(1)],
    ["observations without IDs", [improvement(undefined)], priority(undefined)],
    ["nothing", [improvement(1)], priority()],
    ["a missing list", [improvement(1)], { ...priority(1), observations: undefined }],
    ["a valid observation but no reason", [improvement(1)], { ...priority(1), reason: " " }],
    ["a valid observation but no focus", [improvement(1)], { ...priority(1), focus: 5 }],
    ["a valid observation but a huge reason", [improvement(1)], { ...priority(1), reason: "x".repeat(501) }],
    ["a valid observation but a NUL", [improvement(1)], { ...priority(1), focus: "a\0" }],
  ])("drops a priority resting on %s and keeps the observations", (_name, observations, item) => {
    const review = parsePriorities(observations, [item]);
    expect(review.observations.length).toBeGreaterThan(0);
    expect(review).toMatchObject({ priorities: [], skippedPriorityCount: 1 });
  });

  it.each([[{ focus: "x" }], ["text"], [null]])(
    "keeps the observations when priorities are not a list",
    (priorities) => {
      expect(parsePriorities([improvement(1)], priorities)).toMatchObject({
        observations: [{ kind: "improvement" }],
        priorities: [],
      });
    },
  );

  describe("with earlier targets", () => {
    const use = { point: 1, result: "used", turn: 1, quote: "we not ready", note: "Good." };
    const parse = (extra: object, targetIds: (string | null)[] = ["t1", "t2"]) =>
      parseReviewAnswer(JSON.stringify({ observations: [1, 2].map(improvement), ...extra }), turns, targetIds);

    it("links a repeated priority by the number in the request, once per target", () => {
      const { priorities } = parse({
        priorities: [{ ...priority(1), point: 2 }, { ...priority(2), point: 2 }],
      });
      expect(priorities.map(({ repeatedTargetId }) => repeatedTargetId)).toEqual(["t2", null]);
    });

    it.each([0, 3, 1.5, "1", null])("treats a priority with unknown point %s as new", (point) => {
      const { priorities } = parse({ priorities: [{ ...priority(1), point }] });
      expect(priorities[0]!.repeatedTargetId).toBeNull();
    });

    it("does not link to a target that may not be used", () => {
      const review = parse({ priorities: [{ ...priority(1), point: 1 }], points: [use] }, [null]);
      expect(review.priorities[0]!.repeatedTargetId).toBeNull();
      expect(review.targetUses).toEqual([]);
    });

    it("keeps one quoted result for each target", () => {
      const { targetUses } = parse({ points: [use, { ...use, result: "missed" }] });
      expect(targetUses).toEqual([
        { targetId: "t1", result: "used", turn: 1, quote: "we not ready", note: "Good." },
      ]);
    });

    it.each([
      ["an invented quote", { ...use, quote: "never said" }],
      ["a partner turn", { ...use, turn: 0, quote: "What would you do?" }],
      ["an unknown result", { ...use, result: "maybe" }],
      ["an unknown point", { ...use, point: 9 }],
      ["no note", { ...use, note: "" }],
      ["a non-object", null],
    ])("ignores a use with %s", (_name, item) => {
      expect(parse({ points: [item] }).targetUses).toEqual([]);
    });
  });
});
