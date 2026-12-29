import { Body, Controller, Inject, Post } from "@nestjs/common";
import type { FinalizeConversationResponse } from "@english-coach/contracts";
import { ConversationService } from "./conversation.service";

@Controller("conversations")
export class ConversationController {
  constructor(
    @Inject(ConversationService) private readonly conversationService: ConversationService,
  ) {}

  @Post()
  finalize(@Body() body: unknown): Promise<FinalizeConversationResponse> {
    return this.conversationService.finalize(body);
  }
}
