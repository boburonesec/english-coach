import { randomUUID } from "node:crypto";
import type { FinalizeConversationRequest } from "@english-coach/contracts";
import { PrismaPg } from "@prisma/adapter-pg";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { ConversationRepository } from "../src/conversation/conversation.repository";
import { PrismaClient } from "../src/generated/prisma/client";

const connectionString = process.env.TEST_DATABASE_URL;

describe.skipIf(!connectionString)("ConversationRepository with PostgreSQL", () => {
  const sessionId = `test_${randomUUID()}`;
  let repository: ConversationRepository;
  let database: PrismaClient;

  beforeAll(() => {
    vi.stubEnv("DATABASE_URL", connectionString);
    repository = new ConversationRepository();
    database = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
  });

  afterAll(async () => {
    await database.conversation.deleteMany({ where: { providerSessionId: sessionId } });
    await database.$disconnect();
    await repository.onModuleDestroy();
    vi.unstubAllEnvs();
  });

  it("stores ordered turns once, even when finalization is retried concurrently", async () => {
    const conversation: FinalizeConversationRequest = {
      sessionId,
      topicId: "release-or-delay",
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
    expect(stored[0]?.turns).toEqual(
      conversation.turns.map((turn, position) => ({
        ...turn,
        position,
        conversationId: ids[0],
      })),
    );
  });
});
