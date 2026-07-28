-- CreateEnum
CREATE TYPE "AiTaskType" AS ENUM ('MATTER_SUMMARY', 'DOCUMENT_SUMMARY', 'MATTER_QUESTION', 'CLIENT_UPDATE_DRAFT', 'CHRONOLOGY_PROPOSAL', 'DEADLINE_CANDIDATE', 'BILLING_PROPOSAL');

-- CreateEnum
CREATE TYPE "AiRiskLevel" AS ENUM ('LOW', 'MEDIUM', 'HIGH', 'PROHIBITED');

-- CreateEnum
CREATE TYPE "AiRunStatus" AS ENUM ('PENDING', 'RUNNING', 'SUCCEEDED', 'FAILED', 'DENIED');

-- CreateEnum
CREATE TYPE "AiReviewState" AS ENUM ('NOT_REQUIRED', 'REVIEW_REQUIRED', 'APPROVED', 'REJECTED');

-- CreateEnum
CREATE TYPE "AiIncidentType" AS ENUM ('POLICY_DENIED', 'CITATION_REJECTED', 'SCHEMA_INVALID', 'PROVIDER_FAILURE', 'BUDGET_EXCEEDED', 'LEAKAGE_SUSPECTED', 'KILL_SWITCH');

-- CreateEnum
CREATE TYPE "AiIncidentSeverity" AS ENUM ('LOW', 'MEDIUM', 'HIGH');

