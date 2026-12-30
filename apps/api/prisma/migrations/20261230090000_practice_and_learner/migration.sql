-- CreateEnum
CREATE TYPE "PracticeResult" AS ENUM ('used', 'not_yet');

-- CreateEnum
CREATE TYPE "TargetUseResult" AS ENUM ('used', 'missed');

-- AlterTable
ALTER TABLE "coaching_priorities" ADD COLUMN     "target_id" UUID;

-- AlterTable
ALTER TABLE "conversations" ADD COLUMN     "learner_id" UUID;

-- CreateTable
CREATE TABLE "learners" (
    "id" UUID NOT NULL,
    "key_hash" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "learners_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "practice_attempts" (
    "priority_id" UUID NOT NULL,
    "position" INTEGER NOT NULL,
    "situation" TEXT NOT NULL,
    "answer" TEXT NOT NULL,
    "result" "PracticeResult" NOT NULL,
    "note" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "practice_attempts_pkey" PRIMARY KEY ("priority_id","position")
);

-- CreateTable
CREATE TABLE "learning_targets" (
    "id" UUID NOT NULL,
    "learner_id" UUID NOT NULL,
    "focus" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "retired_at" TIMESTAMPTZ(3),

    CONSTRAINT "learning_targets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "target_uses" (
    "conversation_id" UUID NOT NULL,
    "target_id" UUID NOT NULL,
    "result" "TargetUseResult" NOT NULL,
    "turn_position" INTEGER NOT NULL,
    "quote" TEXT NOT NULL,
    "note" TEXT NOT NULL,

    CONSTRAINT "target_uses_pkey" PRIMARY KEY ("conversation_id","target_id")
);

-- CreateIndex
CREATE UNIQUE INDEX "learners_key_hash_key" ON "learners"("key_hash");

-- CreateIndex
CREATE INDEX "learning_targets_learner_id_idx" ON "learning_targets"("learner_id");

-- CreateIndex
CREATE INDEX "target_uses_target_id_idx" ON "target_uses"("target_id");

-- CreateIndex
CREATE INDEX "coaching_priorities_target_id_idx" ON "coaching_priorities"("target_id");

-- CreateIndex
CREATE INDEX "conversations_learner_id_idx" ON "conversations"("learner_id");

-- AddForeignKey
ALTER TABLE "conversations" ADD CONSTRAINT "conversations_learner_id_fkey" FOREIGN KEY ("learner_id") REFERENCES "learners"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "coaching_priorities" ADD CONSTRAINT "coaching_priorities_target_id_fkey" FOREIGN KEY ("target_id") REFERENCES "learning_targets"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "practice_attempts" ADD CONSTRAINT "practice_attempts_priority_id_fkey" FOREIGN KEY ("priority_id") REFERENCES "coaching_priorities"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "learning_targets" ADD CONSTRAINT "learning_targets_learner_id_fkey" FOREIGN KEY ("learner_id") REFERENCES "learners"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "target_uses" ADD CONSTRAINT "target_uses_conversation_id_fkey" FOREIGN KEY ("conversation_id") REFERENCES "session_reviews"("conversation_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "target_uses" ADD CONSTRAINT "target_uses_conversation_id_turn_position_fkey" FOREIGN KEY ("conversation_id", "turn_position") REFERENCES "transcript_turns"("conversation_id", "position") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "target_uses" ADD CONSTRAINT "target_uses_target_id_fkey" FOREIGN KEY ("target_id") REFERENCES "learning_targets"("id") ON DELETE CASCADE ON UPDATE CASCADE;
