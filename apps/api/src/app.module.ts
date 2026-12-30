import { Module } from "@nestjs/common";
import { CoachingModule } from "./coaching/coaching.module";
import { ConversationModule } from "./conversation/conversation.module";
import { HealthController } from "./health.controller";
import { LearnerModule } from "./learner/learner.module";
import { RealtimeSessionModule } from "./realtime-session/realtime-session.module";
import { ReviewModule } from "./review/review.module";
import { TopicModule } from "./topic/topic.module";

@Module({
  imports: [
    TopicModule,
    RealtimeSessionModule,
    ConversationModule,
    ReviewModule,
    CoachingModule,
    LearnerModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
