import { Inject, Injectable } from "@nestjs/common";
import type { ReviewObservation } from "@english-coach/contracts";
import { hashAccessToken } from "../conversation/access-token";
import { DatabaseService } from "../database/database.service";
import type { ReviewedTurn } from "./review-answer";

const ACCESS_TOKEN_LIFETIME_MS = 24 * 60 * 60 * 1_000;

@Injectable()
export class ReviewRepository {
  constructor(@Inject(DatabaseService) private readonly database: DatabaseService) {}

  /** Returns null when the conversation is unknown or the token is wrong or expired. */
  async findTurns(conversationId: string, accessToken: string): Promise<ReviewedTurn[] | null> {
    const conversation = await this.database.getClient().conversation.findFirst({
      where: {
        id: conversationId,
        accessTokenHash: hashAccessToken(accessToken),
        finalizedAt: { gt: new Date(Date.now() - ACCESS_TOKEN_LIFETIME_MS) },
      },
      select: {
        turns: {
          select: { position: true, speaker: true, text: true },
          orderBy: { position: "asc" },
        },
      },
    });
    return conversation?.turns ?? null;
  }

  /** Replaces any earlier review, so importing twice never duplicates observations. */
  async save(
    conversationId: string,
    rawAnswer: string,
    observations: readonly ReviewObservation[],
  ): Promise<void> {
    await this.database.getClient().$transaction(async (transaction) => {
      // Written first: its row lock makes concurrent imports wait for each other.
      await transaction.sessionReview.upsert({
        where: { conversationId },
        create: { conversationId, rawAnswer },
        update: { rawAnswer, importedAt: new Date() },
      });
      await transaction.reviewObservation.deleteMany({ where: { conversationId } });
      await transaction.reviewObservation.createMany({
        data: observations.map(({ turn, ...observation }, position) => ({
          ...observation,
          conversationId,
          position,
          turnPosition: turn,
        })),
      });
    });
  }
}
