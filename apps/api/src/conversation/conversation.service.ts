import {
  BadRequestException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from "@nestjs/common";
import type {
  ConversationSource,
  FinalizeConversationRequest,
  FinalizeConversationResponse,
  TranscriptTurn,
} from "@english-coach/contracts";
import { TopicService } from "../topic/topic.service";
import { isAccessToken } from "./access-token";
import { ConversationRepository } from "./conversation.repository";

const MAX_ID_LENGTH = 256;
const MAX_TURNS = 2_000;
const MAX_TURN_LENGTH = 20_000;
const MAX_OFFSET_MS = 24 * 60 * 60 * 1_000;

function parseId(value: unknown, message: string): string {
  const id = typeof value === "string" ? value.trim() : "";
  if (!id || id.length > MAX_ID_LENGTH || id.includes("\0")) {
    throw new BadRequestException(message);
  }
  return id;
}

function isOffset(value: unknown): value is number {
  return Number.isInteger(value) && Number(value) >= 0 && Number(value) <= MAX_OFFSET_MS;
}

function hasValidTiming(turn: Record<string, unknown>, source: ConversationSource): boolean {
  if (source === "pasted") {
    return turn.startMs === null && turn.endMs === null;
  }
  return isOffset(turn.startMs) && isOffset(turn.endMs) && turn.endMs >= turn.startMs;
}

function parseTurn(value: unknown, source: ConversationSource): TranscriptTurn {
  const turn = (value && typeof value === "object" ? value : {}) as Record<string, unknown>;
  const text = typeof turn.text === "string" ? turn.text.trim() : "";

  if (
    (turn.speaker !== "learner" && turn.speaker !== "partner") ||
    !text ||
    text.length > MAX_TURN_LENGTH ||
    // PostgreSQL text cannot contain NUL.
    text.includes("\0") ||
    !hasValidTiming(turn, source)
  ) {
    throw new BadRequestException("The transcript contains an invalid turn.");
  }

  return {
    speaker: turn.speaker,
    text,
    startMs: turn.startMs as number | null,
    endMs: turn.endMs as number | null,
  };
}

function parseRequest(value: unknown): FinalizeConversationRequest {
  const request = (value && typeof value === "object" ? value : {}) as Record<string, unknown>;
  const source = request.source;
  if (source !== "live" && source !== "pasted") {
    throw new BadRequestException("A valid conversation source is required.");
  }
  const sessionId = parseId(request.sessionId, "A valid session ID is required.");
  const topicId = parseId(request.topicId, "A valid topic ID is required.");

  if (!isAccessToken(request.accessToken)) {
    throw new BadRequestException("A valid access token is required.");
  }

  if (!isAccessToken(request.learnerKey)) {
    throw new BadRequestException("A valid learner key is required.");
  }

  if (!Array.isArray(request.turns) || request.turns.length > MAX_TURNS) {
    throw new BadRequestException("A valid transcript is required.");
  }

  const turns = request.turns.map((turn) => parseTurn(turn, source));
  if (!turns.some((turn) => turn.speaker === "learner")) {
    throw new BadRequestException("The transcript must contain learner speech.");
  }

  return {
    source,
    sessionId,
    topicId,
    accessToken: request.accessToken,
    learnerKey: request.learnerKey,
    turns,
  };
}

@Injectable()
export class ConversationService {
  private readonly logger = new Logger(ConversationService.name);

  constructor(
    @Inject(TopicService) private readonly topicService: TopicService,
    @Inject(ConversationRepository) private readonly repository: ConversationRepository,
  ) {}

  async finalize(requestBody: unknown): Promise<FinalizeConversationResponse> {
    const request = parseRequest(requestBody);

    if (!this.topicService.findById(request.topicId)) {
      throw new NotFoundException("Conversation topic not found.");
    }

    try {
      return { conversationId: await this.repository.finalize(request) };
    } catch (error) {
      // Log only the error class: database errors can echo transcript content.
      this.logger.error(
        `Conversation could not be stored (${error instanceof Error ? error.name : "unknown"}).`,
      );
      throw new ServiceUnavailableException("The conversation could not be saved.");
    }
  }
}
