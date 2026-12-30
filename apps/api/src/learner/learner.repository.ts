import { Inject, Injectable } from "@nestjs/common";
import { hashAccessToken } from "../conversation/access-token";
import { DatabaseService } from "../database/database.service";
import type { TargetEvidence } from "./learner-state";

const conversation = { select: { id: true, topicId: true, source: true, finalizedAt: true } };

@Injectable()
export class LearnerRepository {
  constructor(@Inject(DatabaseService) private readonly database: DatabaseService) {}

  /** An unknown key simply has no evidence yet. */
  async findEvidence(learnerKey: string): Promise<TargetEvidence[]> {
    const targets = await this.database.getClient().learningTarget.findMany({
      where: { learner: { keyHash: hashAccessToken(learnerKey) }, retiredAt: null },
      select: {
        id: true,
        focus: true,
        priorities: {
          where: { dismissedAt: null },
          select: {
            review: { select: { conversation } },
            practice: { select: { result: true } },
          },
        },
        uses: { select: { result: true, review: { select: { conversation } } } },
      },
    });
    return targets.map(({ id, focus, priorities, uses }) => ({
      id,
      focus,
      needed: priorities.map(({ review, practice }) => ({
        conversation: review.conversation,
        practice: practice.map(({ result }) => result),
      })),
      uses: uses.map(({ review, result }) => ({ conversation: review.conversation, result })),
    }));
  }

  /** Returns false when this learner has no such target. */
  async setRetired(learnerKey: string, targetId: string, retired: boolean): Promise<boolean> {
    const { count } = await this.database.getClient().learningTarget.updateMany({
      where: { id: targetId, learner: { keyHash: hashAccessToken(learnerKey) } },
      data: { retiredAt: retired ? new Date() : null },
    });
    return count > 0;
  }
}
