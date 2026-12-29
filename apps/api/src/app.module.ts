import { Module } from "@nestjs/common";
import { ConversationModule } from "./conversation/conversation.module";
import { HealthController } from "./health.controller";
import { RealtimeSessionModule } from "./realtime-session/realtime-session.module";
import { TopicModule } from "./topic/topic.module";

@Module({
  imports: [TopicModule, RealtimeSessionModule, ConversationModule],
  controllers: [HealthController],
})
export class AppModule {}
