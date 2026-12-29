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

/** Evidence about one learner turn, not a conclusion about the learner. */
export interface ReviewObservation {
  category: ObservationCategory;
  /** Index of the learner turn in the finalized transcript. */
  turn: number;
  /** The learner's own words from that turn. */
  quote: string;
  note: string;
}

export interface ImportReviewRequest {
  /** The AI answer exactly as the learner pasted it. */
  answer: string;
}

export interface ImportReviewResponse {
  observations: readonly ReviewObservation[];
  /** Observations left out because they did not match the transcript. */
  skippedCount: number;
}
