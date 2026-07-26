-- CreateEnum
CREATE TYPE "KeyDateStatus" AS ENUM ('ON_TRACK', 'AT_RISK', 'OVERDUE', 'BREACH');

-- AlterTable
ALTER TABLE "matters" ADD COLUMN     "client_partner_id" TEXT,
ADD COLUMN     "matter_manager_id" TEXT,
ADD COLUMN     "matter_partner_id" TEXT;

-- CreateTable
CREATE TABLE "key_dates" (
    "id" TEXT NOT NULL,
    "matter_id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "due_date" TIMESTAMP(3) NOT NULL,
    "status" "KeyDateStatus" NOT NULL DEFAULT 'ON_TRACK',
    "key_date_owner_id" TEXT NOT NULL,
    "priority" TEXT NOT NULL DEFAULT 'NORMAL',
    "completed_at" TIMESTAMP(3),
    "breached_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "key_dates_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "key_dates_matter_id_idx" ON "key_dates"("matter_id");

-- CreateIndex
CREATE INDEX "key_dates_status_idx" ON "key_dates"("status");

-- CreateIndex
CREATE INDEX "key_dates_due_date_idx" ON "key_dates"("due_date");

-- CreateIndex
CREATE INDEX "key_dates_key_date_owner_id_idx" ON "key_dates"("key_date_owner_id");

-- AddForeignKey
ALTER TABLE "matters" ADD CONSTRAINT "matters_matter_manager_id_fkey" FOREIGN KEY ("matter_manager_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "matters" ADD CONSTRAINT "matters_matter_partner_id_fkey" FOREIGN KEY ("matter_partner_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "matters" ADD CONSTRAINT "matters_client_partner_id_fkey" FOREIGN KEY ("client_partner_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "key_dates" ADD CONSTRAINT "key_dates_matter_id_fkey" FOREIGN KEY ("matter_id") REFERENCES "matters"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "key_dates" ADD CONSTRAINT "key_dates_key_date_owner_id_fkey" FOREIGN KEY ("key_date_owner_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

