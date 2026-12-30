import type { ImportPracticeResponse, PracticeAttempt } from "@english-coach/contracts";
import {
  asList,
  asRecord,
  findAnswer,
  isStorableText,
  itemByNumber,
  trimmedText,
  UnreadableAnswerError,
} from "../review/ai-answer";

const MAX_ATTEMPTS = 30;
const MAX_TEXT_LENGTH = 2_000;

/**
 * Keeps only complete attempts for a known priority. `priorityIds` follows the numbering of the
 * request; null marks a priority that may not be practised.
 */
export function parsePracticeAnswer(
  answer: string,
  priorityIds: readonly (string | null)[],
): ImportPracticeResponse {
  const items = asList(findAnswer(answer, "practice").practice);
  const attempts: PracticeAttempt[] = [];

  for (const value of items) {
    const item = asRecord(value);
    const priorityId = itemByNumber(priorityIds, item.point);
    const situation = trimmedText(item.situation);
    const learnerAnswer = trimmedText(item.answer);
    const note = trimmedText(item.note);
    if (
      attempts.length < MAX_ATTEMPTS &&
      priorityId &&
      (item.result === "used" || item.result === "not_yet") &&
      [situation, learnerAnswer, note].every((text) => isStorableText(text, MAX_TEXT_LENGTH))
    ) {
      attempts.push({ priorityId, situation, answer: learnerAnswer, result: item.result, note });
    }
  }

  if (attempts.length === 0) {
    throw new UnreadableAnswerError(
      "This answer has no practice result for your priorities. Finish the practice in the AI chat first.",
    );
  }
  return { attempts, skippedCount: items.length - attempts.length };
}
