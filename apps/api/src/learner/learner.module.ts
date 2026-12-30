import { Module } from "@nestjs/common";
import { DatabaseModule } from "../database/database.module";
import { LearnerController } from "./learner.controller";
import { LearnerRepository } from "./learner.repository";
import { LearnerService } from "./learner.service";

@Module({
  imports: [DatabaseModule],
  controllers: [LearnerController],
  providers: [LearnerService, LearnerRepository],
})
export class LearnerModule {}
