import type { TranscriptSpeaker, TranscriptTurn } from "@english-coach/contracts";

export interface TranscriptFragment {
  speaker: TranscriptSpeaker;
  delta: string;
  startMs: number;
  endMs: number;
}

type TimedTurn = TranscriptTurn & { startMs: number; endMs: number };

// Speech resuming this quickly is the same turn, even if the other person talked over it.
const CONTINUOUS_SPEECH_GAP_MS = 300;

/**
 * Builds readable turns from provider fragments. Fragments of one speaker are kept in
 * delivery order, as the provider requires; the session timeline orders the two speakers.
 */
export function buildTranscriptTurns(
  fragments: readonly TranscriptFragment[],
): TimedTurn[] {
  const learner = fragments.filter((fragment) => fragment.speaker === "learner");
  const partner = fragments.filter((fragment) => fragment.speaker === "partner");
  const turns: TimedTurn[] = [];
  const lastTurnBySpeaker: Partial<Record<TranscriptSpeaker, TimedTurn>> = {};

  let learnerIndex = 0;
  let partnerIndex = 0;
  while (learnerIndex < learner.length || partnerIndex < partner.length) {
    const nextLearner = learner[learnerIndex];
    const nextPartner = partner[partnerIndex];
    let fragment: TranscriptFragment;
    if (nextLearner && (!nextPartner || nextLearner.startMs < nextPartner.startMs)) {
      fragment = nextLearner;
      learnerIndex += 1;
    } else {
      fragment = nextPartner!;
      partnerIndex += 1;
    }

    const ownTurn = lastTurnBySpeaker[fragment.speaker];
    if (
      ownTurn &&
      (ownTurn === turns.at(-1) ||
        fragment.startMs - ownTurn.endMs <= CONTINUOUS_SPEECH_GAP_MS)
    ) {
      ownTurn.text += fragment.delta;
      ownTurn.endMs = Math.max(ownTurn.endMs, Math.round(fragment.endMs));
      continue;
    }

    const startMs = Math.round(fragment.startMs);
    const turn: TimedTurn = {
      speaker: fragment.speaker,
      text: fragment.delta,
      startMs,
      endMs: Math.max(startMs, Math.round(fragment.endMs)),
    };
    turns.push(turn);
    lastTurnBySpeaker[fragment.speaker] = turn;
  }

  return turns
    .map((turn) => ({ ...turn, text: turn.text.trim() }))
    .filter((turn) => turn.text.length > 0);
}

export function hasLearnerSpeech(turns: readonly TranscriptTurn[]): boolean {
  return turns.some((turn) => turn.speaker === "learner");
}
