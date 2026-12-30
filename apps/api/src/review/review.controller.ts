import { Body, Controller, Headers, Inject, Param, Put } from "@nestjs/common";
import type { ImportReviewResponse, UpdatePriorityResponse } from "@english-coach/contracts";
import { ReviewService } from "./review.service";

@Controller("conversations/:conversationId/review")
export class ReviewController {
  constructor(@Inject(ReviewService) private readonly reviewService: ReviewService) {}

  @Put()
  importAnswer(
    @Param("conversationId") conversationId: string,
    @Headers("authorization") authorization: string | undefined,
    @Body() body: unknown,
  ): Promise<ImportReviewResponse> {
    return this.reviewService.importAnswer(conversationId, authorization, body);
  }

  @Put("priorities/:priorityId")
  updatePriority(
    @Param("conversationId") conversationId: string,
    @Param("priorityId") priorityId: string,
    @Headers("authorization") authorization: string | undefined,
    @Body() body: unknown,
  ): Promise<UpdatePriorityResponse> {
    return this.reviewService.updatePriority(conversationId, priorityId, authorization, body);
  }
}
