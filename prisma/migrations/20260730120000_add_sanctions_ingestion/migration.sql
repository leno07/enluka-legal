-- CreateEnum
CREATE TYPE "SanctionsSnapshotStatus" AS ENUM ('PENDING', 'VALIDATING', 'STAGED', 'ACTIVE', 'REJECTED', 'SUPERSEDED');

-- CreateEnum
CREATE TYPE "SanctionsImportRunStatus" AS ENUM ('STARTED', 'FETCHED', 'VALIDATED', 'PARSED', 'NORMALISED', 'DIFFED', 'STAGED', 'ACTIVATED', 'FAILED');

-- CreateEnum
CREATE TYPE "SanctionsNameType" AS ENUM ('OFFICIAL', 'ALIAS', 'WEAK_ALIAS', 'NON_LATIN');

-- CreateEnum
CREATE TYPE "SanctionsIdentifierType" AS ENUM ('PASSPORT', 'NATIONAL_ID', 'COMPANY_REGISTRATION', 'OTHER');

-- CreateEnum
CREATE TYPE "ComplianceHoldType" AS ENUM ('ONBOARDING_INCOMPLETE', 'SANCTIONS_REVIEW_REQUIRED', 'AML_REVIEW_REQUIRED', 'SOURCE_OF_FUNDS_REQUIRED', 'COMPLIANCE_ESCALATED');

-- CreateEnum
CREATE TYPE "ComplianceHoldStatus" AS ENUM ('ACTIVE', 'RELEASED');

