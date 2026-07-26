-- CreateEnum
CREATE TYPE "DocumentScanStatus" AS ENUM ('PENDING', 'CLEAN', 'INFECTED', 'ERROR', 'SKIPPED');

-- AlterTable
ALTER TABLE "document_versions" ADD COLUMN     "scan_reference" TEXT,
ADD COLUMN     "scan_status" "DocumentScanStatus" NOT NULL DEFAULT 'SKIPPED',
ADD COLUMN     "scanned_at" TIMESTAMP(3);

