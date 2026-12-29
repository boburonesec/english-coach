import { afterEach, describe, expect, it, vi } from "vitest";
import {
  buildReviewPrompt,
  createAccessToken,
  importReview,
} from "../app/today/conversation-review";

const access = { conversationId: "conversation-id", accessToken: "a".repeat(64) };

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
});

describe("importReview", () => {
  it("sends the token in a header, not in the URL", async () => {
    const review = { observations: [], skippedCount: 0 };
    const fetchMock = vi.fn().mockResolvedValue(Response.json(review));
    vi.stubGlobal("fetch", fetchMock);

    await expect(importReview(access, "answer")).resolves.toEqual(review);
    const [url, options] = fetchMock.mock.calls[0]!;
    expect(url).not.toContain(access.accessToken);
    expect(options.headers.Authorization).toBe(`Bearer ${access.accessToken}`);
    expect(JSON.parse(options.body)).toEqual({ answer: "answer" });
  });

  it("passes on the server's explanation", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(Response.json({ message: "Not readable." }, { status: 422 })),
    );
    await expect(importReview(access, "answer")).rejects.toThrow("Not readable.");
  });

  it("gives a retryable message when the API cannot be reached", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));
    await expect(importReview(access, "answer")).rejects.toThrow("try again");
  });
});
