-- CreateEnum
CREATE TYPE "AiCandidateType" AS ENUM ('PARTY', 'KEY_FACT', 'OBLIGATION', 'MONETARY_AMOUNT', 'ISSUE', 'CHRONOLOGY_EVENT', 'TASK_PROPOSAL', 'DOCUMENT_CLASSIFICATION', 'METADATA_SUGGESTION');

-- CreateEnum
CREATE TYPE "AiCandidateStatus" AS ENUM ('REVIEW_REQUIRED', 'ACCEPTED', 'REJECTED', 'EXECUTED', 'SUPERSEDED');

-- CreateTable
CREATE TABLE "ai_document_candidates" (
    "id" TEXT NOT NULL,
    "firm_id" TEXT NOT NULL,
    "matter_id" TEXT NOT NULL,
    "document_id" TEXT NOT NULL,
    "document_version_id" TEXT NOT NULL,
    "run_id" TEXT,
    "type" "AiCandidateType" NOT NULL,
    "label" TEXT NOT NULL,
    "detail" TEXT,
    "source_locator" TEXT,
    "source_wording" TEXT NOT NULL,
    "confidence" TEXT NOT NULL DEFAULT 'MEDIUM',
    "status" "AiCandidateStatus" NOT NULL DEFAULT 'REVIEW_REQUIRED',
    "reviewed_by_id" TEXT,
    "result_ref" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ai_document_candidates_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ai_document_candidates_firm_id_idx" ON "ai_document_candidates"("firm_id");

-- CreateIndex
CREATE INDEX "ai_document_candidates_firm_id_matter_id_idx" ON "ai_document_candidates"("firm_id", "matter_id");

-- CreateIndex
CREATE INDEX "ai_document_candidates_firm_id_document_version_id_idx" ON "ai_document_candidates"("firm_id", "document_version_id");

-- CreateIndex
CREATE INDEX "ai_document_candidates_firm_id_status_idx" ON "ai_document_candidates"("firm_id", "status");

