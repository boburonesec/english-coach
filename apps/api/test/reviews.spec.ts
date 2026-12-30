import { randomUUID } from "node:crypto";
import { Logger, type INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import request from "supertest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AppModule } from "../src/app.module";
import { ReviewRepository } from "../src/review/review.repository";

const conversationId = randomUUID();
const learnerId = randomUUID();
const token = "a".repeat(64);
const observation = {
  category: "structure",
  kind: "improvement",
  turn: 0,
  quote: "I would wait",
  note: "Add a reason.",
};
const priority = { focus: "Give a reason", reason: "Your partner can follow your thinking." };
const answer = JSON.stringify({
  observations: [{ ...observation, id: 1 }],
  priorities: [{ ...priority, observations: [1] }],
});

describe("conversation reviews", () => {
  let app: INestApplication;
  const findConversation = vi.fn<ReviewRepository["findConversation"]>();
  const findActiveTargetIds = vi.fn<ReviewRepository["findActiveTargetIds"]>();
  const save = vi.fn<ReviewRepository["save"]>();

  const setPriorityDismissed = vi.fn<ReviewRepository["setPriorityDismissed"]>();

  const dismiss = (body: object, id: string = randomUUID(), authorization = `Bearer ${token}`) =>
    request(app.getHttpServer())
      .put(`/conversations/${conversationId}/review/priorities/${id}`)
      .set("Authorization", authorization)
      .send(body);

  const send = (body: object, id: string = conversationId, authorization = `Bearer ${token}`) =>
    request(app.getHttpServer())
      .put(`/conversations/${id}/review`)
      .set("Authorization", authorization)
      .send(body);

  beforeEach(async () => {
    findConversation
      .mockReset()
      .mockResolvedValue({
        learnerId,
        turns: [{ position: 0, speaker: "learner", text: "I would wait." }],
      });
    findActiveTargetIds.mockReset().mockResolvedValue(new Set());
    save.mockReset().mockResolvedValue();
    setPriorityDismissed.mockReset().mockResolvedValue(true);
    const testingModule = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(ReviewRepository)
      .useValue({ findConversation, findActiveTargetIds, save, setPriorityDismissed })
      .compile();
    app = testingModule.createNestApplication();
    await app.init();
  });

  afterEach(async () => {
    vi.restoreAllMocks();
    await app.close();
  });

  it("stores the pasted answer and returns its observations and priorities", async () => {
    const response = await send({ answer, targetIds: [] }).expect(200);

    expect(response.body).toEqual({
      observations: [observation],
      skippedCount: 0,
      priorities: [
        {
          ...priority,
          id: expect.any(String),
          observations: [0],
          dismissed: false,
          repeatedTargetId: null,
        },
      ],
      skippedPriorityCount: 0,
      targetUses: [],
    });
    expect(findConversation).toHaveBeenCalledWith(conversationId, token);
    expect(save).toHaveBeenCalledExactlyOnceWith(
      conversationId,
      learnerId,
      answer,
      response.body,
    );
  });

  it("refuses malformed credentials without touching storage", async () => {
    await send({ answer, targetIds: [] }, conversationId, "").expect(404);
    await send({ answer, targetIds: [] }, conversationId, "Bearer short").expect(404);
    await send({ answer, targetIds: [] }, "not-a-uuid").expect(404);
    expect(findConversation).not.toHaveBeenCalled();
  });

  it("refuses an unknown conversation or wrong token", async () => {
    findConversation.mockResolvedValue(null);
    await send({ answer, targetIds: [] }).expect(404);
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
    const response = await send({ answer: "You did great!", targetIds: [] }).expect(422);
    expect(response.body.message).toContain("Copy the AI's whole answer");
    expect(save).not.toHaveBeenCalled();
  });

  it("reports a storage failure without exposing or logging its details", async () => {
    const log = vi.spyOn(Logger.prototype, "error").mockImplementation(() => undefined);
    save.mockRejectedValue(new Error("secret database detail"));

    const response = await send({ answer, targetIds: [] }).expect(503);
    expect(JSON.stringify([response.body, log.mock.calls])).not.toContain("secret");
  });

  it("uses only targets that the learner owns, keeping the request's numbering", async () => {
    const [foreign, owned] = [randomUUID(), randomUUID()];
    findActiveTargetIds.mockResolvedValue(new Set([owned]));
    const point = { result: "used", turn: 0, quote: "I would wait", note: "Good." };
    const response = await send({
      answer: JSON.stringify({
        observations: [observation],
        points: [{ ...point, point: 1 }, { ...point, point: 2 }],
      }),
      targetIds: [foreign, owned],
    }).expect(200);

    expect(findActiveTargetIds).toHaveBeenCalledWith(learnerId, [foreign, owned]);
    expect(response.body.targetUses).toEqual([{ ...point, targetId: owned }]);
  });

  it("rejects an unusable list of targets", async () => {
    await send({ answer }).expect(400);
    await send({ answer, targetIds: ["1"] }).expect(400);
    expect(save).not.toHaveBeenCalled();
  });

  it("gives every import new priority IDs", async () => {
    const first = await send({ answer, targetIds: [] }).expect(200);
    const second = await send({ answer, targetIds: [] }).expect(200);
    expect(second.body.priorities[0].id).not.toBe(first.body.priorities[0].id);
  });

  it.each([true, false])("sets a priority's dismissed state to %s", async (dismissed) => {
    const id = randomUUID();
    const response = await dismiss({ dismissed }, id).expect(200);
    expect(response.body).toEqual({ dismissed });
    expect(setPriorityDismissed).toHaveBeenCalledExactlyOnceWith(conversationId, token, id, dismissed);
  });

  it("refuses an unusable dismissal without touching storage", async () => {
    await dismiss({}).expect(400);
    await dismiss({ dismissed: "true" }).expect(400);
    await dismiss({ dismissed: true }, "0").expect(404);
    await dismiss({ dismissed: true }, randomUUID(), "Bearer short").expect(404);
    expect(setPriorityDismissed).not.toHaveBeenCalled();
  });

  it("explains that a replaced priority can no longer be changed", async () => {
    setPriorityDismissed.mockResolvedValue(false);
    const response = await dismiss({ dismissed: true }).expect(404);
    expect(response.body.message).toContain("newer review");
  });

  it("reports a failed dismissal without exposing or logging its details", async () => {
    const log = vi.spyOn(Logger.prototype, "error").mockImplementation(() => undefined);
    setPriorityDismissed.mockRejectedValue(new Error("secret database detail"));
    const response = await dismiss({ dismissed: true }).expect(503);
    expect(JSON.stringify([response.body, log.mock.calls])).not.toContain("secret");
  });
});
