-- CreateEnum
CREATE TYPE "TranscriptSpeaker" AS ENUM ('learner', 'partner');

-- CreateTable
CREATE TABLE "conversations" (
    "id" UUID NOT NULL,
    "provider_session_id" TEXT NOT NULL,
    "topic_id" TEXT NOT NULL,
    "finalized_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "conversations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "transcript_turns" (
    "conversation_id" UUID NOT NULL,
    "position" INTEGER NOT NULL,
    "speaker" "TranscriptSpeaker" NOT NULL,
    "text" TEXT NOT NULL,
    "start_ms" INTEGER NOT NULL,
    "end_ms" INTEGER NOT NULL,

    CONSTRAINT "transcript_turns_pkey" PRIMARY KEY ("conversation_id","position")
);

-- CreateIndex
CREATE UNIQUE INDEX "conversations_provider_session_id_key" ON "conversations"("provider_session_id");

-- AddForeignKey
ALTER TABLE "transcript_turns" ADD CONSTRAINT "transcript_turns_conversation_id_fkey" FOREIGN KEY ("conversation_id") REFERENCES "conversations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
