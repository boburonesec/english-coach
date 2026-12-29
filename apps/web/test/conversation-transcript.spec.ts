import { describe, expect, it } from "vitest";
import {
  buildTranscriptTurns,
  hasLearnerSpeech,
  type TranscriptFragment,
} from "../app/today/conversation-transcript";

function fragment(
  speaker: TranscriptFragment["speaker"],
  delta: string,
  startMs: number,
  endMs: number,
): TranscriptFragment {
  return { speaker, delta, startMs, endMs };
}

describe("conversation transcript", () => {
  it("joins fragments into turns, including across a speaker's own pauses", () => {
    expect(
      buildTranscriptTurns([
        fragment("partner", "What do", 0, 400),
        fragment("partner", " you think?", 400, 900),
        fragment("learner", " I think", 2000, 2500),
        fragment("learner", " we should wait.", 6000, 7000),
        fragment("partner", " Why?", 8000, 8300),
      ]),
    ).toEqual([
      { speaker: "partner", text: "What do you think?", startMs: 0, endMs: 900 },
      { speaker: "learner", text: "I think we should wait.", startMs: 2000, endMs: 7000 },
      { speaker: "partner", text: "Why?", startMs: 8000, endMs: 8300 },
    ]);
  });

  it("orders learner speech that was transcribed late by when it was spoken", () => {
    const turns = buildTranscriptTurns([
      fragment("partner", "First question?", 0, 1000),
      fragment("partner", "Follow-up?", 5000, 6000),
      fragment("learner", "My answer.", 2000, 4000),
    ]);

    expect(turns.map((turn) => turn.text)).toEqual([
      "First question?",
      "My answer.",
      "Follow-up?",
    ]);
  });

  it("does not split continuous speech when the speakers overlap", () => {
    const turns = buildTranscriptTurns([
      fragment("learner", "I would del", 0, 1000),
      fragment("partner", "Mm-hm.", 900, 1100),
      fragment("learner", "ay the release.", 1000, 2000),
    ]);

    expect(turns.map((turn) => turn.text)).toEqual(["I would delay the release.", "Mm-hm."]);
  });

  it("drops blank turns and rounds timestamps", () => {
    expect(
      buildTranscriptTurns([
        fragment("learner", " ", 0, 10),
        fragment("partner", "Hello", 20.4, 30.6),
      ]),
    ).toEqual([{ speaker: "partner", text: "Hello", startMs: 20, endMs: 31 }]);
  });

  it("recognizes whether the learner spoke", () => {
    expect(hasLearnerSpeech(buildTranscriptTurns([fragment("partner", "Hi", 0, 1)]))).toBe(
      false,
    );
    expect(hasLearnerSpeech(buildTranscriptTurns([fragment("learner", "Hi", 0, 1)]))).toBe(
      true,
    );
  });
});
