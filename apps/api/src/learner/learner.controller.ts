import { Body, Controller, Get, Headers, Inject, Param, Put } from "@nestjs/common";
import type { LearningTargetsResponse, UpdateTargetResponse } from "@english-coach/contracts";
import { LearnerService } from "./learner.service";

@Controller("learner/targets")
export class LearnerController {
  constructor(@Inject(LearnerService) private readonly learnerService: LearnerService) {}

  @Get()
  getTargets(
    @Headers("authorization") authorization: string | undefined,
  ): Promise<LearningTargetsResponse> {
    return this.learnerService.getTargets(authorization);
  }

  @Put(":targetId")
  updateTarget(
    @Param("targetId") targetId: string,
    @Headers("authorization") authorization: string | undefined,
    @Body() body: unknown,
  ): Promise<UpdateTargetResponse> {
    return this.learnerService.updateTarget(targetId, authorization, body);
  }
}
