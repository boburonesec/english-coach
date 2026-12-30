import { Module } from "@nestjs/common";
import { DatabaseModule } from "../database/database.module";
import { PracticeController } from "./practice.controller";
import { PracticeRepository } from "./practice.repository";
import { PracticeService } from "./practice.service";

@Module({
  imports: [DatabaseModule],
  controllers: [PracticeController],
  providers: [PracticeService, PracticeRepository],
})
export class CoachingModule {}
