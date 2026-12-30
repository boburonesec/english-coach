import { describe, expect, it } from "vitest";
import {
  toLearningTargets,
  type EvidenceConversation,
  type TargetEvidence,
} from "../src/learner/learner-state";

const now = new Date("2026-12-30T12:00:00Z");
const conversation = (
  daysAgo: number,
  topicId = "a",
  source: EvidenceConversation["source"] = "live",
): EvidenceConversation => ({
  id: `${daysAgo}`,
  topicId,
  source,
  finalizedAt: new Date(now.getTime() - daysAgo * 24 * 60 * 60 * 1_000),
});
const needed = (daysAgo: number, ...practice: ("used" | "not_yet")[]) => ({
  conversation: conversation(daysAgo),
  practice,
});
const used = (daysAgo: number, topicId?: string, source?: EvidenceConversation["source"]) => ({
  conversation: conversation(daysAgo, topicId, source),
  result: "used" as const,
});
const missed = (daysAgo: number) => ({ ...used(daysAgo), result: "missed" as const });
const target = (evidence: Partial<TargetEvidence>, id = "t"): TargetEvidence => ({
  id,
  focus: id,
  needed: [],
  uses: [],
  ...evidence,
});
const status = (evidence: Partial<TargetEvidence>) =>
  toLearningTargets([target(evidence)], now)[0]!.status;

describe("toLearningTargets", () => {
  it.each<[string, Partial<TargetEvidence>, string]>([
    ["one problem", { needed: [needed(1)] }, "primary_focus"],
    ["failed practice", { needed: [needed(1, "not_yet")] }, "primary_focus"],
    ["successful practice", { needed: [needed(1, "not_yet", "used")] }, "strengthening"],
    ["one later use", { needed: [needed(5)], uses: [used(1)] }, "strengthening"],
    ["a new miss after success", { needed: [needed(5, "used")], uses: [used(3), missed(1)] }, "primary_focus"],
    ["three uses in one topic", { uses: [used(3), used(2), used(1)] }, "strengthening"],
    ["three uses across topics", { uses: [used(3), used(2), used(1, "b")] }, "stable"],
    [
      "three pasted uses across topics",
      { uses: [used(3, "a", "pasted"), used(2, "a", "pasted"), used(1, "b", "pasted")] },
      "strengthening",
    ],
    [
      "four pasted uses across topics",
      { uses: [4, 3, 2, 1].map((day) => used(day, day > 2 ? "a" : "b", "pasted")) },
      "stable",
    ],
    ["a problem that breaks the streak", { needed: [needed(2)], uses: [used(4), used(3), used(1, "b")] }, "strengthening"],
    ["reliable use long ago", { uses: [used(60), used(50), used(40, "b")] }, "maintenance"],
  ])("judges %s", (_name, evidence, expected) => {
    expect(status(evidence)).toBe(expected);
  });

  it("counts a conversation once, and a problem outweighs a use in it", () => {
    expect(toLearningTargets([target({ needed: [needed(1)], uses: [used(1)] })], now)).toMatchObject([
      { status: "primary_focus", neededCount: 1, usedCount: 0 },
    ]);
  });

  it("hides a target without remaining evidence", () => {
    expect(toLearningTargets([target({})], now)).toEqual([]);
  });

  it("recalls at most three, repeated problems first, and never a stable one", () => {
    const targets = toLearningTargets(
      [
        target({ needed: [needed(9)] }, "old"),
        target({ uses: [used(3), used(2), used(1, "b")] }, "stable"),
        target({ needed: [needed(1)] }, "recent"),
        target({ needed: [needed(2)] }, "earlier"),
        target({ needed: [needed(8), needed(7)] }, "repeated"),
      ],
      now,
    );
    expect(targets.filter(({ recall }) => recall).map(({ id }) => id)).toEqual([
      "repeated",
      "recent",
      "earlier",
    ]);
    expect(targets).toHaveLength(5);
  });

  it("keeps one recall place for a target that is due for maintenance", () => {
    const learning = [1, 2, 3].map((day) => target({ needed: [needed(day)] }, `${day}`));
    const due = target({ uses: [used(60), used(50), used(40, "b")] }, "due");
    const recalled = toLearningTargets([...learning, due], now).filter(({ recall }) => recall);
    expect(recalled.map(({ id }) => id)).toEqual(["1", "2", "due"]);
  });
});
