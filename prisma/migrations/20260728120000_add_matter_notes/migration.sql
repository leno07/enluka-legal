-- CreateEnum
CREATE TYPE "NoteSource" AS ENUM ('MANUAL', 'AI_DERIVED');

-- CreateTable
CREATE TABLE "matter_notes" (
    "id" TEXT NOT NULL,
    "firm_id" TEXT NOT NULL,
    "matter_id" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "source" "NoteSource" NOT NULL DEFAULT 'MANUAL',
    "ai_artifact_id" TEXT,
    "created_by_id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "matter_notes_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "matter_notes_firm_id_idx" ON "matter_notes"("firm_id");

-- CreateIndex
CREATE INDEX "matter_notes_firm_id_matter_id_idx" ON "matter_notes"("firm_id", "matter_id");

