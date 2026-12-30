/** The pasted text is not the answer that was asked for. The message can be shown to the learner. */
export class UnreadableAnswerError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "UnreadableAnswerError";
  }
}

const MAX_ANSWER_LENGTH = 100_000;

/** Returns null when there is nothing usable to read. */
export function readPastedAnswer(value: unknown): string | null {
  // PostgreSQL text cannot contain NUL.
  return typeof value === "string" &&
    value.trim() &&
    value.length <= MAX_ANSWER_LENGTH &&
    !value.includes("\0")
    ? value
    : null;
}

export function asRecord(value: unknown): Record<string, unknown> {
  return (value && typeof value === "object" ? value : {}) as Record<string, unknown>;
}

export function asList(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

export function trimmedText(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

export function isStorableText(text: string, maxLength: number): boolean {
  return text.length > 0 && text.length <= maxLength && !text.includes("\0");
}

/** The number that a request gave to an item, counted from 1. */
export function itemByNumber<T>(items: readonly T[], number: unknown): T | undefined {
  return typeof number === "number" ? items[number - 1] : undefined;
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

/** Finds the JSON object with this list. Chats often add a code block or a sentence around it. */
export function findAnswer(answer: string, listName: string): Record<string, unknown> {
  const fenced = /```(?:json)?\s*([\s\S]*?)```/i.exec(answer)?.[1];
  const braced = answer.slice(answer.indexOf("{"), answer.lastIndexOf("}") + 1);

  for (const candidate of [fenced, braced]) {
    const value = asRecord(candidate ? parseJson(candidate) : undefined);
    if (Array.isArray(value[listName])) {
      return value;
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

export function containsQuote(text: string, quote: string): boolean {
  return normalize(quote).length > 0 && normalize(text).includes(normalize(quote));
}
