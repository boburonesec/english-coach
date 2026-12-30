-- CreateEnum
CREATE TYPE "ObservationKind" AS ENUM ('strength', 'improvement');

-- AlterTable
ALTER TABLE "review_observations" ADD COLUMN     "kind" "ObservationKind",
ADD COLUMN     "priority_position" INTEGER;

-- CreateTable
CREATE TABLE "coaching_priorities" (
    "id" UUID NOT NULL,
    "conversation_id" UUID NOT NULL,
    "position" INTEGER NOT NULL,
    "focus" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "dismissed_at" TIMESTAMPTZ(3),

    CONSTRAINT "coaching_priorities_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "coaching_priorities_conversation_id_position_key" ON "coaching_priorities"("conversation_id", "position");

-- AddForeignKey
ALTER TABLE "coaching_priorities" ADD CONSTRAINT "coaching_priorities_conversation_id_fkey" FOREIGN KEY ("conversation_id") REFERENCES "session_reviews"("conversation_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "review_observations" ADD CONSTRAINT "review_observations_conversation_id_priority_position_fkey" FOREIGN KEY ("conversation_id", "priority_position") REFERENCES "coaching_priorities"("conversation_id", "position") ON DELETE NO ACTION ON UPDATE NO ACTION;
