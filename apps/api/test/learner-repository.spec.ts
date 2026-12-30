import { randomBytes, randomUUID } from "node:crypto";
import type { ImportReviewResponse, TargetUse } from "@english-coach/contracts";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { PracticeRepository } from "../src/coaching/practice.repository";
import { hashAccessToken } from "../src/conversation/access-token";
import { ConversationRepository } from "../src/conversation/conversation.repository";
import { DatabaseService } from "../src/database/database.service";
import { LearnerRepository } from "../src/learner/learner.repository";
import { ReviewRepository } from "../src/review/review.repository";

const connectionString = process.env.TEST_DATABASE_URL;

describe.skipIf(!connectionString)("learning across conversations with PostgreSQL", () => {
  const newKey = () => randomBytes(32).toString("hex");
  const accessToken = newKey();
  const database = new DatabaseService();
  const reviews = new ReviewRepository(database);
  const practice = new PracticeRepository(database);
  const learners = new LearnerRepository(database);
  const learnerKeys: string[] = [];

  const newLearner = () => {
    const learnerKey = newKey();
    learnerKeys.push(learnerKey);
    const converse = async () => {
      const id = await new ConversationRepository(database).finalize({
        source: "pasted",
        sessionId: `test_${randomUUID()}`,
        topicId: "release-or-delay",
        accessToken,
        learnerKey,
        turns: [{ speaker: "learner", text: "I would wait.", startMs: null, endMs: null }],
      });
      const { learnerId } = (await reviews.findConversation(id, accessToken))!;
      return { id, learnerId };
    };
    return { learnerKey, converse };
  };
  const review = (
    focuses: readonly { focus: string; repeatedTargetId?: string }[],
    targetUses: readonly TargetUse[] = [],
  ): Pick<ImportReviewResponse, "observations" | "priorities" | "targetUses"> => ({
    observations: focuses.map(() => ({
      category: "clarity",
      kind: "improvement",
      turn: 0,
      quote: "I would wait",
      note: "Note",
    })),
    priorities: focuses.map(({ focus, repeatedTargetId = null }, index) => ({
      id: randomUUID(),
      focus,
      reason: "Reason.",
      observations: [index],
      dismissed: false,
      repeatedTargetId,
    })),
    targetUses,
  });

  beforeAll(() => {
    vi.stubEnv("DATABASE_URL", connectionString);
  });

  afterAll(async () => {
    await database
      .getClient()
      .learner.deleteMany({ where: { keyHash: { in: learnerKeys.map(hashAccessToken) } } });
    await database.onModuleDestroy();
    vi.unstubAllEnvs();
  });

  it("collects priorities, practice, and later uses as evidence for one target", async () => {
    const { learnerKey, converse } = newLearner();
    const first = await converse();
    const firstReview = review([{ focus: "Main point first" }]);
    await reviews.save(first.id, first.learnerId, "raw", firstReview);
    const priorityId = firstReview.priorities[0]!.id;

    expect(await practice.findActivePriorityIds(first.id, accessToken)).toEqual(new Set([priorityId]));
    expect(await practice.findActivePriorityIds(first.id, newKey())).toBeNull();
    const attempt = { priorityId, situation: "s", answer: "a", result: "used" as const, note: "n" };
    await practice.save(first.id, [attempt, attempt]);
    await practice.save(first.id, [attempt]);

    const [target] = await learners.findEvidence(learnerKey);
    const second = await converse();
    await reviews.save(
      second.id,
      second.learnerId,
      "raw",
      review([], [{ targetId: target!.id, result: "used", turn: 0, quote: "I", note: "n" }]),
    );
    const third = await converse();
    await reviews.save(
      third.id,
      third.learnerId,
      "raw",
      review([{ focus: "Point first again", repeatedTargetId: target!.id }]),
    );

    const evidence = await learners.findEvidence(learnerKey);
    expect(evidence).toHaveLength(1);
    expect(evidence[0]).toMatchObject({
      focus: "Main point first",
      uses: [{ conversation: { id: second.id, source: "pasted" }, result: "used" }],
    });
    expect(evidence[0]!.needed).toHaveLength(2);
    expect(evidence[0]!.needed.find(({ conversation }) => conversation.id === first.id)?.practice).toEqual(["used"]);
  });

  it("removes targets that only a replaced review supported, and keeps the others", async () => {
    const { learnerKey, converse } = newLearner();
    const { id, learnerId } = await converse();
    await reviews.save(id, learnerId, "raw", review([{ focus: "A" }, { focus: "B" }]));
    await reviews.save(id, learnerId, "raw", review([{ focus: "C" }]));
    expect((await learners.findEvidence(learnerKey)).map(({ focus }) => focus)).toEqual(["C"]);
  });

  it("keeps learners apart and ignores retired targets and dismissed priorities", async () => {
    const [mine, other] = [newLearner(), newLearner()];
    const { id, learnerId } = await mine.converse();
    const saved = review([{ focus: "Mine" }]);
    await reviews.save(id, learnerId, "raw", saved);
    const { learnerId: otherId } = await other.converse();
    const [target] = await learners.findEvidence(mine.learnerKey);

    expect(await learners.findEvidence(other.learnerKey)).toEqual([]);
    expect(await reviews.findActiveTargetIds(otherId!, [target!.id])).toEqual(new Set());
    expect(await learners.setRetired(other.learnerKey, target!.id, true)).toBe(false);

    expect(await learners.setRetired(mine.learnerKey, target!.id, true)).toBe(true);
    expect(await learners.findEvidence(mine.learnerKey)).toEqual([]);
    expect(await reviews.findActiveTargetIds(learnerId!, [target!.id])).toEqual(new Set());
    await learners.setRetired(mine.learnerKey, target!.id, false);
    expect(await reviews.findActiveTargetIds(learnerId!, [target!.id])).toEqual(new Set([target!.id]));

    await reviews.setPriorityDismissed(id, accessToken, saved.priorities[0]!.id, true);
    expect((await learners.findEvidence(mine.learnerKey))[0]!.needed).toEqual([]);
    expect(await practice.findActivePriorityIds(id, accessToken)).toEqual(new Set());
  });
});
