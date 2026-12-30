import {
  BadRequestException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
  UnauthorizedException,
} from "@nestjs/common";
import type { LearningTargetsResponse, UpdateTargetResponse } from "@english-coach/contracts";
import { isUuid, readBearerToken } from "../conversation/access-token";
import { asRecord } from "../review/ai-answer";
import { toLearningTargets } from "./learner-state";
import { LearnerRepository } from "./learner.repository";

@Injectable()
export class LearnerService {
  private readonly logger = new Logger(LearnerService.name);

  constructor(@Inject(LearnerRepository) private readonly repository: LearnerRepository) {}

  async getTargets(authorization: string | undefined): Promise<LearningTargetsResponse> {
    const learnerKey = this.parseKey(authorization);
    return toLearningTargets(
      await this.guard(() => this.repository.findEvidence(learnerKey)),
    );
  }

  async updateTarget(
    targetId: string,
    authorization: string | undefined,
    requestBody: unknown,
  ): Promise<UpdateTargetResponse> {
    const learnerKey = this.parseKey(authorization);
    const { retired } = asRecord(requestBody);
    if (typeof retired !== "boolean") {
      throw new BadRequestException("Say whether the learning point is removed.");
    }
    const updated =
      isUuid(targetId) &&
      (await this.guard(() => this.repository.setRetired(learnerKey, targetId, retired)));
    if (!updated) {
      throw new NotFoundException("This learning point no longer exists.");
    }
    return { retired };
  }

  private parseKey(authorization: string | undefined): string {
    const learnerKey = readBearerToken(authorization);
    if (!learnerKey) {
      throw new UnauthorizedException("A valid learner key is required.");
    }
    return learnerKey;
  }

  private async guard<T>(action: () => Promise<T>): Promise<T> {
    try {
      return await action();
    } catch (error) {
      // Log only the error class: database errors can echo what the learner said.
      this.logger.error(
        `Learning points are unavailable (${error instanceof Error ? error.name : "unknown"}).`,
      );
      throw new ServiceUnavailableException("Your learning points are unavailable. Try again.");
    }
  }
}
