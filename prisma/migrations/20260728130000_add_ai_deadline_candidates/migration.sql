-- CreateEnum
CREATE TYPE "DeadlineCandidateStatus" AS ENUM ('EXTRACTED', 'REVIEW_REQUIRED', 'APPROVED', 'EDITED', 'REJECTED', 'EXECUTED');

-- CreateTable
CREATE TABLE "ai_deadline_candidates" (
    "id" TEXT NOT NULL,
    "firm_id" TEXT NOT NULL,
    "matter_id" TEXT NOT NULL,
    "run_id" TEXT,
    "document_id" TEXT,
    "document_version_id" TEXT,
    "source_locator" TEXT,
    "source_wording" TEXT NOT NULL,
    "obligation" TEXT NOT NULL,
    "responsible_party" TEXT,
    "triggering_event" TEXT,
    "stated_date" TIMESTAMP(3),
    "relative_rule" TEXT,
    "calculated_date" TIMESTAMP(3),
    "calculation_basis" TEXT,
    "calendar_rule_version" TEXT,
    "confidence" TEXT NOT NULL DEFAULT 'MEDIUM',
    "status" "DeadlineCandidateStatus" NOT NULL DEFAULT 'REVIEW_REQUIRED',
    "validated_by_id" TEXT,
    "validation_reason" TEXT,
    "created_key_date_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ai_deadline_candidates_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ai_deadline_candidates_firm_id_idx" ON "ai_deadline_candidates"("firm_id");

-- CreateIndex
CREATE INDEX "ai_deadline_candidates_firm_id_matter_id_idx" ON "ai_deadline_candidates"("firm_id", "matter_id");

-- CreateIndex
CREATE INDEX "ai_deadline_candidates_firm_id_status_idx" ON "ai_deadline_candidates"("firm_id", "status");

