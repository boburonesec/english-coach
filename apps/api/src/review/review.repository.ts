import { randomUUID } from "node:crypto";
import { Inject, Injectable } from "@nestjs/common";
import type { ImportReviewResponse } from "@english-coach/contracts";
import { accessibleConversation } from "../conversation/access-token";
import { DatabaseService } from "../database/database.service";
import type { ReviewedTurn } from "./review-answer";

export interface ReviewedConversation {
  learnerId: string | null;
  turns: ReviewedTurn[];
}

@Injectable()
export class ReviewRepository {
  constructor(@Inject(DatabaseService) private readonly database: DatabaseService) {}

  /** Returns null when the conversation is unknown or the token is wrong or expired. */
  findConversation(
    conversationId: string,
    accessToken: string,
  ): Promise<ReviewedConversation | null> {
    return this.database.getClient().conversation.findFirst({
      where: accessibleConversation(conversationId, accessToken),
      select: {
        learnerId: true,
        turns: {
          select: { position: true, speaker: true, text: true },
          orderBy: { position: "asc" },
        },
      },
    });
  }

  /** Returns which of these targets the learner owns and still works on. */
  async findActiveTargetIds(learnerId: string, ids: readonly string[]): Promise<Set<string>> {
    const targets = await this.database.getClient().learningTarget.findMany({
      where: { id: { in: [...ids] }, learnerId, retiredAt: null },
      select: { id: true },
    });
    return new Set(targets.map(({ id }) => id));
  }

  /** Replaces any earlier review with its priorities, so importing twice never mixes the two. */
  async save(
    conversationId: string,
    learnerId: string | null,
    rawAnswer: string,
    {
      observations,
      priorities,
      targetUses,
    }: Pick<ImportReviewResponse, "observations" | "priorities" | "targetUses">,
  ): Promise<void> {
    await this.database.getClient().$transaction(async (transaction) => {
      // Written first: its row lock makes concurrent imports wait for each other.
      await transaction.sessionReview.upsert({
        where: { conversationId },
        create: { conversationId, rawAnswer },
        update: { rawAnswer, importedAt: new Date() },
      });
      await transaction.reviewObservation.deleteMany({ where: { conversationId } });
      await transaction.coachingPriority.deleteMany({ where: { conversationId } });
      await transaction.targetUse.deleteMany({ where: { conversationId } });

      const targetIds = priorities.map(({ repeatedTargetId }) =>
        learnerId ? (repeatedTargetId ?? randomUUID()) : null,
      );
      if (learnerId) {
        await transaction.learningTarget.createMany({
          data: priorities.flatMap(({ focus, repeatedTargetId }, position) =>
            repeatedTargetId ? [] : [{ id: targetIds[position]!, learnerId, focus }],
          ),
        });
      }
      await transaction.coachingPriority.createMany({
        data: priorities.map(({ id, focus, reason }, position) => ({
          id,
          conversationId,
          position,
          focus,
          reason,
          targetId: targetIds[position],
        })),
      });
      await transaction.targetUse.createMany({
        data: targetUses.map(({ turn, ...use }) => ({
          ...use,
          conversationId,
          turnPosition: turn,
        })),
      });
      await transaction.reviewObservation.createMany({
        data: observations.map(({ turn, ...observation }, position) => {
          const priorityPosition = priorities.findIndex((priority) =>
            priority.observations.includes(position),
          );
          return {
            ...observation,
            conversationId,
            position,
            turnPosition: turn,
            priorityPosition: priorityPosition === -1 ? null : priorityPosition,
          };
        }),
      });
      if (learnerId) {
        // The replaced review may have been the only evidence for a target.
        await transaction.learningTarget.deleteMany({
          where: { learnerId, priorities: { none: {} }, uses: { none: {} } },
        });
      }
    });
  }

  /** Returns false when the token does not match or a newer review replaced the priority. */
  async setPriorityDismissed(
    conversationId: string,
    accessToken: string,
    priorityId: string,
    dismissed: boolean,
  ): Promise<boolean> {
    const { count } = await this.database.getClient().coachingPriority.updateMany({
      where: {
        id: priorityId,
        review: { conversation: accessibleConversation(conversationId, accessToken) },
      },
      data: { dismissedAt: dismissed ? new Date() : null },
    });
    return count > 0;
  }
}
