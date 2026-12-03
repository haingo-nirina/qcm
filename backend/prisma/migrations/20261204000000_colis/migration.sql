-- CreateEnum
CREATE TYPE "statut_colis" AS ENUM ('recu_entrepot', 'expedie', 'arrive_madagascar', 'en_dedouanement', 'disponible', 'livre');

-- CreateEnum
CREATE TYPE "mode_transport" AS ENUM ('maritime', 'aerien');

-- CreateEnum
CREATE TYPE "lieu_arrivee" AS ENUM ('toamasina', 'ivato');

-- CreateTable
CREATE TABLE "colis" (
    "id" SERIAL NOT NULL,
    "utilisateur_id" INTEGER NOT NULL,
    "pays_id" INTEGER NOT NULL,
    "description" TEXT,
    "nombre_cartons" INTEGER NOT NULL,
    "poids_kg" DOUBLE PRECISION,
    "volume_m3" DOUBLE PRECISION,
    "photo_url" TEXT,
    "mode_transport" "mode_transport",
    "lieu_arrivee" "lieu_arrivee",
    "arrivee_estimee" DATE,
    "statut" "statut_colis" NOT NULL DEFAULT 'recu_entrepot',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "colis_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "etapes_colis" (
    "id" SERIAL NOT NULL,
    "colis_id" INTEGER NOT NULL,
    "statut" "statut_colis" NOT NULL,
    "commentaire" TEXT,
    "date" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "notifie_le" TIMESTAMPTZ(3),

    CONSTRAINT "etapes_colis_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "colis_utilisateur_id_statut_idx" ON "colis"("utilisateur_id", "statut");

-- CreateIndex
CREATE INDEX "colis_statut_idx" ON "colis"("statut");

-- CreateIndex
CREATE INDEX "etapes_colis_colis_id_date_idx" ON "etapes_colis"("colis_id", "date");

-- AddForeignKey
ALTER TABLE "colis" ADD CONSTRAINT "colis_utilisateur_id_fkey" FOREIGN KEY ("utilisateur_id") REFERENCES "utilisateurs"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "colis" ADD CONSTRAINT "colis_pays_id_fkey" FOREIGN KEY ("pays_id") REFERENCES "pays"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "etapes_colis" ADD CONSTRAINT "etapes_colis_colis_id_fkey" FOREIGN KEY ("colis_id") REFERENCES "colis"("id") ON DELETE CASCADE ON UPDATE CASCADE;

