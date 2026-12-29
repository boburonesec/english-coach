import { randomUUID } from "node:crypto";
import type { FinalizeConversationRequest } from "@english-coach/contracts";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { ConversationRepository } from "../src/conversation/conversation.repository";
import { DatabaseService } from "../src/database/database.service";
import type { PrismaClient } from "../src/generated/prisma/client";

const connectionString = process.env.TEST_DATABASE_URL;

describe.skipIf(!connectionString)("ConversationRepository with PostgreSQL", () => {
  const sessionId = `test_${randomUUID()}`;
  const databaseService = new DatabaseService();
  let repository: ConversationRepository;
  let database: PrismaClient;

  beforeAll(() => {
    vi.stubEnv("DATABASE_URL", connectionString);
    repository = new ConversationRepository(databaseService);
    database = databaseService.getClient();
  });

  afterAll(async () => {
    await database.conversation.deleteMany({ where: { providerSessionId: { startsWith: sessionId } } });
    await databaseService.onModuleDestroy();
    vi.unstubAllEnvs();
  });

  it("stores ordered turns once, even when finalization is retried concurrently", async () => {
    const conversation: FinalizeConversationRequest = {
      source: "live",
      sessionId,
      topicId: "release-or-delay",
      accessToken: "a".repeat(64),
      turns: [
        { speaker: "partner", text: "What would you do?", startMs: 0, endMs: 900 },
        { speaker: "learner", text: "I’d wait — “maybe”.", startMs: 1500, endMs: 2500 },
      ],
    };

    const ids = await Promise.all([
      repository.finalize(conversation),
      repository.finalize(conversation),
    ]);
    const retriedId = await repository.finalize({
      ...conversation,
      turns: conversation.turns.slice(1),
    });

    expect(new Set([...ids, retriedId]).size).toBe(1);
    const stored = await database.conversation.findMany({
      where: { providerSessionId: sessionId },
      include: { turns: { orderBy: { position: "asc" } } },
    });
    expect(stored).toHaveLength(1);
    expect(stored[0]?.accessTokenHash).toMatch(/^[0-9a-f]{64}$/);
    expect(stored[0]?.accessTokenHash).not.toBe(conversation.accessToken);
    expect(stored[0]?.turns).toEqual(
      conversation.turns.map((turn, position) => ({
        ...turn,
        position,
        conversationId: ids[0],
      })),
    );
  });

  it("stores a pasted conversation as such, without timing", async () => {
    const id = await repository.finalize({
      source: "pasted",
      sessionId: `${sessionId}_pasted`,
      topicId: "release-or-delay",
      accessToken: "a".repeat(64),
      turns: [{ speaker: "learner", text: "I would wait.", startMs: null, endMs: null }],
    });
    const stored = await database.conversation.findUniqueOrThrow({
      where: { id },
      include: { turns: true },
    });
    expect(stored.source).toBe("pasted");
    expect(stored.turns[0]).toMatchObject({ startMs: null, endMs: null });
  });
});
