-- CreateTable
CREATE TABLE "ai_document_chunks" (
    "id" TEXT NOT NULL,
    "firm_id" TEXT NOT NULL,
    "matter_id" TEXT,
    "document_id" TEXT NOT NULL,
    "document_version_id" TEXT NOT NULL,
    "ordinal" INTEGER NOT NULL,
    "locator" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "token_estimate" INTEGER NOT NULL,
    "indexed_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ai_document_chunks_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ai_document_chunks_firm_id_idx" ON "ai_document_chunks"("firm_id");

-- CreateIndex
CREATE INDEX "ai_document_chunks_firm_id_matter_id_idx" ON "ai_document_chunks"("firm_id", "matter_id");

-- CreateIndex
CREATE INDEX "ai_document_chunks_firm_id_document_version_id_idx" ON "ai_document_chunks"("firm_id", "document_version_id");

-- CreateIndex
CREATE UNIQUE INDEX "ai_document_chunks_document_version_id_ordinal_key" ON "ai_document_chunks"("document_version_id", "ordinal");

