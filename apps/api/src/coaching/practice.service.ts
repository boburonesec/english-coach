import {
  BadRequestException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
  UnprocessableEntityException,
} from "@nestjs/common";
import {
  MAX_PRIORITIES,
  type ImportPracticeRequest,
  type ImportPracticeResponse,
} from "@english-coach/contracts";
import { isUuid, readBearerToken } from "../conversation/access-token";
import { asRecord, readPastedAnswer, UnreadableAnswerError } from "../review/ai-answer";
import { parsePracticeAnswer } from "./practice-answer";
import { PracticeRepository } from "./practice.repository";

function parseImport(value: unknown): ImportPracticeRequest {
  const body = asRecord(value);
  const answer = readPastedAnswer(body.answer);
  if (!answer) {
    throw new BadRequestException("Paste the AI's answer first.");
  }
  const priorityIds = body.priorityIds;
  if (
    !Array.isArray(priorityIds) ||
    priorityIds.length > MAX_PRIORITIES ||
    !priorityIds.every(isUuid)
  ) {
    throw new BadRequestException("A valid list of priorities is required.");
  }
  return { answer, priorityIds };
}

@Injectable()
export class PracticeService {
  private readonly logger = new Logger(PracticeService.name);

  constructor(@Inject(PracticeRepository) private readonly repository: PracticeRepository) {}

  async importAnswer(
    conversationId: string,
    authorization: string | undefined,
    requestBody: unknown,
  ): Promise<ImportPracticeResponse> {
    const token = readBearerToken(authorization);
    if (!isUuid(conversationId) || !token) {
      throw this.notFound();
    }
    const { answer, priorityIds } = parseImport(requestBody);

    try {
      const activeIds = await this.repository.findActivePriorityIds(conversationId, token);
      if (!activeIds) {
        throw this.notFound();
      }
      const practice = parsePracticeAnswer(
        answer,
        priorityIds.map((id) => (activeIds.has(id) ? id : null)),
      );
      await this.repository.save(conversationId, practice.attempts);
      return practice;
    } catch (error) {
      if (error instanceof NotFoundException) {
        throw error;
      }
      if (error instanceof UnreadableAnswerError) {
        throw new UnprocessableEntityException(error.message);
      }
      // Log only the error class: database errors can echo what the learner said.
      this.logger.error(
        `Practice could not be stored (${error instanceof Error ? error.name : "unknown"}).`,
      );
      throw new ServiceUnavailableException("The practice could not be saved. Try again.");
    }
  }

  private notFound(): NotFoundException {
    return new NotFoundException("This conversation can no longer be practised.");
  }
}
