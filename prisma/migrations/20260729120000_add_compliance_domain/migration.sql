-- CreateEnum
CREATE TYPE "ComplianceCaseType" AS ENUM ('ONBOARDING', 'SANCTIONS', 'PEP', 'AML', 'IDENTITY', 'SOURCE_OF_FUNDS', 'ONGOING_MONITORING');

-- CreateEnum
CREATE TYPE "ComplianceCaseStatus" AS ENUM ('OPEN', 'AWAITING_INFORMATION', 'UNDER_REVIEW', 'ESCALATED', 'BLOCKED', 'CLEARED', 'CLOSED');

-- CreateEnum
CREATE TYPE "ComplianceSubjectKind" AS ENUM ('PERSON', 'ORGANISATION');

-- CreateEnum
CREATE TYPE "ComplianceCheckType" AS ENUM ('IDENTITY', 'AML', 'PEP', 'SANCTIONS', 'SOURCE_OF_FUNDS', 'BENEFICIAL_OWNERSHIP');

-- CreateEnum
CREATE TYPE "ComplianceCheckStatus" AS ENUM ('NOT_STARTED', 'PENDING', 'IN_PROGRESS', 'COMPLETE', 'FAILED', 'EXPIRED');

-- CreateEnum
CREATE TYPE "SanctionsScreeningStatus" AS ENUM ('NOT_SCREENED', 'SCREENING_PENDING', 'NO_POTENTIAL_MATCH', 'POTENTIAL_MATCH', 'FURTHER_INFORMATION_REQUIRED', 'ESCALATED', 'CLEARED_BY_AUTHORISED_REVIEWER', 'CONFIRMED_MATCH', 'SCREENING_ERROR', 'SCREENING_STALE');

-- CreateEnum
CREATE TYPE "SanctionsCandidateStatus" AS ENUM ('REVIEW_REQUIRED', 'FALSE_POSITIVE', 'POTENTIAL_MATCH', 'CONFIRMED_MATCH', 'FURTHER_INFORMATION_REQUIRED', 'ESCALATED', 'CLEARED');

-- CreateEnum
CREATE TYPE "ComplianceDecisionOutcome" AS ENUM ('CLEARED_NO_MATCH', 'FALSE_POSITIVE', 'POTENTIAL_MATCH', 'CONFIRMED_MATCH', 'FURTHER_INFORMATION_REQUIRED', 'ESCALATED_TO_MLRO');

