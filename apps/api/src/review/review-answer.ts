import {
  OBSERVATION_CATEGORIES,
  type ImportReviewResponse,
  type ObservationCategory,
  type ReviewObservation,
} from "@english-coach/contracts";

const MAX_OBSERVATIONS = 30;
const MAX_NOTE_LENGTH = 1_000;

export interface ReviewedTurn {
  position: number;
  speaker: "learner" | "partner";
  text: string;
}

export class UnreadableAnswerError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "UnreadableAnswerError";
  }
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

/** Chats often wrap the JSON in a code block or add a sentence around it. */
function findObservations(answer: string): unknown[] {
  const fenced = /```(?:json)?\s*([\s\S]*?)```/i.exec(answer)?.[1];
  const braced = answer.slice(answer.indexOf("{"), answer.lastIndexOf("}") + 1);

  for (const candidate of [fenced, braced]) {
    const value = candidate ? parseJson(candidate) : undefined;
    if (value && typeof value === "object" && "observations" in value) {
      if (Array.isArray(value.observations)) {
        return value.observations;
      }
    }
  }
  throw new UnreadableAnswerError(
    "This does not look like the requested answer. Copy the AI's whole answer and try again.",
  );
}

function normalize(text: string): string {
  return text
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

function parseObservation(
  value: unknown,
  learnerTurns: ReadonlyMap<number, string>,
): ReviewObservation | null {
  const item = (value && typeof value === "object" ? value : {}) as Record<string, unknown>;
  const category = OBSERVATION_CATEGORIES.find((known) => known === item.category) as
    | ObservationCategory
    | undefined;
  const quote = typeof item.quote === "string" ? item.quote.trim() : "";
  const note = typeof item.note === "string" ? item.note.trim() : "";
  const turnText = typeof item.turn === "number" ? learnerTurns.get(item.turn) : undefined;

  if (
    !category ||
    turnText === undefined ||
    !normalize(quote) ||
    !normalize(turnText).includes(normalize(quote)) ||
    !note ||
    note.length > MAX_NOTE_LENGTH ||
    // PostgreSQL text cannot contain NUL.
    `${quote}${note}`.includes("\0")
  ) {
    return null;
  }
  return { category, turn: item.turn as number, quote, note };
}

/** Keeps only observations whose quote really appears in the learner turn they point to. */
export function parseReviewAnswer(
  answer: string,
  turns: readonly ReviewedTurn[],
): ImportReviewResponse {
  const learnerTurns = new Map(
    turns
      .filter((turn) => turn.speaker === "learner")
      .map((turn) => [turn.position, turn.text] as const),
  );
  const items = findObservations(answer);
  const observations = items
    .map((item) => parseObservation(item, learnerTurns))
    .filter((observation) => observation !== null)
    .slice(0, MAX_OBSERVATIONS);

  if (observations.length === 0) {
    throw new UnreadableAnswerError(
      "No observation in this answer matches what you said in this conversation.",
    );
  }
  return { observations, skippedCount: items.length - observations.length };
}
