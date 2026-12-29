import { randomUUID } from "node:crypto";
import { Logger, type INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import request from "supertest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AppModule } from "../src/app.module";
import { ReviewRepository } from "../src/review/review.repository";

const conversationId = randomUUID();
const token = "a".repeat(64);
const observation = { category: "clarity", turn: 0, quote: "I would wait", note: "Clear position." };
const answer = JSON.stringify({ observations: [observation] });

describe("PUT /conversations/:id/review", () => {
  let app: INestApplication;
  const findTurns = vi.fn<ReviewRepository["findTurns"]>();
  const save = vi.fn<ReviewRepository["save"]>();

  const send = (body: object, id: string = conversationId, authorization = `Bearer ${token}`) =>
    request(app.getHttpServer())
      .put(`/conversations/${id}/review`)
      .set("Authorization", authorization)
      .send(body);

  beforeEach(async () => {
    findTurns
      .mockReset()
      .mockResolvedValue([{ position: 0, speaker: "learner", text: "I would wait." }]);
    save.mockReset().mockResolvedValue();
    const testingModule = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(ReviewRepository)
      .useValue({ findTurns, save })
      .compile();
    app = testingModule.createNestApplication();
    await app.init();
  });

  afterEach(async () => {
    vi.restoreAllMocks();
    await app.close();
  });

  it("stores the pasted answer and returns its observations", async () => {
    const response = await send({ answer }).expect(200);

    expect(response.body).toEqual({ observations: [observation], skippedCount: 0 });
    expect(findTurns).toHaveBeenCalledWith(conversationId, token);
    expect(save).toHaveBeenCalledExactlyOnceWith(conversationId, answer, [observation]);
  });

  it("refuses malformed credentials without touching storage", async () => {
    await send({ answer }, conversationId, "").expect(404);
    await send({ answer }, conversationId, "Bearer short").expect(404);
    await send({ answer }, "not-a-uuid").expect(404);
    expect(findTurns).not.toHaveBeenCalled();
  });

  it("refuses an unknown conversation or wrong token", async () => {
    findTurns.mockResolvedValue(null);
    await send({ answer }).expect(404);
    expect(save).not.toHaveBeenCalled();
  });

  it.each([{}, { answer: " " }, { answer: 1 }, { answer: "x".repeat(100_001) }])(
    "rejects an unusable body",
    async (body) => {
      await send(body).expect(400);
      expect(save).not.toHaveBeenCalled();
    },
  );

  it("explains an answer it cannot read and stores nothing", async () => {
    const response = await send({ answer: "You did great!" }).expect(422);
    expect(response.body.message).toContain("Copy the AI's whole answer");
    expect(save).not.toHaveBeenCalled();
  });

  it("reports a storage failure without exposing or logging its details", async () => {
    const log = vi.spyOn(Logger.prototype, "error").mockImplementation(() => undefined);
    save.mockRejectedValue(new Error("secret database detail"));

    const response = await send({ answer }).expect(503);
    expect(JSON.stringify([response.body, log.mock.calls])).not.toContain("secret");
  });
});
