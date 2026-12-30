import type { CoachingPriority, ReviewObservation } from "@english-coach/contracts";
import { describe, expect, it } from "vitest";
import { buildPracticePrompt } from "../app/today/conversation-practice";

const observation: ReviewObservation = {
  category: "structure",
  kind: "improvement",
  turn: 1,
  quote: "maybe we wait",
  note: "Start with it.",
};
const priority = (focus: string, dismissed = false): CoachingPriority => ({
  id: focus,
  focus,
  reason: "It is easier to follow.",
  observations: [0],
  dismissed,
  repeatedTargetId: null,
});

describe("buildPracticePrompt", () => {
  it("leaves out a dismissed priority without renumbering the others", () => {
    const prompt = buildPracticePrompt([priority("First", true), priority("Second")], [observation]);
    expect(prompt).not.toContain("First\n");
    expect(prompt).toContain("Point 2: Second");
    expect(prompt).toContain('I said: "maybe we wait"');
  });

  it("asks the learner to produce language before seeing an answer", () => {
    expect(buildPracticePrompt([priority("First")], [observation])).toContain(
      "Do not show me a model answer before I try",
    );
  });
});
