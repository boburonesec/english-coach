-- CreateEnum
CREATE TYPE "ConversationSource" AS ENUM ('live', 'pasted');

-- AlterTable
ALTER TABLE "conversations" ADD COLUMN     "source" "ConversationSource" NOT NULL DEFAULT 'live';

-- AlterTable
ALTER TABLE "transcript_turns" ALTER COLUMN "start_ms" DROP NOT NULL,
ALTER COLUMN "end_ms" DROP NOT NULL;
