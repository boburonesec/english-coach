import {
  MAX_PRIORITIES,
  OBSERVATION_CATEGORIES,
  OBSERVATION_KINDS,
  type CoachingPriority,
  type ImportReviewResponse,
  type ReviewObservation,
  type TargetUse,
} from "@english-coach/contracts";
import {
  asList,
  asRecord,
  containsQuote,
  findAnswer,
  isStorableText,
  itemByNumber,
  trimmedText,
  UnreadableAnswerError,
} from "./ai-answer";

const MAX_OBSERVATIONS = 30;
const MAX_NOTE_LENGTH = 1_000;
const MAX_FOCUS_LENGTH = 150;
const MAX_REASON_LENGTH = 500;

export interface ReviewedTurn {
  position: number;
  speaker: "learner" | "partner";
  text: string;
}

export type SuggestedPriority = Omit<CoachingPriority, "id" | "dismissed">;

export interface ParsedReview extends Omit<ImportReviewResponse, "priorities"> {
  priorities: readonly SuggestedPriority[];
}

function parseObservation(
  value: unknown,
  learnerTurns: ReadonlyMap<number, string>,
): ReviewObservation | null {
  const item = asRecord(value);
  const category = OBSERVATION_CATEGORIES.find((known) => known === item.category);
  const kind = OBSERVATION_KINDS.find((known) => known === item.kind) ?? null;
  const quote = trimmedText(item.quote);
  const note = trimmedText(item.note);
  const turnText = typeof item.turn === "number" ? learnerTurns.get(item.turn) : undefined;

  if (
    !category ||
    turnText === undefined ||
    !containsQuote(turnText, quote) ||
    !isStorableText(note, MAX_NOTE_LENGTH)
  ) {
    return null;
  }
  return { category, kind, turn: item.turn as number, quote, note };
}

/** Keeps the answer's own order and never adds a priority the answer did not suggest. */
function parsePriorities(
  items: readonly unknown[],
  improvementIndexes: ReadonlyMap<unknown, number>,
  targetIds: readonly (string | null)[],
): SuggestedPriority[] {
  const priorities: SuggestedPriority[] = [];
  const used = new Set<number>();

  for (const value of items) {
    const item = asRecord(value);
    const focus = trimmedText(item.focus);
    const reason = trimmedText(item.reason);
    const observations = [...new Set(asList(item.observations))]
      .map((id) => improvementIndexes.get(id))
      // One observation supports one priority, so the same point is not chosen twice.
      .filter((index) => index !== undefined && !used.has(index)) as number[];

    if (
      priorities.length < MAX_PRIORITIES &&
      isStorableText(focus, MAX_FOCUS_LENGTH) &&
      isStorableText(reason, MAX_REASON_LENGTH) &&
      observations.length > 0
    ) {
      observations.forEach((index) => used.add(index));
      const targetId = itemByNumber(targetIds, item.point) ?? null;
      const isTaken = priorities.some((priority) => priority.repeatedTargetId === targetId);
      priorities.push({
        focus,
        reason,
        observations,
        repeatedTargetId: isTaken ? null : targetId,
      });
    }
  }
  return priorities;
}

/** Like an observation, a use counts only with the learner's own words from this conversation. */
function parseTargetUses(
  items: readonly unknown[],
  learnerTurns: ReadonlyMap<number, string>,
  targetIds: readonly (string | null)[],
): TargetUse[] {
  const uses = new Map<string, TargetUse>();
  for (const value of items) {
    const item = asRecord(value);
    const targetId = itemByNumber(targetIds, item.point);
    const turn = item.turn as number;
    const turnText = learnerTurns.get(turn);
    const quote = trimmedText(item.quote);
    const note = trimmedText(item.note);
    if (
      targetId &&
      !uses.has(targetId) &&
      (item.result === "used" || item.result === "missed") &&
      turnText !== undefined &&
      containsQuote(turnText, quote) &&
      isStorableText(note, MAX_NOTE_LENGTH)
    ) {
      uses.set(targetId, { targetId, result: item.result, turn, quote, note });
    }
  }
  return [...uses.values()];
}

/**
 * Keeps only observations whose quote really appears in the learner turn they point to, and only
 * priorities that rest on at least one kept observation about something to improve.
 * `targetIds` follows the numbering of the request; null marks a target that may not be used.
 */
export function parseReviewAnswer(
  answer: string,
  turns: readonly ReviewedTurn[],
  targetIds: readonly (string | null)[] = [],
): ParsedReview {
  const learnerTurns = new Map(
    turns
      .filter((turn) => turn.speaker === "learner")
      .map((turn) => [turn.position, turn.text] as const),
  );
  const review = findAnswer(answer, "observations");
  const items = { observations: asList(review.observations), priorities: asList(review.priorities) };
  const ids = items.observations.map((item) => asRecord(item).id);
  const observations: ReviewObservation[] = [];
  const improvementIndexes = new Map<unknown, number>();

  items.observations.forEach((item, itemIndex) => {
    const observation = parseObservation(item, learnerTurns);
    if (!observation || observations.length === MAX_OBSERVATIONS) {
      return;
    }
    const id = ids[itemIndex];
    // A repeated ID does not say which observation is meant.
    const isUnique = ids.indexOf(id) === ids.lastIndexOf(id);
    if (observation.kind === "improvement" && typeof id === "number" && isUnique) {
      improvementIndexes.set(id, observations.length);
    }
    observations.push(observation);
  });

  if (observations.length === 0) {
    throw new UnreadableAnswerError(
      "No observation in this answer matches what you said in this conversation.",
    );
  }
  const priorities = parsePriorities(items.priorities, improvementIndexes, targetIds);
  return {
    observations,
    skippedCount: items.observations.length - observations.length,
    priorities,
    skippedPriorityCount: items.priorities.length - priorities.length,
    targetUses: parseTargetUses(asList(review.points), learnerTurns, targetIds),
  };
}
