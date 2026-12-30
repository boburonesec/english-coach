import { Body, Controller, Headers, Inject, Param, Put } from "@nestjs/common";
import type { ImportPracticeResponse } from "@english-coach/contracts";
import { PracticeService } from "./practice.service";

@Controller("conversations/:conversationId/practice")
export class PracticeController {
  constructor(@Inject(PracticeService) private readonly practiceService: PracticeService) {}

  @Put()
  importAnswer(
    @Param("conversationId") conversationId: string,
    @Headers("authorization") authorization: string | undefined,
    @Body() body: unknown,
  ): Promise<ImportPracticeResponse> {
    return this.practiceService.importAnswer(conversationId, authorization, body);
  }
}
