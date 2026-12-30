import { randomBytes, randomUUID } from "node:crypto";
import type { ImportReviewResponse } from "@english-coach/contracts";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { hashAccessToken } from "../src/conversation/access-token";
import { ConversationRepository } from "../src/conversation/conversation.repository";
import { DatabaseService } from "../src/database/database.service";
import { ReviewRepository } from "../src/review/review.repository";

const connectionString = process.env.TEST_DATABASE_URL;

describe.skipIf(!connectionString)("ReviewRepository with PostgreSQL", () => {
  const sessionId = `test_${randomUUID()}`;
  const accessToken = "a".repeat(64);
  const database = new DatabaseService();
  const repository = new ReviewRepository(database);
  const learnerKey = randomBytes(32).toString("hex");
  let conversationId: string;
  let learnerId: string;

  beforeAll(async () => {
    vi.stubEnv("DATABASE_URL", connectionString);
    conversationId = await new ConversationRepository(database).finalize({
      source: "live",
      sessionId,
      topicId: "release-or-delay",
      accessToken,
      learnerKey,
      turns: [
        { speaker: "partner", text: "What would you do?", startMs: 0, endMs: 900 },
        { speaker: "learner", text: "I would wait.", startMs: 1500, endMs: 2500 },
      ],
    });
    const learner = await database.getClient().learner.findUniqueOrThrow({
      where: { keyHash: hashAccessToken(learnerKey) },
    });
    learnerId = learner.id;
  });

  afterAll(async () => {
    await database.getClient().learner.deleteMany({ where: { id: learnerId } });
    await database.onModuleDestroy();
    vi.unstubAllEnvs();
  });

  it("opens a conversation only with its own, unexpired token", async () => {
    expect(await repository.findConversation(conversationId, accessToken)).toMatchObject({
      learnerId,
      turns: [{ position: 0 }, { position: 1 }],
    });
    expect(await repository.findConversation(conversationId, "b".repeat(64))).toBeNull();
    expect(await repository.findConversation(randomUUID(), accessToken)).toBeNull();

    const where = { id: conversationId };
    const client = database.getClient();
    const { finalizedAt } = await client.conversation.findUniqueOrThrow({ where });
    await client.conversation.update({
      where,
      data: { finalizedAt: new Date(Date.now() - 25 * 60 * 60 * 1_000) },
    });
    expect(await repository.findConversation(conversationId, accessToken)).toBeNull();
    await client.conversation.update({ where, data: { finalizedAt } });
  });

  // The first observation stays out of the priority.
  const review = (
    note: string,
    count: number,
  ): Pick<ImportReviewResponse, "observations" | "priorities" | "targetUses"> => ({
    targetUses: [],
    observations: Array.from({ length: count }, () => ({
      category: "clarity",
      kind: "improvement",
      turn: 1,
      quote: "I would wait",
      note,
    })),
    priorities: [
      {
        id: randomUUID(),
        focus: note,
        reason: "It helps.",
        observations: Array.from({ length: count - 1 }, (_, index) => index + 1),
        dismissed: false,
        repeatedTargetId: null,
      },
    ],
  });

  it("keeps one complete review when answers are imported concurrently", async () => {

    await Promise.all([
      repository.save(conversationId, learnerId, "first", review("first", 3)),
      repository.save(conversationId, learnerId, "second", review("second", 2)),
      repository.save(conversationId, learnerId, "third", review("third", 4)),
    ]);

    const stored = await database.getClient().sessionReview.findMany({
      where: { conversationId },
      include: { observations: true, priorities: { include: { observations: true } } },
    });
    expect(stored).toHaveLength(1);
    const { rawAnswer, observations, priorities } = stored[0]!;
    expect(observations).toHaveLength({ first: 3, second: 2, third: 4 }[rawAnswer]!);
    expect(observations.every(({ note, turnPosition }) => note === rawAnswer && turnPosition === 1)).toBe(true);
    expect(priorities).toMatchObject([{ focus: rawAnswer, dismissedAt: null }]);
    expect(priorities[0]!.observations.map(({ position }) => position).sort()).toEqual(
      Array.from({ length: observations.length - 1 }, (_, index) => index + 1),
    );
  });

  it("dismisses a priority with the right token, and a new review replaces the choice", async () => {
    const readPriorities = () =>
      database.getClient().coachingPriority.findMany({ where: { conversationId } });
    const first = review("first", 2);
    const { id } = first.priorities[0]!;
    await repository.save(conversationId, learnerId, "first", first);

    expect(
      await repository.setPriorityDismissed(conversationId, "b".repeat(64), id, true),
    ).toBe(false);
    expect(await repository.setPriorityDismissed(randomUUID(), accessToken, id, true)).toBe(false);
    expect((await readPriorities())[0]!.dismissedAt).toBeNull();

    expect(await repository.setPriorityDismissed(conversationId, accessToken, id, true)).toBe(true);
    expect((await readPriorities())[0]!.dismissedAt).toBeInstanceOf(Date);
    expect(await repository.setPriorityDismissed(conversationId, accessToken, id, false)).toBe(true);
    expect((await readPriorities())[0]!.dismissedAt).toBeNull();

    await repository.setPriorityDismissed(conversationId, accessToken, id, true);
    await repository.save(conversationId, learnerId, "second", review("second", 2));
    expect(await repository.setPriorityDismissed(conversationId, accessToken, id, true)).toBe(false);
    expect(await readPriorities()).toMatchObject([{ focus: "second", dismissedAt: null }]);

    await repository.save(conversationId, learnerId, "third", { ...review("third", 2), priorities: [] });
    expect(await readPriorities()).toEqual([]);
  });
});
