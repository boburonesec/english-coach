export const TOPIC_CATEGORIES = ["work", "opinion", "personal_story"] as const;

export type TopicCategory = (typeof TOPIC_CATEGORIES)[number];

export interface ConversationTopic {
  id: string;
  category: TopicCategory;
  title: string;
  context: string;
  openingQuestion: string;
}

export type TopicOptionsResponse = readonly ConversationTopic[];

export interface CreateRealtimeSessionRequest {
  topicId: string;
  sdp: string;
}

export interface CreateRealtimeSessionResponse {
  sessionId: string;
  sdp: string;
}

export type TranscriptSpeaker = "learner" | "partner";

export interface TranscriptTurn {
  speaker: TranscriptSpeaker;
  text: string;
  /** Milliseconds from the beginning of the realtime session. Null in a pasted conversation. */
  startMs: number | null;
  endMs: number | null;
}

/** `live` was captured by the app; `pasted` was brought by the learner from another AI chat. */
export type ConversationSource = "live" | "pasted";

export interface FinalizeConversationRequest {
  source: ConversationSource;
  /** The provider's session ID, or an ID made by the browser for a pasted conversation. */
  sessionId: string;
  topicId: string;
  /** Random secret made by the browser: 64 hex characters. Needed to add a review later. */
  accessToken: string;
  /** Random secret kept by the browser: 64 hex characters. Connects a learner's conversations. */
  learnerKey: string;
  turns: readonly TranscriptTurn[];
}

export interface FinalizeConversationResponse {
  conversationId: string;
}

export const OBSERVATION_CATEGORIES = [
  "clarity",
  "structure",
  "language",
  "participation",
] as const;

export type ObservationCategory = (typeof OBSERVATION_CATEGORIES)[number];

export const OBSERVATION_KINDS = ["strength", "improvement"] as const;

/** Whether the observation is about something that worked or something to improve. */
export type ObservationKind = (typeof OBSERVATION_KINDS)[number];

/** Evidence about one learner turn, not a conclusion about the learner. */
export interface ReviewObservation {
  category: ObservationCategory;
  /** Null when the AI answer did not say. Such an observation cannot support a priority. */
  kind: ObservationKind | null;
  /** Index of the learner turn in the finalized transcript. */
  turn: number;
  /** The learner's own words from that turn. */
  quote: string;
  note: string;
}

export const MAX_PRIORITIES = 3;

/** A choice for this one conversation, not a lasting conclusion about the learner. */
export interface CoachingPriority {
  id: string;
  /** What to work on, in a few words. */
  focus: string;
  /** Why it was chosen, in one plain sentence. */
  reason: string;
  /** Indexes into the review's observations. Never empty. */
  observations: readonly number[];
  /** True when the learner said this priority is wrong. */
  dismissed: boolean;
  /** The earlier learning target that came up again, if any. */
  repeatedTargetId: string | null;
}

/** `used` is a success. `missed` is a clear chance that was not taken. */
export type TargetUseResult = "used" | "missed";

/** What happened to an earlier learning target in this conversation. */
export interface TargetUse {
  targetId: string;
  result: TargetUseResult;
  turn: number;
  quote: string;
  note: string;
}

export interface ImportReviewRequest {
  /** The AI answer exactly as the learner pasted it. */
  answer: string;
  /** Earlier targets in the order the review request numbered them, starting from 1. */
  targetIds: readonly string[];
}

export interface ImportReviewResponse {
  observations: readonly ReviewObservation[];
  /** Observations left out because they did not match the transcript. */
  skippedCount: number;
  /** Most useful first. Empty when the answer named none that the observations support. */
  priorities: readonly CoachingPriority[];
  /** Suggested priorities left out: incomplete, unsupported, or beyond the limit. */
  skippedPriorityCount: number;
  /** Earlier targets that had a clear chance in this conversation. */
  targetUses: readonly TargetUse[];
}

export interface UpdatePriorityRequest {
  dismissed: boolean;
}

export type UpdatePriorityResponse = UpdatePriorityRequest;

export type PracticeResult = "used" | "not_yet";

/** One answer the learner produced while practising a priority in an AI chat. */
export interface PracticeAttempt {
  priorityId: string;
  situation: string;
  /** The learner's words as the chat reported them. The app cannot verify them. */
  answer: string;
  result: PracticeResult;
  note: string;
}

export interface ImportPracticeRequest {
  answer: string;
  /** Priorities in the order the practice request numbered them, starting from 1. */
  priorityIds: readonly string[];
}

export interface ImportPracticeResponse {
  attempts: readonly PracticeAttempt[];
  skippedCount: number;
}

/**
 * A belief computed from evidence, never a permanent label. `maintenance` is a stable target that
 * has not been used for a while.
 */
export type TargetStatus = "primary_focus" | "strengthening" | "stable" | "maintenance";

export interface LearningTarget {
  id: string;
  focus: string;
  status: TargetStatus;
  /** Conversations in which it was something to improve. */
  neededCount: number;
  /** Conversations in which the learner used it successfully. */
  usedCount: number;
  /** One of the few targets to bring back in the next conversation. */
  recall: boolean;
}

/** Recall targets come first. */
export type LearningTargetsResponse = readonly LearningTarget[];

export interface UpdateTargetRequest {
  /** True when the learner no longer wants to work on it. */
  retired: boolean;
}

export type UpdateTargetResponse = UpdateTargetRequest;
