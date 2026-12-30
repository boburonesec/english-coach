import type { LearningTarget } from "@english-coach/contracts";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  buildReviewPrompt,
  createAccessToken,
  importReview,
  setPriorityDismissed,
} from "../app/today/conversation-review";

const access = { conversationId: "conversation-id", accessToken: "a".repeat(64) };
const target: LearningTarget = {
  id: "target-id",
  focus: "Give your main point first",
  status: "primary_focus",
  neededCount: 1,
  usedCount: 0,
  recall: true,
};

afterEach(() => vi.unstubAllGlobals());

describe("createAccessToken", () => {
  it("creates a different 256-bit token each time", () => {
    const token = createAccessToken();
    expect(token).toMatch(/^[0-9a-f]{64}$/);
    expect(createAccessToken()).not.toBe(token);
  });
});

describe("buildReviewPrompt", () => {
  it("numbers turns by their saved position", () => {
    const prompt = buildReviewPrompt("Release or delay", [
      { speaker: "partner", text: "What would you do?", startMs: 0, endMs: 900 },
      { speaker: "learner", text: "I would wait.", startMs: 1500, endMs: 2500 },
    ]);
    expect(prompt).toContain("Topic: Release or delay");
    expect(prompt).toContain("[0] PARTNER: What would you do?\n[1] LEARNER: I would wait.");
  });

  it("asks for marked observations and at most three priorities based on them", () => {
    const prompt = buildReviewPrompt(null, []);
    expect(prompt).toContain('"kind" is one of: strength, improvement');
    expect(prompt).toContain("Choose 1 to 3 things");

    const shape = JSON.parse(/```json\n([\s\S]*?)\n```/.exec(prompt)![1]!);
    expect(shape.priorities[0].observations).toEqual([shape.observations[0].id]);
  });

  it("asks about earlier targets only when there are some", () => {
    expect(buildReviewPrompt(null, [])).not.toContain("Earlier learning points");
    const prompt = buildReviewPrompt(null, [], [target, { ...target, focus: "Ask back" }]);
    expect(prompt).toContain("1. Give your main point first\n2. Ask back");
  });
});

describe("importReview", () => {
  it("sends the token in a header, not in the URL", async () => {
    const review = { observations: [], skippedCount: 0, priorities: [], skippedPriorityCount: 0, targetUses: [] };
    const fetchMock = vi.fn().mockResolvedValue(Response.json(review));
    vi.stubGlobal("fetch", fetchMock);

    await expect(importReview(access, "answer", [target])).resolves.toEqual(review);
    const [url, options] = fetchMock.mock.calls[0]!;
    expect(url).not.toContain(access.accessToken);
    expect(options.headers.Authorization).toBe(`Bearer ${access.accessToken}`);
    expect(JSON.parse(options.body)).toEqual({ answer: "answer", targetIds: ["target-id"] });
  });

  it("passes on the server's explanation", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(Response.json({ message: "Not readable." }, { status: 422 })),
    );
    await expect(importReview(access, "answer", [])).rejects.toThrow("Not readable.");
  });

  it("gives a retryable message when the API cannot be reached", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));
    await expect(importReview(access, "answer", [])).rejects.toThrow("try again");
  });
});

describe("setPriorityDismissed", () => {
  it("changes only the given priority", async () => {
    const fetchMock = vi.fn().mockResolvedValue(Response.json({ dismissed: true }));
    vi.stubGlobal("fetch", fetchMock);

    await expect(setPriorityDismissed(access, "priority-id", true)).resolves.toEqual({
      dismissed: true,
    });
    const [url, options] = fetchMock.mock.calls[0]!;
    expect(url).toMatch(/\/conversations\/conversation-id\/review\/priorities\/priority-id$/);
    expect(options.headers.Authorization).toBe(`Bearer ${access.accessToken}`);
    expect(JSON.parse(options.body)).toEqual({ dismissed: true });
  });

  it("explains a failure in its own words", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));
    await expect(setPriorityDismissed(access, "priority-id", true)).rejects.toThrow(
      "Your choice could not be saved.",
    );
  });
});
