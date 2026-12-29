import { Injectable, type OnModuleDestroy } from "@nestjs/common";
import type { FinalizeConversationRequest } from "@english-coach/contracts";
import { PrismaPg } from "@prisma/adapter-pg";
import { Prisma, PrismaClient } from "../generated/prisma/client";

export class ConversationStorageNotConfiguredError extends Error {
  constructor() {
    super("DATABASE_URL is not configured.");
    this.name = "ConversationStorageNotConfiguredError";
  }
}

@Injectable()
export class ConversationRepository implements OnModuleDestroy {
  private client: PrismaClient | null = null;

  /** Stores a conversation once; a retry returns the record already stored. */
  async finalize(conversation: FinalizeConversationRequest): Promise<string> {
    const client = this.getClient();

    try {
      const created = await client.conversation.create({
        data: {
          providerSessionId: conversation.sessionId,
          topicId: conversation.topicId,
          turns: {
            createMany: {
              data: conversation.turns.map((turn, position) => ({ ...turn, position })),
            },
          },
        },
        select: { id: true },
      });
      return created.id;
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        const existing = await client.conversation.findUniqueOrThrow({
          where: { providerSessionId: conversation.sessionId },
          select: { id: true },
        });
        return existing.id;
      }
      throw error;
    }
  }

  async onModuleDestroy(): Promise<void> {
    await this.client?.$disconnect();
  }

  // Created on first use so topics and live conversations work without a database.
  private getClient(): PrismaClient {
    if (!this.client) {
      const connectionString = process.env.DATABASE_URL?.trim();
      if (!connectionString) {
        throw new ConversationStorageNotConfiguredError();
      }
      this.client = new PrismaClient({
        adapter: new PrismaPg({ connectionString, connectionTimeoutMillis: 5_000 }),
      });
    }
    return this.client;
  }
}
