import {
  BadRequestException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
  UnprocessableEntityException,
} from "@nestjs/common";
import type { ImportReviewResponse } from "@english-coach/contracts";
import { isAccessToken } from "../conversation/access-token";
import { parseReviewAnswer, UnreadableAnswerError } from "./review-answer";
import { ReviewRepository } from "./review.repository";

const MAX_ANSWER_LENGTH = 100_000;
const UUID_PATTERN = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

function parseAnswer(value: unknown): string {
  const body = (value && typeof value === "object" ? value : {}) as Record<string, unknown>;
  const answer = body.answer;
  if (
    typeof answer !== "string" ||
    !answer.trim() ||
    answer.length > MAX_ANSWER_LENGTH ||
    answer.includes("\0")
  ) {
    throw new BadRequestException("Paste the AI's answer first.");
  }
  return answer;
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
    const token = authorization?.replace(/^Bearer /, "");
    if (!UUID_PATTERN.test(conversationId) || !isAccessToken(token)) {
      throw this.notFound();
    }
    const answer = parseAnswer(requestBody);

    try {
      const turns = await this.repository.findTurns(conversationId, token);
      if (!turns) {
        throw this.notFound();
      }
      const review = parseReviewAnswer(answer, turns);
      await this.repository.save(conversationId, answer, review.observations);
      return review;
    } catch (error) {
      if (error instanceof NotFoundException) {
        throw error;
      }
      if (error instanceof UnreadableAnswerError) {
        throw new UnprocessableEntityException(error.message);
      }
      // Log only the error class: database errors can echo transcript content.
      this.logger.error(
        `Review could not be stored (${error instanceof Error ? error.name : "unknown"}).`,
      );
      throw new ServiceUnavailableException("The review could not be saved. Try again.");
    }
  }

  // One message for every cause, so a caller cannot learn which conversations exist.
  private notFound(): NotFoundException {
    return new NotFoundException("This conversation can no longer be reviewed.");
  }
}
