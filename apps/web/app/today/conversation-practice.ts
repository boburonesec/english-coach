import type {
  CoachingPriority,
  ImportPracticeRequest,
  ImportPracticeResponse,
  ReviewObservation,
} from "@english-coach/contracts";
import { sendRequest } from "./api-request";
import type { ReviewAccess } from "./conversation-review";

/** Numbers priorities by their place in the review, so dismissing one never renumbers the rest. */
export function buildPracticePrompt(
  priorities: readonly CoachingPriority[],
  observations: readonly ReviewObservation[],
): string {
  const points = priorities.flatMap((priority, index) =>
    priority.dismissed
      ? []
      : [
          [
            `Point ${index + 1}: ${priority.focus}`,
            `Why: ${priority.reason}`,
            ...priority.observations.map((observationIndex) => {
              const { quote, note } = observations[observationIndex]!;
              return `I said: "${quote}". Note: ${note}`;
            }),
          ].join("\n"),
        ],
  );
  return [
    "Help me practice speaking English. I am an adult at about B1 level. I want to practice only the points below, which come from a conversation I just had.",
    ...points,
    [
      "How to practice:",
      "- Take one point at a time. Say in one sentence what to try, then give me a short everyday or work situation and a question. Wait for my answer.",
      "- I must produce the language myself. Do not show me a model answer before I try, and do not use multiple choice.",
      "- After my answer, say in one or two sentences what worked and what to change. If it did not work, let me try once more.",
      "- Then give one new situation, different from the first and from my conversation, for the same point.",
      "- Keep your turns short and ignore mistakes that do not belong to the point.",
    ].join("\n"),
    [
      'When all points are done, or when I say "finish the practice", reply with one JSON code block and nothing else, in exactly this shape:',
      "```json",
      '{"practice": [{"point": 1, "situation": "the situation in a few words", "answer": "my exact words", "result": "used", "note": "short explanation"}]}',
      "```",
      "- Add one item for each answer I gave. Leave out points I did not answer.",
      '- "answer" is copied word for word, including mistakes. Never correct or invent it.',
      '- "result" is "used" if I did what the point asks without seeing the answer first, otherwise "not_yet".',
      '- "note" is one sentence in simple English.',
    ].join("\n"),
  ].join("\n\n");
}

export async function importPractice(
  access: ReviewAccess,
  answer: string,
  priorities: readonly CoachingPriority[],
): Promise<ImportPracticeResponse> {
  const request: ImportPracticeRequest = { answer, priorityIds: priorities.map(({ id }) => id) };
  return (await sendRequest(
    "PUT",
    `/conversations/${access.conversationId}/practice`,
    access.accessToken,
    request,
    "The practice could not be saved. Your text is still here; try again.",
  )) as ImportPracticeResponse;
}
