-- CreateEnum
CREATE TYPE "DocumentVersionStatus" AS ENUM ('ACTIVE', 'SUPERSEDED', 'QUARANTINED', 'DELETED');

-- CreateEnum
CREATE TYPE "RetentionDisposition" AS ENUM ('REVIEW', 'RETAIN', 'DESTROY', 'TRANSFER');

-- CreateEnum
CREATE TYPE "DocumentShareStatus" AS ENUM ('ACTIVE', 'REVOKED', 'EXPIRED');

-- CreateTable
CREATE TABLE "document_versions" (
    "id" TEXT NOT NULL,
    "firm_id" TEXT NOT NULL,
    "document_id" TEXT NOT NULL,
    "version_number" INTEGER NOT NULL,
    "storage_key" TEXT NOT NULL,
    "bucket" TEXT NOT NULL DEFAULT 'documents',
    "original_file_name" TEXT NOT NULL,
    "mime_type" TEXT NOT NULL,
    "size_bytes" INTEGER,
    "checksum" TEXT,
    "status" "DocumentVersionStatus" NOT NULL DEFAULT 'ACTIVE',
    "note" TEXT,
    "uploaded_by_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "document_versions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "document_retention" (
    "id" TEXT NOT NULL,
    "firm_id" TEXT NOT NULL,
    "document_id" TEXT NOT NULL,
    "classification" TEXT NOT NULL,
    "review_at" TIMESTAMP(3),
    "disposition" "RetentionDisposition" NOT NULL DEFAULT 'REVIEW',
    "review_note" TEXT,
    "legal_hold" BOOLEAN NOT NULL DEFAULT false,
    "legal_hold_reason" TEXT,
    "legal_hold_set_at" TIMESTAMP(3),
    "legal_hold_set_by_id" TEXT,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "document_retention_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "document_shares" (
    "id" TEXT NOT NULL,
    "firm_id" TEXT NOT NULL,
    "document_id" TEXT NOT NULL,
    "token_hash" TEXT NOT NULL,
    "status" "DocumentShareStatus" NOT NULL DEFAULT 'ACTIVE',
    "expires_at" TIMESTAMP(3) NOT NULL,
    "maximum_downloads" INTEGER,
    "download_count" INTEGER NOT NULL DEFAULT 0,
    "recipient_email_hash" TEXT,
    "note" TEXT,
    "created_by_id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "revoked_at" TIMESTAMP(3),
    "revoked_by_id" TEXT,

    CONSTRAINT "document_shares_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "document_versions_firm_id_document_id_created_at_idx" ON "document_versions"("firm_id", "document_id", "created_at");

-- CreateIndex
CREATE INDEX "document_versions_document_id_status_idx" ON "document_versions"("document_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "document_versions_document_id_version_number_key" ON "document_versions"("document_id", "version_number");

-- CreateIndex
CREATE UNIQUE INDEX "document_retention_document_id_key" ON "document_retention"("document_id");

-- CreateIndex
CREATE INDEX "document_retention_firm_id_review_at_idx" ON "document_retention"("firm_id", "review_at");

-- CreateIndex
CREATE INDEX "document_retention_firm_id_legal_hold_idx" ON "document_retention"("firm_id", "legal_hold");

-- CreateIndex
CREATE UNIQUE INDEX "document_shares_token_hash_key" ON "document_shares"("token_hash");

-- CreateIndex
CREATE INDEX "document_shares_firm_id_document_id_status_idx" ON "document_shares"("firm_id", "document_id", "status");

-- CreateIndex
CREATE INDEX "document_shares_expires_at_status_idx" ON "document_shares"("expires_at", "status");

-- AddForeignKey
ALTER TABLE "document_versions" ADD CONSTRAINT "document_versions_document_id_fkey" FOREIGN KEY ("document_id") REFERENCES "documents"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "document_versions" ADD CONSTRAINT "document_versions_uploaded_by_id_fkey" FOREIGN KEY ("uploaded_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "document_retention" ADD CONSTRAINT "document_retention_document_id_fkey" FOREIGN KEY ("document_id") REFERENCES "documents"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "document_retention" ADD CONSTRAINT "document_retention_legal_hold_set_by_id_fkey" FOREIGN KEY ("legal_hold_set_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "document_shares" ADD CONSTRAINT "document_shares_document_id_fkey" FOREIGN KEY ("document_id") REFERENCES "documents"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "document_shares" ADD CONSTRAINT "document_shares_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "document_shares" ADD CONSTRAINT "document_shares_revoked_by_id_fkey" FOREIGN KEY ("revoked_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

