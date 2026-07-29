-- CreateEnum
CREATE TYPE "ResearchRunStatus" AS ENUM ('STARTED', 'COMPLETED', 'FAILED');

-- CreateEnum
CREATE TYPE "ResearchReviewState" AS ENUM ('NOT_REQUIRED', 'REVIEW_REQUIRED', 'APPROVED', 'REJECTED');

-- CreateEnum
CREATE TYPE "ResearchRequestState" AS ENUM ('REQUESTED', 'ASSIGNED', 'IN_PROGRESS', 'SOURCES_IDENTIFIED', 'DRAFT_READY', 'REVIEW_REQUIRED', 'APPROVED', 'REJECTED', 'COMPLETED', 'CANCELLED');

-- CreateTable
CREATE TABLE "legal_research_queries" (
    "id" TEXT NOT NULL,
    "firm_id" TEXT NOT NULL,
    "matter_id" TEXT,
    "created_by_id" TEXT NOT NULL,
    "question_text" TEXT NOT NULL,
    "jurisdiction" TEXT,
    "filters" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "legal_research_queries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "legal_research_runs" (
    "id" TEXT NOT NULL,
    "firm_id" TEXT NOT NULL,
    "query_id" TEXT NOT NULL,
    "matter_id" TEXT,
    "created_by_id" TEXT NOT NULL,
    "providers_used" JSONB NOT NULL,
    "status" "ResearchRunStatus" NOT NULL DEFAULT 'STARTED',
    "provider_policy_version" TEXT NOT NULL,
    "not_exhaustive_notice" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "legal_research_runs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "legal_authority_references" (
    "id" TEXT NOT NULL,
    "firm_id" TEXT NOT NULL,
    "run_id" TEXT,
    "matter_id" TEXT,
    "provider_key" TEXT NOT NULL,
    "provider_authority_id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "neutral_citation" TEXT,
    "official_citation" TEXT,
    "court" TEXT,
    "jurisdiction" TEXT,
    "authority_type" TEXT NOT NULL,
    "decision_date" TIMESTAMP(3),
    "publication_date" TIMESTAMP(3),
    "source_url" TEXT,
    "deep_link_ref" TEXT,
    "retrieved_at" TIMESTAMP(3) NOT NULL,
    "full_text_access" TEXT NOT NULL,
    "citation_treatment" TEXT NOT NULL DEFAULT 'NOT_ASSESSED',
    "excerpt" TEXT,
    "attribution" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "legal_authority_references_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "legal_research_results" (
    "id" TEXT NOT NULL,
    "firm_id" TEXT NOT NULL,
    "run_id" TEXT NOT NULL,
    "provider_key" TEXT NOT NULL,
    "available" BOOLEAN NOT NULL DEFAULT true,
    "unavailable_reason" TEXT,
    "total" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "legal_research_results_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "legal_research_saved_items" (
    "id" TEXT NOT NULL,
    "firm_id" TEXT NOT NULL,
    "matter_id" TEXT,
    "authority_reference_id" TEXT NOT NULL,
    "saved_by_id" TEXT NOT NULL,
    "note" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "legal_research_saved_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "legal_research_memos" (
    "id" TEXT NOT NULL,
    "firm_id" TEXT NOT NULL,
    "matter_id" TEXT,
    "query_id" TEXT,
    "created_by_id" TEXT NOT NULL,
    "reviewed_by_id" TEXT,
    "research_question" TEXT NOT NULL,
    "jurisdiction" TEXT,
    "body_text" TEXT NOT NULL,
    "limitations" JSONB,
    "missing_sources" JSONB,
    "unsupported_points" JSONB,
    "ai_generated" BOOLEAN NOT NULL DEFAULT true,
    "prompt_key" TEXT,
    "prompt_version" INTEGER,
    "provider" TEXT,
    "model" TEXT,
    "review_state" "ResearchReviewState" NOT NULL DEFAULT 'REVIEW_REQUIRED',
    "approved_at" TIMESTAMP(3),
    "approval_reason" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "legal_research_memos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "legal_research_memo_citations" (
    "id" TEXT NOT NULL,
    "firm_id" TEXT NOT NULL,
    "memo_id" TEXT NOT NULL,
    "authority_reference_id" TEXT NOT NULL,
    "neutral_citation" TEXT,
    "citation_treatment" TEXT NOT NULL DEFAULT 'NOT_ASSESSED',
    "quotation_provenance" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "legal_research_memo_citations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "legal_research_reviews" (
    "id" TEXT NOT NULL,
    "firm_id" TEXT NOT NULL,
    "memo_id" TEXT NOT NULL,
    "reviewer_id" TEXT NOT NULL,
    "decision" "ResearchReviewState" NOT NULL,
    "reason" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "legal_research_reviews_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "legal_research_provider_entitlements" (
    "id" TEXT NOT NULL,
    "firm_id" TEXT NOT NULL,
    "provider_key" TEXT NOT NULL,
    "user_id" TEXT,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "granted_by_id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "legal_research_provider_entitlements_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "legal_research_requests" (
    "id" TEXT NOT NULL,
    "firm_id" TEXT NOT NULL,
    "matter_id" TEXT,
    "requested_by_id" TEXT NOT NULL,
    "assignee_id" TEXT,
    "question_text" TEXT NOT NULL,
    "jurisdiction" TEXT,
    "priority" TEXT,
    "due_date" TIMESTAMP(3),
    "state" "ResearchRequestState" NOT NULL DEFAULT 'REQUESTED',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "legal_research_requests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "legal_research_audit_events" (
    "id" TEXT NOT NULL,
    "firm_id" TEXT NOT NULL,
    "actor_id" TEXT,
    "action" TEXT NOT NULL,
    "entity_type" TEXT NOT NULL,
    "entity_id" TEXT NOT NULL,
    "metadata" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "legal_research_audit_events_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "legal_research_queries_firm_id_idx" ON "legal_research_queries"("firm_id");

-- CreateIndex
CREATE INDEX "legal_research_queries_firm_id_matter_id_idx" ON "legal_research_queries"("firm_id", "matter_id");

-- CreateIndex
CREATE INDEX "legal_research_runs_firm_id_idx" ON "legal_research_runs"("firm_id");

-- CreateIndex
CREATE INDEX "legal_research_runs_firm_id_query_id_idx" ON "legal_research_runs"("firm_id", "query_id");

-- CreateIndex
CREATE INDEX "legal_authority_references_firm_id_idx" ON "legal_authority_references"("firm_id");

-- CreateIndex
CREATE INDEX "legal_authority_references_firm_id_matter_id_idx" ON "legal_authority_references"("firm_id", "matter_id");

-- CreateIndex
CREATE INDEX "legal_authority_references_firm_id_run_id_idx" ON "legal_authority_references"("firm_id", "run_id");

-- CreateIndex
CREATE INDEX "legal_research_results_firm_id_idx" ON "legal_research_results"("firm_id");

-- CreateIndex
CREATE INDEX "legal_research_results_firm_id_run_id_idx" ON "legal_research_results"("firm_id", "run_id");

-- CreateIndex
CREATE INDEX "legal_research_saved_items_firm_id_idx" ON "legal_research_saved_items"("firm_id");

-- CreateIndex
CREATE INDEX "legal_research_saved_items_firm_id_matter_id_idx" ON "legal_research_saved_items"("firm_id", "matter_id");

-- CreateIndex
CREATE INDEX "legal_research_memos_firm_id_idx" ON "legal_research_memos"("firm_id");

-- CreateIndex
CREATE INDEX "legal_research_memos_firm_id_matter_id_idx" ON "legal_research_memos"("firm_id", "matter_id");

-- CreateIndex
CREATE INDEX "legal_research_memos_firm_id_review_state_idx" ON "legal_research_memos"("firm_id", "review_state");

-- CreateIndex
CREATE INDEX "legal_research_memo_citations_firm_id_idx" ON "legal_research_memo_citations"("firm_id");

-- CreateIndex
CREATE INDEX "legal_research_memo_citations_firm_id_memo_id_idx" ON "legal_research_memo_citations"("firm_id", "memo_id");

-- CreateIndex
CREATE INDEX "legal_research_reviews_firm_id_idx" ON "legal_research_reviews"("firm_id");

-- CreateIndex
CREATE INDEX "legal_research_reviews_firm_id_memo_id_idx" ON "legal_research_reviews"("firm_id", "memo_id");

-- CreateIndex
CREATE INDEX "legal_research_provider_entitlements_firm_id_idx" ON "legal_research_provider_entitlements"("firm_id");

-- CreateIndex
CREATE INDEX "legal_research_provider_entitlements_firm_id_provider_key_idx" ON "legal_research_provider_entitlements"("firm_id", "provider_key");

-- CreateIndex
CREATE UNIQUE INDEX "legal_research_provider_entitlements_firm_id_provider_key_u_key" ON "legal_research_provider_entitlements"("firm_id", "provider_key", "user_id");

-- CreateIndex
CREATE INDEX "legal_research_requests_firm_id_idx" ON "legal_research_requests"("firm_id");

-- CreateIndex
CREATE INDEX "legal_research_requests_firm_id_matter_id_idx" ON "legal_research_requests"("firm_id", "matter_id");

-- CreateIndex
CREATE INDEX "legal_research_requests_firm_id_state_idx" ON "legal_research_requests"("firm_id", "state");

-- CreateIndex
CREATE INDEX "legal_research_audit_events_firm_id_idx" ON "legal_research_audit_events"("firm_id");

-- CreateIndex
CREATE INDEX "legal_research_audit_events_firm_id_entity_type_idx" ON "legal_research_audit_events"("firm_id", "entity_type");

