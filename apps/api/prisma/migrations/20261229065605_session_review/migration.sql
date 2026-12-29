-- CreateEnum
CREATE TYPE "ObservationCategory" AS ENUM ('clarity', 'structure', 'language', 'participation');

-- AlterTable
ALTER TABLE "conversations" ADD COLUMN     "access_token_hash" TEXT;

-- CreateTable
CREATE TABLE "session_reviews" (
    "conversation_id" UUID NOT NULL,
    "raw_answer" TEXT NOT NULL,
    "imported_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "session_reviews_pkey" PRIMARY KEY ("conversation_id")
);

-- CreateTable
CREATE TABLE "review_observations" (
    "conversation_id" UUID NOT NULL,
    "position" INTEGER NOT NULL,
    "category" "ObservationCategory" NOT NULL,
    "turn_position" INTEGER NOT NULL,
    "quote" TEXT NOT NULL,
    "note" TEXT NOT NULL,

    CONSTRAINT "review_observations_pkey" PRIMARY KEY ("conversation_id","position")
);

-- AddForeignKey
ALTER TABLE "session_reviews" ADD CONSTRAINT "session_reviews_conversation_id_fkey" FOREIGN KEY ("conversation_id") REFERENCES "conversations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "review_observations" ADD CONSTRAINT "review_observations_conversation_id_fkey" FOREIGN KEY ("conversation_id") REFERENCES "session_reviews"("conversation_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "review_observations" ADD CONSTRAINT "review_observations_conversation_id_turn_position_fkey" FOREIGN KEY ("conversation_id", "turn_position") REFERENCES "transcript_turns"("conversation_id", "position") ON DELETE CASCADE ON UPDATE CASCADE;
