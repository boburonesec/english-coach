import { Inject, Injectable } from "@nestjs/common";
import type { PracticeAttempt } from "@english-coach/contracts";
import { accessibleConversation } from "../conversation/access-token";
import { DatabaseService } from "../database/database.service";

@Injectable()
export class PracticeRepository {
  constructor(@Inject(DatabaseService) private readonly database: DatabaseService) {}

  /** Returns the priorities to practise, or null when the conversation cannot be opened. */
  async findActivePriorityIds(
    conversationId: string,
    accessToken: string,
  ): Promise<Set<string> | null> {
    const conversation = await this.database.getClient().conversation.findFirst({
      where: accessibleConversation(conversationId, accessToken),
      select: {
        review: {
          select: { priorities: { where: { dismissedAt: null }, select: { id: true } } },
        },
      },
    });
    return conversation && new Set(conversation.review?.priorities.map(({ id }) => id));
  }

  /** Replaces the conversation's earlier practice, so pasting twice never counts twice. */
  async save(conversationId: string, attempts: readonly PracticeAttempt[]): Promise<void> {
    await this.database.getClient().$transaction(async (transaction) => {
      // The same row lock as a review import, so the priorities cannot change underneath.
      await transaction.$queryRaw`
        SELECT 1 FROM session_reviews WHERE conversation_id = ${conversationId}::uuid FOR UPDATE`;
      await transaction.practiceAttempt.deleteMany({ where: { priority: { conversationId } } });
      await transaction.practiceAttempt.createMany({
        data: attempts.map((attempt, position) => ({ ...attempt, position })),
      });
    });
  }
}