-- CreateTable
CREATE TABLE "ai_sessions" (
    "id" TEXT NOT NULL,
    "firm_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "matter_id" TEXT,
    "label" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ai_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ai_prompt_templates" (
    "id" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "version" INTEGER NOT NULL,
    "task" "AiTaskType" NOT NULL,
    "description" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "output_schema" JSONB NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ai_prompt_templates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ai_model_policies" (
    "id" TEXT NOT NULL,
    "model_key" TEXT NOT NULL,
    "provider_key" TEXT NOT NULL,
    "display_name" TEXT NOT NULL,
    "is_approved" BOOLEAN NOT NULL DEFAULT false,
    "max_output_tokens" INTEGER NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ai_model_policies_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ai_runs" (
    "id" TEXT NOT NULL,
    "firm_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "session_id" TEXT,
    "matter_id" TEXT,
    "task" "AiTaskType" NOT NULL,
    "risk" "AiRiskLevel" NOT NULL,
    "status" "AiRunStatus" NOT NULL DEFAULT 'PENDING',
    "reviewState" "AiReviewState" NOT NULL DEFAULT 'REVIEW_REQUIRED',
    "prompt_key" TEXT NOT NULL,
    "prompt_version" INTEGER NOT NULL,
    "model_key" TEXT NOT NULL,
    "provider" TEXT,
    "model" TEXT,
    "policy_reason" TEXT,
    "error_category" TEXT,
    "input_tokens" INTEGER,
    "output_tokens" INTEGER,
    "latency_ms" INTEGER,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completed_at" TIMESTAMP(3),

    CONSTRAINT "ai_runs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ai_artifacts" (
    "id" TEXT NOT NULL,
    "firm_id" TEXT NOT NULL,
    "run_id" TEXT NOT NULL,
    "task" "AiTaskType" NOT NULL,
    "reviewState" "AiReviewState" NOT NULL DEFAULT 'REVIEW_REQUIRED',
    "content" JSONB NOT NULL,
    "reviewed_by" TEXT,
    "reviewed_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ai_artifacts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ai_citations" (
    "id" TEXT NOT NULL,
    "firm_id" TEXT NOT NULL,
    "run_id" TEXT NOT NULL,
    "artifact_id" TEXT,
    "document_id" TEXT NOT NULL,
    "document_version_id" TEXT NOT NULL,
    "source_title" TEXT NOT NULL,
    "locator" TEXT NOT NULL,
    "excerpt" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ai_citations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ai_usage" (
    "id" TEXT NOT NULL,
    "firm_id" TEXT NOT NULL,
    "run_id" TEXT NOT NULL,
    "task" "AiTaskType" NOT NULL,
    "provider" TEXT,
    "model" TEXT,
    "input_tokens" INTEGER NOT NULL DEFAULT 0,
    "output_tokens" INTEGER NOT NULL DEFAULT 0,
    "latency_ms" INTEGER NOT NULL DEFAULT 0,
    "estimated_cost_pence" INTEGER,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ai_usage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ai_incidents" (
    "id" TEXT NOT NULL,
    "firm_id" TEXT NOT NULL,
    "run_id" TEXT,
    "type" "AiIncidentType" NOT NULL,
    "severity" "AiIncidentSeverity" NOT NULL DEFAULT 'LOW',
    "detail" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ai_incidents_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ai_sessions_firm_id_idx" ON "ai_sessions"("firm_id");

-- CreateIndex
CREATE INDEX "ai_sessions_firm_id_matter_id_idx" ON "ai_sessions"("firm_id", "matter_id");

-- CreateIndex
CREATE UNIQUE INDEX "ai_prompt_templates_key_version_key" ON "ai_prompt_templates"("key", "version");

-- CreateIndex
CREATE UNIQUE INDEX "ai_model_policies_model_key_key" ON "ai_model_policies"("model_key");

-- CreateIndex
CREATE INDEX "ai_runs_firm_id_idx" ON "ai_runs"("firm_id");

-- CreateIndex
CREATE INDEX "ai_runs_firm_id_matter_id_idx" ON "ai_runs"("firm_id", "matter_id");

-- CreateIndex
CREATE INDEX "ai_runs_firm_id_status_idx" ON "ai_runs"("firm_id", "status");

-- CreateIndex
CREATE INDEX "ai_runs_firm_id_reviewState_idx" ON "ai_runs"("firm_id", "reviewState");

-- CreateIndex
CREATE INDEX "ai_runs_firm_id_created_at_idx" ON "ai_runs"("firm_id", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "ai_artifacts_run_id_key" ON "ai_artifacts"("run_id");

-- CreateIndex
CREATE INDEX "ai_artifacts_firm_id_idx" ON "ai_artifacts"("firm_id");

-- CreateIndex
CREATE INDEX "ai_artifacts_firm_id_reviewState_idx" ON "ai_artifacts"("firm_id", "reviewState");

-- CreateIndex
CREATE INDEX "ai_citations_firm_id_idx" ON "ai_citations"("firm_id");

-- CreateIndex
CREATE INDEX "ai_citations_run_id_idx" ON "ai_citations"("run_id");

-- CreateIndex
CREATE UNIQUE INDEX "ai_usage_run_id_key" ON "ai_usage"("run_id");

-- CreateIndex
CREATE INDEX "ai_usage_firm_id_idx" ON "ai_usage"("firm_id");

-- CreateIndex
CREATE INDEX "ai_usage_firm_id_created_at_idx" ON "ai_usage"("firm_id", "created_at");

-- CreateIndex
CREATE INDEX "ai_incidents_firm_id_idx" ON "ai_incidents"("firm_id");

-- CreateIndex
CREATE INDEX "ai_incidents_firm_id_created_at_idx" ON "ai_incidents"("firm_id", "created_at");

-- AddForeignKey
ALTER TABLE "ai_runs" ADD CONSTRAINT "ai_runs_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "ai_sessions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_artifacts" ADD CONSTRAINT "ai_artifacts_run_id_fkey" FOREIGN KEY ("run_id") REFERENCES "ai_runs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_citations" ADD CONSTRAINT "ai_citations_run_id_fkey" FOREIGN KEY ("run_id") REFERENCES "ai_runs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_citations" ADD CONSTRAINT "ai_citations_artifact_id_fkey" FOREIGN KEY ("artifact_id") REFERENCES "ai_artifacts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_usage" ADD CONSTRAINT "ai_usage_run_id_fkey" FOREIGN KEY ("run_id") REFERENCES "ai_runs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

