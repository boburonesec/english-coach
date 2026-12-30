import { Inject, Injectable } from "@nestjs/common";
import type { FinalizeConversationRequest } from "@english-coach/contracts";
import { DatabaseService } from "../database/database.service";
import { Prisma } from "../generated/prisma/client";
import { hashAccessToken } from "./access-token";

@Injectable()
export class ConversationRepository {
  constructor(@Inject(DatabaseService) private readonly database: DatabaseService) {}

  /** Stores a conversation once; a retry returns the record already stored. */
  async finalize(conversation: FinalizeConversationRequest): Promise<string> {
    const client = this.database.getClient();
    const keyHash = hashAccessToken(conversation.learnerKey);
    // Unlike an upsert, this cannot fail when two first conversations are saved at once.
    await client.learner.createMany({ data: { keyHash }, skipDuplicates: true });

    try {
      const created = await client.conversation.create({
        data: {
          source: conversation.source,
          providerSessionId: conversation.sessionId,
          topicId: conversation.topicId,
          accessTokenHash: hashAccessToken(conversation.accessToken),
          learner: { connect: { keyHash } },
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
}
