import { randomUUID } from "node:crypto";
import type { ReviewObservation } from "@english-coach/contracts";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { ConversationRepository } from "../src/conversation/conversation.repository";
import { DatabaseService } from "../src/database/database.service";
import { ReviewRepository } from "../src/review/review.repository";

const connectionString = process.env.TEST_DATABASE_URL;

describe.skipIf(!connectionString)("ReviewRepository with PostgreSQL", () => {
  const sessionId = `test_${randomUUID()}`;
  const accessToken = "a".repeat(64);
  const database = new DatabaseService();
  const repository = new ReviewRepository(database);
  let conversationId: string;

  beforeAll(async () => {
    vi.stubEnv("DATABASE_URL", connectionString);
    conversationId = await new ConversationRepository(database).finalize({
      source: "live",
      sessionId,
      topicId: "release-or-delay",
      accessToken,
      turns: [
        { speaker: "partner", text: "What would you do?", startMs: 0, endMs: 900 },
        { speaker: "learner", text: "I would wait.", startMs: 1500, endMs: 2500 },
      ],
    });
  });

  afterAll(async () => {
    await database.getClient().conversation.deleteMany({ where: { providerSessionId: sessionId } });
    await database.onModuleDestroy();
    vi.unstubAllEnvs();
  });

  it("opens a conversation only with its own, unexpired token", async () => {
    expect(await repository.findTurns(conversationId, accessToken)).toHaveLength(2);
    expect(await repository.findTurns(conversationId, "b".repeat(64))).toBeNull();
    expect(await repository.findTurns(randomUUID(), accessToken)).toBeNull();

    const where = { id: conversationId };
    const client = database.getClient();
    const { finalizedAt } = await client.conversation.findUniqueOrThrow({ where });
    await client.conversation.update({
      where,
      data: { finalizedAt: new Date(Date.now() - 25 * 60 * 60 * 1_000) },
    });
    expect(await repository.findTurns(conversationId, accessToken)).toBeNull();
    await client.conversation.update({ where, data: { finalizedAt } });
  });

  it("keeps one complete review when answers are imported concurrently", async () => {
    const review = (note: string, count: number): ReviewObservation[] =>
      Array.from({ length: count }, () => ({
        category: "clarity",
        turn: 1,
        quote: "I would wait",
        note,
      }));

    await Promise.all([
      repository.save(conversationId, "first", review("first", 3)),
      repository.save(conversationId, "second", review("second", 2)),
      repository.save(conversationId, "third", review("third", 4)),
    ]);

    const stored = await database.getClient().sessionReview.findMany({
      where: { conversationId },
      include: { observations: true },
    });
    expect(stored).toHaveLength(1);
    const { rawAnswer, observations } = stored[0]!;
    expect(observations).toHaveLength({ first: 3, second: 2, third: 4 }[rawAnswer]!);
    expect(observations.every(({ note, turnPosition }) => note === rawAnswer && turnPosition === 1)).toBe(true);
  });
});
