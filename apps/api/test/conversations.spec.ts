import { Logger, type INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import request from "supertest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AppModule } from "../src/app.module";
import { ConversationRepository } from "../src/conversation/conversation.repository";

const conversation = {
  sessionId: "live_123",
  topicId: "release-or-delay",
  turns: [
    { speaker: "partner", text: "What would you do?", startMs: 0, endMs: 900 },
    { speaker: "learner", text: "I would wait.", startMs: 1500, endMs: 2500 },
  ],
};

describe("POST /conversations", () => {
  let app: INestApplication;
  const finalize = vi.fn<ConversationRepository["finalize"]>();

  beforeEach(async () => {
    finalize.mockReset().mockResolvedValue("conversation-id");
    const testingModule = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(ConversationRepository)
      .useValue({ finalize })
      .compile();
    app = testingModule.createNestApplication();
    await app.init();
  });

  afterEach(async () => {
    vi.restoreAllMocks();
    await app.close();
  });

  it("stores a validated transcript without unknown fields", async () => {
    const response = await request(app.getHttpServer())
      .post("/conversations")
      .send({ ...conversation, extra: "ignored" })
      .expect(201);

    expect(response.body).toEqual({ conversationId: "conversation-id" });
    expect(finalize).toHaveBeenCalledExactlyOnceWith(conversation);
  });

  it.each([
    ["missing session", { ...conversation, sessionId: " " }],
    ["missing turns", { ...conversation, turns: undefined }],
    ["no learner speech", { ...conversation, turns: conversation.turns.slice(0, 1) }],
    ["unknown speaker", { ...conversation, turns: [{ ...conversation.turns[1], speaker: "x" }] }],
    ["blank text", { ...conversation, turns: [{ ...conversation.turns[1], text: " " }] }],
    ["reversed times", { ...conversation, turns: [{ ...conversation.turns[1], endMs: 1 }] }],
    ["non-object turn", { ...conversation, turns: [null] }],
  ])("rejects an invalid transcript: %s", async (_name, body) => {
    await request(app.getHttpServer()).post("/conversations").send(body).expect(400);
    expect(finalize).not.toHaveBeenCalled();
  });

  it("rejects an unknown topic", async () => {
    await request(app.getHttpServer())
      .post("/conversations")
      .send({ ...conversation, topicId: "unknown" })
      .expect(404);
    expect(finalize).not.toHaveBeenCalled();
  });

  it("reports a storage failure without exposing or logging its details", async () => {
    const log = vi.spyOn(Logger.prototype, "error").mockImplementation(() => undefined);
    finalize.mockRejectedValue(new Error("secret database detail"));

    const response = await request(app.getHttpServer())
      .post("/conversations")
      .send(conversation)
      .expect(503);

    expect(response.body.message).toBe("The conversation could not be saved.");
    expect(JSON.stringify([response.body, log.mock.calls])).not.toContain("secret");
  });
});