-- CreateTable
CREATE TABLE "sanctions_source_snapshots" (
    "id" TEXT NOT NULL,
    "source_key" TEXT NOT NULL,
    "source_url" TEXT NOT NULL,
    "retrieved_at" TIMESTAMP(3) NOT NULL,
    "official_last_updated" TIMESTAMP(3),
    "checksum" TEXT NOT NULL,
    "content_type" TEXT NOT NULL,
    "parser_version" TEXT NOT NULL,
    "schema_version" TEXT NOT NULL,
    "record_count" INTEGER NOT NULL,
    "status" "SanctionsSnapshotStatus" NOT NULL DEFAULT 'PENDING',
    "error_category" TEXT,
    "previous_snapshot_id" TEXT,
    "activated_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sanctions_source_snapshots_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sanctions_entries" (
    "id" TEXT NOT NULL,
    "snapshot_id" TEXT NOT NULL,
    "source_unique_id" TEXT NOT NULL,
    "target_type" TEXT NOT NULL,
    "primary_name" TEXT NOT NULL,
    "designation_date" TIMESTAMP(3),
    "dates_of_birth" JSONB,
    "nationalities" JSONB,
    "statement_of_reasons" TEXT,
    "source_url" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sanctions_entries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sanctions_names" (
    "id" TEXT NOT NULL,
    "entry_id" TEXT NOT NULL,
    "name_type" "SanctionsNameType" NOT NULL,
    "full_name" TEXT NOT NULL,
    "script" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sanctions_names_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sanctions_addresses" (
    "id" TEXT NOT NULL,
    "entry_id" TEXT NOT NULL,
    "address_line" TEXT NOT NULL,
    "country" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sanctions_addresses_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sanctions_identifiers" (
    "id" TEXT NOT NULL,
    "entry_id" TEXT NOT NULL,
    "type" "SanctionsIdentifierType" NOT NULL,
    "value" TEXT NOT NULL,
    "country" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sanctions_identifiers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sanctions_regime_links" (
    "id" TEXT NOT NULL,
    "entry_id" TEXT NOT NULL,
    "regime" TEXT NOT NULL,
    "designation_source" TEXT,
    "sanctions_imposed" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sanctions_regime_links_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sanctions_import_runs" (
    "id" TEXT NOT NULL,
    "source_key" TEXT NOT NULL,
    "status" "SanctionsImportRunStatus" NOT NULL DEFAULT 'STARTED',
    "snapshot_id" TEXT,
    "started_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finished_at" TIMESTAMP(3),
    "record_count" INTEGER,
    "added_count" INTEGER,
    "updated_count" INTEGER,
    "removed_count" INTEGER,
    "error_category" TEXT,
    "message" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sanctions_import_runs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sanctions_dataset_diffs" (
    "id" TEXT NOT NULL,
    "from_snapshot_id" TEXT,
    "to_snapshot_id" TEXT NOT NULL,
    "added_ids" JSONB NOT NULL,
    "updated_ids" JSONB NOT NULL,
    "removed_ids" JSONB NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sanctions_dataset_diffs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sanctions_monitoring_subscriptions" (
    "id" TEXT NOT NULL,
    "firm_id" TEXT NOT NULL,
    "subject_id" TEXT NOT NULL,
    "case_id" TEXT,
    "screening_input_snapshot" JSONB NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "last_evaluated_snapshot_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "sanctions_monitoring_subscriptions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "compliance_holds" (
    "id" TEXT NOT NULL,
    "firm_id" TEXT NOT NULL,
    "case_id" TEXT,
    "matter_id" TEXT,
    "type" "ComplianceHoldType" NOT NULL,
    "status" "ComplianceHoldStatus" NOT NULL DEFAULT 'ACTIVE',
    "reason" TEXT NOT NULL,
    "policy_key" TEXT NOT NULL,
    "applied_by_id" TEXT NOT NULL,
    "released_by_id" TEXT,
    "release_reason" TEXT,
    "applied_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "released_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "compliance_holds_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "sanctions_source_snapshots_source_key_status_idx" ON "sanctions_source_snapshots"("source_key", "status");

-- CreateIndex
CREATE INDEX "sanctions_source_snapshots_status_idx" ON "sanctions_source_snapshots"("status");

-- CreateIndex
CREATE INDEX "sanctions_entries_snapshot_id_idx" ON "sanctions_entries"("snapshot_id");

-- CreateIndex
CREATE INDEX "sanctions_entries_snapshot_id_source_unique_id_idx" ON "sanctions_entries"("snapshot_id", "source_unique_id");

-- CreateIndex
CREATE INDEX "sanctions_names_entry_id_idx" ON "sanctions_names"("entry_id");

-- CreateIndex
CREATE INDEX "sanctions_addresses_entry_id_idx" ON "sanctions_addresses"("entry_id");

-- CreateIndex
CREATE INDEX "sanctions_identifiers_entry_id_idx" ON "sanctions_identifiers"("entry_id");

-- CreateIndex
CREATE INDEX "sanctions_regime_links_entry_id_idx" ON "sanctions_regime_links"("entry_id");

-- CreateIndex
CREATE INDEX "sanctions_import_runs_source_key_status_idx" ON "sanctions_import_runs"("source_key", "status");

-- CreateIndex
CREATE INDEX "sanctions_dataset_diffs_to_snapshot_id_idx" ON "sanctions_dataset_diffs"("to_snapshot_id");

-- CreateIndex
CREATE INDEX "sanctions_monitoring_subscriptions_firm_id_idx" ON "sanctions_monitoring_subscriptions"("firm_id");

-- CreateIndex
CREATE INDEX "sanctions_monitoring_subscriptions_firm_id_subject_id_idx" ON "sanctions_monitoring_subscriptions"("firm_id", "subject_id");

-- CreateIndex
CREATE INDEX "sanctions_monitoring_subscriptions_firm_id_active_idx" ON "sanctions_monitoring_subscriptions"("firm_id", "active");

-- CreateIndex
CREATE INDEX "compliance_holds_firm_id_idx" ON "compliance_holds"("firm_id");

-- CreateIndex
CREATE INDEX "compliance_holds_firm_id_matter_id_idx" ON "compliance_holds"("firm_id", "matter_id");

-- CreateIndex
CREATE INDEX "compliance_holds_firm_id_status_idx" ON "compliance_holds"("firm_id", "status");

