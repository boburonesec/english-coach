import { randomUUID } from "node:crypto";
import { Logger, type INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import request from "supertest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AppModule } from "../src/app.module";
import { PracticeRepository } from "../src/coaching/practice.repository";
import { LearnerRepository } from "../src/learner/learner.repository";

const token = "a".repeat(64);
const priorityId = randomUUID();
const attempt = { situation: "A late train", answer: "I am late.", result: "used", note: "Clear." };
const answer = JSON.stringify({ practice: [{ ...attempt, point: 1 }] });

describe("practice and learner routes", () => {
  let app: INestApplication;
  const findActivePriorityIds = vi.fn<PracticeRepository["findActivePriorityIds"]>();
  const save = vi.fn<PracticeRepository["save"]>();
  const findEvidence = vi.fn<LearnerRepository["findEvidence"]>();
  const setRetired = vi.fn<LearnerRepository["setRetired"]>();
  const conversationId = randomUUID();

  const put = (path: string, body: object, authorization = `Bearer ${token}`) =>
    request(app.getHttpServer()).put(path).set("Authorization", authorization).send(body);
  const practise = (body: object, authorization?: string) =>
    put(`/conversations/${conversationId}/practice`, body, authorization);

  beforeEach(async () => {
    findActivePriorityIds.mockReset().mockResolvedValue(new Set([priorityId]));
    save.mockReset().mockResolvedValue();
    findEvidence.mockReset().mockResolvedValue([]);
    setRetired.mockReset().mockResolvedValue(true);
    const testingModule = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(PracticeRepository)
      .useValue({ findActivePriorityIds, save })
      .overrideProvider(LearnerRepository)
      .useValue({ findEvidence, setRetired })
      .compile();
    app = testingModule.createNestApplication();
    await app.init();
  });

  afterEach(async () => {
    vi.restoreAllMocks();
    await app.close();
  });

  it("stores practice for the conversation's priorities", async () => {
    const response = await practise({ answer, priorityIds: [priorityId] }).expect(200);
    expect(response.body).toEqual({ attempts: [{ ...attempt, priorityId }], skippedCount: 0 });
    expect(save).toHaveBeenCalledExactlyOnceWith(conversationId, response.body.attempts);
  });

  it("refuses practice it cannot trust or read", async () => {
    await practise({ answer, priorityIds: [priorityId] }, "Bearer short").expect(404);
    await practise({ answer, priorityIds: "1" }).expect(400);
    await practise({ answer: " ", priorityIds: [] }).expect(400);
    await practise({ answer, priorityIds: [randomUUID()] }).expect(422);
    findActivePriorityIds.mockResolvedValue(null);
    await practise({ answer, priorityIds: [priorityId] }).expect(404);
    expect(save).not.toHaveBeenCalled();
  });

  it("returns the learner's targets only with a key", async () => {
    await request(app.getHttpServer()).get("/learner/targets").expect(401);
    expect(findEvidence).not.toHaveBeenCalled();
    const response = await request(app.getHttpServer())
      .get("/learner/targets")
      .set("Authorization", `Bearer ${token}`)
      .expect(200);
    expect(response.body).toEqual([]);
    expect(findEvidence).toHaveBeenCalledWith(token);
  });

  it("removes and restores a target", async () => {
    const id = randomUUID();
    await put(`/learner/targets/${id}`, { retired: true }).expect(200, { retired: true });
    expect(setRetired).toHaveBeenCalledWith(token, id, true);
    await put(`/learner/targets/${id}`, {}).expect(400);
    await put("/learner/targets/1", { retired: true }).expect(404);
    setRetired.mockResolvedValue(false);
    await put(`/learner/targets/${id}`, { retired: true }).expect(404);
  });

  it("reports storage failures without exposing or logging details", async () => {
    const log = vi.spyOn(Logger.prototype, "error").mockImplementation(() => undefined);
    save.mockRejectedValue(new Error("secret detail"));
    findEvidence.mockRejectedValue(new Error("secret detail"));
    const responses = [
      await practise({ answer, priorityIds: [priorityId] }).expect(503),
      await request(app.getHttpServer())
        .get("/learner/targets")
        .set("Authorization", `Bearer ${token}`)
        .expect(503),
    ];
    expect(JSON.stringify([responses.map(({ body }) => body), log.mock.calls])).not.toContain("secret");
  });
});
