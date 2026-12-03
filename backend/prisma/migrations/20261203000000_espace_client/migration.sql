-- CreateEnum
CREATE TYPE "objet_code_otp" AS ENUM ('inscription', 'mot_de_passe');

-- AlterTable
ALTER TABLE "utilisateurs" ADD COLUMN     "prenom" TEXT,
ADD COLUMN     "shipping_mark" TEXT,
ADD COLUMN     "societe" TEXT;

-- CreateTable
CREATE TABLE "codes_otp" (
    "id" SERIAL NOT NULL,
    "email" TEXT NOT NULL,
    "objet" "objet_code_otp" NOT NULL,
    "code_hash" CHAR(64) NOT NULL,
    "tentatives" INTEGER NOT NULL DEFAULT 0,
    "inscription" JSONB,
    "expire_le" TIMESTAMPTZ(3) NOT NULL,
    "envoye_le" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "codes_otp_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "codes_otp_expire_le_idx" ON "codes_otp"("expire_le");

-- CreateIndex
CREATE UNIQUE INDEX "codes_otp_email_objet_key" ON "codes_otp"("email", "objet");

-- CreateIndex
CREATE UNIQUE INDEX "utilisateurs_shipping_mark_key" ON "utilisateurs"("shipping_mark");
