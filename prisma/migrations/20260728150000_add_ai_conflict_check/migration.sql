-- CreateEnum
CREATE TYPE "ConflictCandidateStatus" AS ENUM ('REVIEW_REQUIRED', 'CLEARED', 'CONFLICTED', 'WAIVED');

-- AlterEnum
ALTER TYPE "AiTaskType" ADD VALUE 'CONFLICT_PARTIES';

-- CreateTable
CREATE TABLE "ai_conflict_checks" (
    "id" TEXT NOT NULL,
    "firm_id" TEXT NOT NULL,
    "matter_id" TEXT,
    "requested_by_id" TEXT NOT NULL,
    "run_id" TEXT,
    "input_names" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ai_conflict_checks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ai_conflict_candidates" (
    "id" TEXT NOT NULL,
    "firm_id" TEXT NOT NULL,
    "check_id" TEXT NOT NULL,
    "input_name" TEXT NOT NULL,
    "matched_name" TEXT NOT NULL,
    "matched_party_kind" TEXT NOT NULL,
    "matched_party_id" TEXT NOT NULL,
    "matched_reference" TEXT,
    "match_type" TEXT NOT NULL,
    "strength" DOUBLE PRECISION NOT NULL,
    "status" "ConflictCandidateStatus" NOT NULL DEFAULT 'REVIEW_REQUIRED',
    "reviewed_by_id" TEXT,
    "reason" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ai_conflict_candidates_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ai_conflict_checks_firm_id_idx" ON "ai_conflict_checks"("firm_id");

-- CreateIndex
CREATE INDEX "ai_conflict_checks_firm_id_matter_id_idx" ON "ai_conflict_checks"("firm_id", "matter_id");

-- CreateIndex
CREATE INDEX "ai_conflict_candidates_firm_id_idx" ON "ai_conflict_candidates"("firm_id");

-- CreateIndex
CREATE INDEX "ai_conflict_candidates_firm_id_check_id_idx" ON "ai_conflict_candidates"("firm_id", "check_id");

-- CreateIndex
CREATE INDEX "ai_conflict_candidates_firm_id_status_idx" ON "ai_conflict_candidates"("firm_id", "status");

