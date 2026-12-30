import type { ConversationTopic } from "@english-coach/contracts";
import { describe, expect, it } from "vitest";
import {
  buildConversationPrompt,
  parsePastedConversation,
} from "../app/today/external-conversation";

const read = (text: string) =>
  parsePastedConversation(text).map((turn) => `${turn.speaker}: ${turn.text}`);
const expected = ["partner: What would you do?", "learner: I would wait."];

describe("buildConversationPrompt", () => {
  const topic: ConversationTopic = {
    id: "release-or-delay",
    category: "work",
    title: "Release or delay?",
    context: "A release is due.",
    openingQuestion: "What would you recommend?",
  };
  const prompt = buildConversationPrompt(topic);

  it("carries the topic", () => {
    expect(prompt).toContain("A release is due.");
    expect(prompt).toContain("What would you recommend?");
  });

  it("creates chances to reuse earlier targets, but only when there are some", () => {
    expect(prompt).not.toContain("earlier conversations");
    const withTargets = buildConversationPrompt(topic, [
      {
        id: "target-id",
        focus: "Ask a question back",
        status: "strengthening",
        neededCount: 1,
        usedCount: 0,
        recall: true,
      },
    ]);
    expect(withTargets).toContain("- Ask a question back");
    expect(withTargets).toContain("Do not mention them");
  });

  it("is not mistaken for a conversation when pasted back", () => {
    expect(() => parsePastedConversation(prompt)).toThrow("could not find your turns");
  });
});

describe("parsePastedConversation", () => {
  it.each([
    ["the requested labels", "PARTNER: What would you do?\nLEARNER: I would wait."],
    ["bold labels", "**Partner:** What would you do?\n\n**Learner**: I would wait."],
    [
      "a code block inside a chat page",
      "You said:\nfinish the conversation\nChatGPT said:\nHere it is:\n```text\nPARTNER: What would you do?\nLEARNER: I would wait.\n```\nWell done!",
    ],
    ["a copied chat page", "ChatGPT said:\nWhat would you do?\nYou said:\nI would wait."],
  ])("reads %s", (_name, text) => {
    expect(read(text)).toEqual(expected);
  });

  it("keeps the learner's mistakes and line breaks, without inventing timing", () => {
    expect(parsePastedConversation("LEARNER: we not ready\nso: we wait")).toEqual([
      { speaker: "learner", text: "we not ready\nso: we wait", startMs: null, endMs: null },
    ]);
  });

  it.each([
    ["unlabelled text", "I would wait."],
    ["partner turns only", "PARTNER: What would you do?"],
    ["an empty learner turn", "PARTNER: Hello\nLEARNER:"],
  ])("rejects %s", (_name, text) => {
    expect(() => parsePastedConversation(text)).toThrow("could not find your turns");
  });

  it("rejects a conversation the API would refuse for its length", () => {
    expect(() => parsePastedConversation(`LEARNER: ${"a".repeat(20_001)}`)).toThrow("too long");
  });
});
