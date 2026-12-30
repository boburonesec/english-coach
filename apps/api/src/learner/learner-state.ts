import type {
  ConversationSource,
  LearningTarget,
  LearningTargetsResponse,
  PracticeResult,
  TargetStatus,
  TargetUseResult,
} from "@english-coach/contracts";

const DAY_MS = 24 * 60 * 60 * 1_000;
const STABLE_WEIGHT = 3;
const STABLE_TOPICS = 2;
/** The app cannot verify the words in a pasted conversation, so stability needs one more of them. */
const PASTED_WEIGHT = 0.75;
const MAINTENANCE_AFTER_MS = 30 * DAY_MS;
const MAX_RECALL = 3;

export interface EvidenceConversation {
  id: string;
  topicId: string;
  source: ConversationSource;
  finalizedAt: Date;
}

export interface TargetEvidence {
  id: string;
  focus: string;
  /** Conversations where it was a priority the learner did not dismiss, with later practice. */
  needed: readonly { conversation: EvidenceConversation; practice: readonly PracticeResult[] }[];
  uses: readonly { conversation: EvidenceConversation; result: TargetUseResult }[];
}

interface Outcome {
  conversation: EvidenceConversation;
  used: boolean;
  practiced: boolean;
}

/** One outcome per conversation, oldest first. A problem outweighs a use in the same one. */
function toOutcomes({ needed, uses }: TargetEvidence): Outcome[] {
  const outcomes = new Map<string, Outcome>();
  for (const { conversation, result } of uses) {
    outcomes.set(conversation.id, { conversation, used: result === "used", practiced: false });
  }
  for (const { conversation, practice } of needed) {
    outcomes.set(conversation.id, {
      conversation,
      used: false,
      practiced: practice.includes("used"),
    });
  }
  return [...outcomes.values()].sort(
    (a, b) => a.conversation.finalizedAt.getTime() - b.conversation.finalizedAt.getTime(),
  );
}

function toStatus(outcomes: readonly Outcome[], now: Date): TargetStatus {
  const latest = outcomes.at(-1)!;
  // Only what happened since the last problem supports a belief that it now works.
  const streak = outcomes.slice(outcomes.findLastIndex(({ used }) => !used) + 1);
  const weight = streak.reduce(
    (sum, { conversation }) => sum + (conversation.source === "pasted" ? PASTED_WEIGHT : 1),
    0,
  );
  const topics = new Set(streak.map(({ conversation }) => conversation.topicId));

  if (weight >= STABLE_WEIGHT && topics.size >= STABLE_TOPICS) {
    const age = now.getTime() - latest.conversation.finalizedAt.getTime();
    return age > MAINTENANCE_AFTER_MS ? "maintenance" : "stable";
  }
  return latest.used || latest.practiced ? "strengthening" : "primary_focus";
}

/** Computes what the evidence supports now. Nothing here is stored, so beliefs can be revised. */
export function toLearningTargets(
  evidence: readonly TargetEvidence[],
  now: Date = new Date(),
): LearningTargetsResponse {
  const targets = evidence
    .map((target) => ({ target, outcomes: toOutcomes(target) }))
    // Every priority behind it was dismissed.
    .filter(({ outcomes }) => outcomes.length > 0)
    .map(({ target, outcomes }) => ({
      id: target.id,
      focus: target.focus,
      status: toStatus(outcomes, now),
      neededCount: outcomes.filter(({ used }) => !used).length,
      usedCount: outcomes.filter(({ used }) => used).length,
      lastSeen: outcomes.at(-1)!.conversation.finalizedAt.getTime(),
    }))
    // What keeps coming back matters more than what was seen once; then the most recent.
    .sort((a, b) => b.neededCount - a.neededCount || b.lastSeen - a.lastSeen);

  const maintenance = targets.filter(({ status }) => status === "maintenance").slice(0, 1);
  const learning = targets
    .filter(({ status }) => status === "primary_focus" || status === "strengthening")
    .slice(0, MAX_RECALL - maintenance.length);
  const recalled = new Set([...learning, ...maintenance]);

  return [...recalled, ...targets.filter((target) => !recalled.has(target))].map(
    (target): LearningTarget => ({
      id: target.id,
      focus: target.focus,
      status: target.status,
      neededCount: target.neededCount,
      usedCount: target.usedCount,
      recall: recalled.has(target),
    }),
  );
}
