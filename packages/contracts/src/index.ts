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
  /** Milliseconds from the beginning of the realtime session. */
  startMs: number;
  endMs: number;
}

export interface FinalizeConversationRequest {
  sessionId: string;
  topicId: string;
  turns: readonly TranscriptTurn[];
}

export interface FinalizeConversationResponse {
  conversationId: string;
}
