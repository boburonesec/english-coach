import { Module } from "@nestjs/common";
import { DatabaseModule } from "../database/database.module";
import { TopicModule } from "../topic/topic.module";
import { ConversationController } from "./conversation.controller";
import { ConversationRepository } from "./conversation.repository";
import { ConversationService } from "./conversation.service";

@Module({
  imports: [DatabaseModule, TopicModule],
  controllers: [ConversationController],
  providers: [ConversationService, ConversationRepository],
})
export class ConversationModule {}
