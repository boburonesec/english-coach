import type {
  ConversationTopic,
  LearningTarget,
  TranscriptSpeaker,
  TranscriptTurn,
} from "@english-coach/contracts";
import { hasLearnerSpeech } from "./conversation-transcript";

const MAX_TURNS = 2_000;
const MAX_TURN_LENGTH = 20_000;

/** Lets the learner hold the conversation in any AI chat, by voice or by typing. */
export function buildConversationPrompt(
  topic: ConversationTopic,
  recallTargets: readonly LearningTarget[] = [],
): string {
  return [
    "Be my English conversation partner. I am an adult at about B1 level and I want to practice speaking spontaneously. You are a partner, not a teacher.",
    [
      `Situation: ${topic.context}`,
      `Opening question: ${topic.openingQuestion}`,
      "Introduce the situation in one or two sentences, ask the opening question, and wait for my answer.",
    ].join("\n"),
    [
      "During the conversation:",
      "- Say one to three natural sentences at a time, then let me answer.",
      "- Vary your follow-ups: ask for examples, clarify, offer another view, agree or disagree.",
      "- Do not correct my English or praise it. If you do not understand me, just ask.",
      "- Give a short hint only when I ask for one.",
    ].join("\n"),
    ...(recallTargets.length > 0
      ? [
          [
            "I am trying to use these points from earlier conversations:",
            ...recallTargets.map(({ focus }) => `- ${focus}`),
            "Ask questions that give me a natural chance to use them in this topic. Do not mention them, test me, or say whether I used them.",
          ].join("\n"),
        ]
      : []),
    [
      'When I say "finish the conversation", stop and write the whole transcript in one code block:',
      '- Start every turn on a new line with "LEARNER:" for me or "PARTNER:" for you.',
      "- Copy my words exactly as I said them, including every mistake. Never correct, shorten, or invent them.",
      "- Leave out these instructions and my request to finish.",
    ].join("\n"),
  ].join("\n\n");
}

const REQUESTED_LABEL = /^[\s>*_-]*(LEARNER|PARTNER)[*_\s]*:[*_]*\s*/i;
// Labels that appear when a chat page is copied instead of the requested transcript.
const CHAT_LABEL =
  /^[\s>*_-]*(You|Me|User|Assistant|AI|ChatGPT|Claude|Gemini|Copilot|DeepSeek)(?: said)?[*_\s]*:[*_]*\s*/i;
const LEARNER_LABELS = ["learner", "you", "me", "user"];

function splitTurns(text: string, label: RegExp): TranscriptTurn[] {
  const turns: { speaker: TranscriptSpeaker; lines: string[] }[] = [];
  for (const line of text.split(/\r?\n/)) {
    const match = label.exec(line);
    if (match) {
      const speaker = LEARNER_LABELS.includes(match[1]!.toLowerCase()) ? "learner" : "partner";
      turns.push({ speaker, lines: [line.slice(match[0].length)] });
    } else {
      // Anything before the first label is an introduction, not part of the conversation.
      turns.at(-1)?.lines.push(line);
    }
  }
  return turns
    .map(({ speaker, lines }) => ({
      speaker,
      text: lines.join("\n").trim(),
      startMs: null,
      endMs: null,
    }))
    .filter((turn) => turn.text.length > 0);
}

/** Throws an Error whose message can be shown to the learner. */
export function parsePastedConversation(pasted: string): TranscriptTurn[] {
  const text = pasted.replaceAll("\0", "");
  const fenced = [...text.matchAll(/```[^\n]*\n([\s\S]*?)```/g)]
    .map((match) => match[1]!)
    .findLast((block) => hasLearnerSpeech(splitTurns(block, REQUESTED_LABEL)));

  let turns = splitTurns(fenced ?? text, REQUESTED_LABEL);
  if (turns.length === 0) {
    turns = splitTurns(text, CHAT_LABEL);
  }

  if (!hasLearnerSpeech(turns)) {
    throw new Error(
      "We could not find your turns. Ask the AI to write the transcript with LEARNER: and PARTNER: before each turn, then paste it here.",
    );
  }
  if (turns.length > MAX_TURNS || turns.some((turn) => turn.text.length > MAX_TURN_LENGTH)) {
    throw new Error("This conversation is too long to save. Paste a shorter part of it.");
  }
  return turns;
}