-- CreateEnum
CREATE TYPE "ComplianceInformationRequestStatus" AS ENUM ('OPEN', 'RESPONDED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "OnboardingCaseStatus" AS ENUM ('ACTION_REQUIRED', 'UNDER_REVIEW', 'MORE_INFORMATION_REQUIRED', 'COMPLETED', 'CONTACT_THE_FIRM');

-- CreateEnum
CREATE TYPE "OnboardingTaskStatus" AS ENUM ('PENDING', 'IN_PROGRESS', 'BLOCKED', 'COMPLETE');

-- CreateEnum
CREATE TYPE "ProviderCheckStatus" AS ENUM ('REQUESTED', 'IN_PROGRESS', 'COMPLETE', 'FAILED', 'CANCELLED');

-- CreateTable
CREATE TABLE "compliance_cases" (
    "id" TEXT NOT NULL,
    "firm_id" TEXT NOT NULL,
    "type" "ComplianceCaseType" NOT NULL,
    "status" "ComplianceCaseStatus" NOT NULL DEFAULT 'OPEN',
    "contact_id" TEXT,
    "matter_id" TEXT,
    "enquiry_reference" TEXT,
    "policy_version_id" TEXT,
    "opened_by_id" TEXT NOT NULL,
    "assigned_to_id" TEXT,
    "block_matter_opening" BOOLEAN NOT NULL DEFAULT false,
    "escalated_to_mlro" BOOLEAN NOT NULL DEFAULT false,
    "escalated_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "compliance_cases_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "compliance_subjects" (
    "id" TEXT NOT NULL,
    "firm_id" TEXT NOT NULL,
    "case_id" TEXT NOT NULL,
    "kind" "ComplianceSubjectKind" NOT NULL DEFAULT 'PERSON',
    "display_name" TEXT NOT NULL,
    "aliases" JSONB,
    "date_of_birth" TIMESTAMP(3),
    "partial_date_of_birth" TEXT,
    "nationality" TEXT,
    "country_of_birth" TEXT,
    "addresses" JSONB,
    "organisation_registration_number" TEXT,
    "identifier_type" TEXT,
    "screening_input_snapshot" JSONB NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "compliance_subjects_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "compliance_checks" (
    "id" TEXT NOT NULL,
    "firm_id" TEXT NOT NULL,
    "case_id" TEXT NOT NULL,
    "subject_id" TEXT,
    "type" "ComplianceCheckType" NOT NULL,
    "status" "ComplianceCheckStatus" NOT NULL DEFAULT 'NOT_STARTED',
    "provider_check_id" TEXT,
    "expires_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "compliance_checks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sanctions_screenings" (
    "id" TEXT NOT NULL,
    "firm_id" TEXT NOT NULL,
    "case_id" TEXT NOT NULL,
    "subject_id" TEXT NOT NULL,
    "status" "SanctionsScreeningStatus" NOT NULL DEFAULT 'NOT_SCREENED',
    "source_key" TEXT NOT NULL,
    "source_snapshot_id" TEXT,
    "matching_rules_version" TEXT NOT NULL,
    "screening_input_snapshot" JSONB NOT NULL,
    "screened_at" TIMESTAMP(3),
    "stale_after" TIMESTAMP(3),
    "error_category" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "sanctions_screenings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sanctions_match_candidates" (
    "id" TEXT NOT NULL,
    "firm_id" TEXT NOT NULL,
    "screening_id" TEXT NOT NULL,
    "source_unique_id" TEXT NOT NULL,
    "target_type" TEXT NOT NULL,
    "official_name" TEXT NOT NULL,
    "aliases" JSONB,
    "non_latin_names" JSONB,
    "regime" TEXT,
    "designation_source" TEXT,
    "sanctions_imposed" TEXT,
    "designation_date" TIMESTAMP(3),
    "date_of_birth" TEXT,
    "nationality" TEXT,
    "addresses" JSONB,
    "statement_of_reasons" TEXT,
    "source_url" TEXT,
    "snapshot_date" TIMESTAMP(3),
    "status" "SanctionsCandidateStatus" NOT NULL DEFAULT 'REVIEW_REQUIRED',
    "matching_fields" JSONB NOT NULL,
    "contradictory_fields" JSONB NOT NULL,
    "missing_fields" JSONB NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "sanctions_match_candidates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "compliance_decisions" (
    "id" TEXT NOT NULL,
    "firm_id" TEXT NOT NULL,
    "case_id" TEXT NOT NULL,
    "subject_id" TEXT,
    "screening_id" TEXT,
    "candidate_id" TEXT,
    "outcome" "ComplianceDecisionOutcome" NOT NULL,
    "reason" TEXT NOT NULL,
    "reviewed_by_id" TEXT NOT NULL,
    "policy_version_id" TEXT,
    "matching_rules_version" TEXT,
    "source_snapshot_id" TEXT,
    "audit_ref" TEXT,
    "decided_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "compliance_decisions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "compliance_information_requests" (
    "id" TEXT NOT NULL,
    "firm_id" TEXT NOT NULL,
    "case_id" TEXT NOT NULL,
    "requested_by_id" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "status" "ComplianceInformationRequestStatus" NOT NULL DEFAULT 'OPEN',
    "responded_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "compliance_information_requests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "onboarding_cases" (
    "id" TEXT NOT NULL,
    "firm_id" TEXT NOT NULL,
    "contact_id" TEXT,
    "enquiry_reference" TEXT,
    "status" "OnboardingCaseStatus" NOT NULL DEFAULT 'ACTION_REQUIRED',
    "current_stage" TEXT NOT NULL,
    "assigned_to_id" TEXT,
    "compliance_case_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "onboarding_cases_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "onboarding_tasks" (
    "id" TEXT NOT NULL,
    "firm_id" TEXT NOT NULL,
    "onboarding_case_id" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "status" "OnboardingTaskStatus" NOT NULL DEFAULT 'PENDING',
    "provider_check_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "onboarding_tasks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "provider_check_references" (
    "id" TEXT NOT NULL,
    "firm_id" TEXT NOT NULL,
    "onboarding_case_id" TEXT,
    "case_id" TEXT,
    "provider_key" TEXT NOT NULL,
    "check_type" "ComplianceCheckType" NOT NULL,
    "external_reference" TEXT NOT NULL,
    "status" "ProviderCheckStatus" NOT NULL DEFAULT 'REQUESTED',
    "requested_at" TIMESTAMP(3),
    "completed_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "provider_check_references_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "compliance_policy_versions" (
    "id" TEXT NOT NULL,
    "firm_id" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "version" INTEGER NOT NULL,
    "label" TEXT NOT NULL,
    "content" JSONB NOT NULL,
    "effective_from" TIMESTAMP(3) NOT NULL,
    "created_by_id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "compliance_policy_versions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "compliance_cases_firm_id_idx" ON "compliance_cases"("firm_id");

-- CreateIndex
CREATE INDEX "compliance_cases_firm_id_status_idx" ON "compliance_cases"("firm_id", "status");

-- CreateIndex
CREATE INDEX "compliance_cases_firm_id_type_idx" ON "compliance_cases"("firm_id", "type");

-- CreateIndex
CREATE INDEX "compliance_cases_firm_id_matter_id_idx" ON "compliance_cases"("firm_id", "matter_id");

-- CreateIndex
CREATE INDEX "compliance_subjects_firm_id_idx" ON "compliance_subjects"("firm_id");

-- CreateIndex
CREATE INDEX "compliance_subjects_firm_id_case_id_idx" ON "compliance_subjects"("firm_id", "case_id");

-- CreateIndex
CREATE INDEX "compliance_checks_firm_id_idx" ON "compliance_checks"("firm_id");

-- CreateIndex
CREATE INDEX "compliance_checks_firm_id_case_id_idx" ON "compliance_checks"("firm_id", "case_id");

-- CreateIndex
CREATE INDEX "compliance_checks_firm_id_status_idx" ON "compliance_checks"("firm_id", "status");

-- CreateIndex
CREATE INDEX "sanctions_screenings_firm_id_idx" ON "sanctions_screenings"("firm_id");

-- CreateIndex
CREATE INDEX "sanctions_screenings_firm_id_case_id_idx" ON "sanctions_screenings"("firm_id", "case_id");

-- CreateIndex
CREATE INDEX "sanctions_screenings_firm_id_status_idx" ON "sanctions_screenings"("firm_id", "status");

-- CreateIndex
CREATE INDEX "sanctions_match_candidates_firm_id_idx" ON "sanctions_match_candidates"("firm_id");

-- CreateIndex
CREATE INDEX "sanctions_match_candidates_firm_id_screening_id_idx" ON "sanctions_match_candidates"("firm_id", "screening_id");

-- CreateIndex
CREATE INDEX "sanctions_match_candidates_firm_id_status_idx" ON "sanctions_match_candidates"("firm_id", "status");

-- CreateIndex
CREATE INDEX "compliance_decisions_firm_id_idx" ON "compliance_decisions"("firm_id");

-- CreateIndex
CREATE INDEX "compliance_decisions_firm_id_case_id_idx" ON "compliance_decisions"("firm_id", "case_id");

-- CreateIndex
CREATE INDEX "compliance_decisions_firm_id_candidate_id_idx" ON "compliance_decisions"("firm_id", "candidate_id");

-- CreateIndex
CREATE INDEX "compliance_information_requests_firm_id_idx" ON "compliance_information_requests"("firm_id");

-- CreateIndex
CREATE INDEX "compliance_information_requests_firm_id_case_id_idx" ON "compliance_information_requests"("firm_id", "case_id");

-- CreateIndex
CREATE INDEX "onboarding_cases_firm_id_idx" ON "onboarding_cases"("firm_id");

-- CreateIndex
CREATE INDEX "onboarding_cases_firm_id_status_idx" ON "onboarding_cases"("firm_id", "status");

-- CreateIndex
CREATE INDEX "onboarding_tasks_firm_id_idx" ON "onboarding_tasks"("firm_id");

-- CreateIndex
CREATE INDEX "onboarding_tasks_firm_id_onboarding_case_id_idx" ON "onboarding_tasks"("firm_id", "onboarding_case_id");

-- CreateIndex
CREATE INDEX "provider_check_references_firm_id_idx" ON "provider_check_references"("firm_id");

-- CreateIndex
CREATE INDEX "provider_check_references_firm_id_onboarding_case_id_idx" ON "provider_check_references"("firm_id", "onboarding_case_id");

-- CreateIndex
CREATE INDEX "provider_check_references_firm_id_status_idx" ON "provider_check_references"("firm_id", "status");

-- CreateIndex
CREATE INDEX "compliance_policy_versions_firm_id_idx" ON "compliance_policy_versions"("firm_id");

-- CreateIndex
CREATE INDEX "compliance_policy_versions_firm_id_key_idx" ON "compliance_policy_versions"("firm_id", "key");

-- CreateIndex
CREATE UNIQUE INDEX "compliance_policy_versions_firm_id_key_version_key" ON "compliance_policy_versions"("firm_id", "key", "version");

