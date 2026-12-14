-- Parcours commercial en 5 statuts : Dossier créé → Attente devis → Attente d'approbation client → Approuvée client → Commande client.
-- Le dossier est créé avec l'e-mail du client et son numéro seulement : destination et contenu sont saisis ensuite (demande client).

-- Groupage / conteneur plein (liste), CBM, pièces justificatives
CREATE TYPE "mode_expedition" AS ENUM ('groupage', 'conteneur_plein');
CREATE TYPE "type_piece" AS ENUM ('devis', 'validation_client');

-- Statuts : « quotation » devient « attente_approbation » (devis envoyé), avec deux nouveaux statuts autour.
-- Les dossiers et l'historique existants gardent leur étape.
CREATE TYPE "statut_dossier_new" AS ENUM ('creation_dossier', 'attente_devis', 'attente_approbation', 'approuve_client', 'commande_client', 'paiement_fournisseur', 'reception_marchandise', 'mise_fob', 'transit_maritime', 'arrivee_port', 'dedouanement', 'en_entrepot', 'livre');
ALTER TABLE "dossiers" ALTER COLUMN "statut" DROP DEFAULT;
ALTER TABLE "dossiers" ALTER COLUMN "statut" TYPE "statut_dossier_new"
  USING (CASE "statut"::text WHEN 'quotation' THEN 'attente_approbation' ELSE "statut"::text END)::"statut_dossier_new";
ALTER TABLE "etapes_dossier" ALTER COLUMN "statut" TYPE "statut_dossier_new"
  USING (CASE "statut"::text WHEN 'quotation' THEN 'attente_approbation' ELSE "statut"::text END)::"statut_dossier_new";
ALTER TYPE "statut_dossier" RENAME TO "statut_dossier_old";
ALTER TYPE "statut_dossier_new" RENAME TO "statut_dossier";
DROP TYPE "statut_dossier_old";
ALTER TABLE "dossiers" ALTER COLUMN "statut" SET DEFAULT 'creation_dossier';

-- L'ancien texte libre « Groupage » devient la liste Groupage / Conteneur plein
ALTER TABLE "dossiers"
  ADD COLUMN "mode_expedition" "mode_expedition",
  ADD COLUMN "cbm" DOUBLE PRECISION,
  ALTER COLUMN "pays_id" DROP NOT NULL,
  ALTER COLUMN "contenu" DROP NOT NULL;
UPDATE "dossiers" SET "mode_expedition" = 'groupage' WHERE "groupage" IS NOT NULL AND btrim("groupage") <> '';
ALTER TABLE "dossiers" DROP COLUMN "groupage";

-- Pièces justificatives (privées, une par type et par dossier)
CREATE TABLE "pieces_dossier" (
    "id" SERIAL NOT NULL,
    "dossier_id" INTEGER NOT NULL,
    "type" "type_piece" NOT NULL,
    "nom_fichier" TEXT NOT NULL,
    "type_mime" TEXT NOT NULL,
    "taille" INTEGER NOT NULL,
    "contenu" BYTEA NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "pieces_dossier_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "pieces_dossier_dossier_id_type_key" ON "pieces_dossier"("dossier_id", "type");
ALTER TABLE "pieces_dossier" ADD CONSTRAINT "pieces_dossier_dossier_id_fkey" FOREIGN KEY ("dossier_id") REFERENCES "dossiers"("id") ON DELETE CASCADE ON UPDATE CASCADE;
