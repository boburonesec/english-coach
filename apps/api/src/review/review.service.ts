import { randomUUID } from "node:crypto";
import {
  BadRequestException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
  UnprocessableEntityException,
} from "@nestjs/common";
import type {
  ImportReviewRequest,
  ImportReviewResponse,
  UpdatePriorityResponse,
} from "@english-coach/contracts";
import { isUuid, readBearerToken } from "../conversation/access-token";
import { asRecord, readPastedAnswer, UnreadableAnswerError } from "./ai-answer";
import { parseReviewAnswer } from "./review-answer";
import { ReviewRepository } from "./review.repository";

// The review request lists fewer targets than this.
const MAX_TARGETS = 50;

function parseImport(value: unknown): ImportReviewRequest {
  const body = asRecord(value);
  const answer = readPastedAnswer(body.answer);
  if (!answer) {
    throw new BadRequestException("Paste the AI's answer first.");
  }
  const targetIds = body.targetIds;
  if (!Array.isArray(targetIds) || targetIds.length > MAX_TARGETS || !targetIds.every(isUuid)) {
    throw new BadRequestException("A valid list of learning targets is required.");
  }
  return { answer, targetIds };
}

function parseDismissed(value: unknown): boolean {
  const body = asRecord(value);
  if (typeof body.dismissed !== "boolean") {
    throw new BadRequestException("Say whether the priority is dismissed.");
  }
  return body.dismissed;
}

@Injectable()
export class ReviewService {
  private readonly logger = new Logger(ReviewService.name);

  constructor(@Inject(ReviewRepository) private readonly repository: ReviewRepository) {}

  async importAnswer(
    conversationId: string,
    authorization: string | undefined,
    requestBody: unknown,
  ): Promise<ImportReviewResponse> {
    const token = this.parseAccess(conversationId, authorization);
    const { answer, targetIds } = parseImport(requestBody);

    try {
      const conversation = await this.repository.findConversation(conversationId, token);
      if (!conversation) {
        throw this.notFound();
      }
      const { learnerId, turns } = conversation;
      const activeIds =
        learnerId && targetIds.length > 0
          ? await this.repository.findActiveTargetIds(learnerId, targetIds)
          : new Set<string>();
      const parsed = parseReviewAnswer(
        answer,
        turns,
        targetIds.map((id) => (activeIds.has(id) ? id : null)),
      );
      const review = {
        ...parsed,
        priorities: parsed.priorities.map((priority) => ({
          ...priority,
          id: randomUUID(),
          dismissed: false,
        })),
      };
      await this.repository.save(conversationId, learnerId, answer, review);
      return review;
    } catch (error) {
      if (error instanceof NotFoundException) {
        throw error;
      }
      if (error instanceof UnreadableAnswerError) {
        throw new UnprocessableEntityException(error.message);
      }
      throw this.storageFailure("The review could not be saved. Try again.", error);
    }
  }

  async updatePriority(
    conversationId: string,
    priorityId: string,
    authorization: string | undefined,
    requestBody: unknown,
  ): Promise<UpdatePriorityResponse> {
    const token = this.parseAccess(conversationId, authorization);
    const dismissed = parseDismissed(requestBody);

    let updated = false;
    try {
      updated =
        isUuid(priorityId) &&
        (await this.repository.setPriorityDismissed(conversationId, token, priorityId, dismissed));
    } catch (error) {
      throw this.storageFailure("Your choice could not be saved. Try again.", error);
    }
    if (!updated) {
      throw new NotFoundException(
        "This priority can no longer be changed. A newer review may have replaced it.",
      );
    }
    return { dismissed };
  }

  private parseAccess(conversationId: string, authorization: string | undefined): string {
    const token = readBearerToken(authorization);
    if (!isUuid(conversationId) || !token) {
      throw this.notFound();
    }
    return token;
  }

  private storageFailure(message: string, error: unknown): ServiceUnavailableException {
    // Log only the error class: database errors can echo transcript content.
    this.logger.error(
      `Review could not be stored (${error instanceof Error ? error.name : "unknown"}).`,
    );
    return new ServiceUnavailableException(message);
  }

  // One message for every cause, so a caller cannot learn which conversations exist.
  private notFound(): NotFoundException {
    return new NotFoundException("This conversation can no longer be reviewed.");
  }
}
