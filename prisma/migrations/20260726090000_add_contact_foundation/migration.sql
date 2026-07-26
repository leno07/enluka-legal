-- CreateEnum
CREATE TYPE "ContactType" AS ENUM ('PERSON', 'ORGANISATION');

-- AlterTable
ALTER TABLE "matters" ADD COLUMN     "client_id" TEXT;

-- CreateTable
CREATE TABLE "contacts" (
    "id" TEXT NOT NULL,
    "firm_id" TEXT NOT NULL,
    "type" "ContactType" NOT NULL DEFAULT 'PERSON',
    "display_name" TEXT NOT NULL,
    "first_name" TEXT,
    "last_name" TEXT,
    "organisation_name" TEXT,
    "email" TEXT,
    "phone" TEXT,
    "address" JSONB,
    "archived_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "contacts_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "contacts_firm_id_display_name_idx" ON "contacts"("firm_id", "display_name");

-- CreateIndex
CREATE INDEX "contacts_firm_id_email_idx" ON "contacts"("firm_id", "email");

-- CreateIndex
CREATE INDEX "contacts_firm_id_archived_at_idx" ON "contacts"("firm_id", "archived_at");

-- CreateIndex
CREATE INDEX "matters_client_id_idx" ON "matters"("client_id");

-- AddForeignKey
ALTER TABLE "matters" ADD CONSTRAINT "matters_client_id_fkey" FOREIGN KEY ("client_id") REFERENCES "contacts"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contacts" ADD CONSTRAINT "contacts_firm_id_fkey" FOREIGN KEY ("firm_id") REFERENCES "firms"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

