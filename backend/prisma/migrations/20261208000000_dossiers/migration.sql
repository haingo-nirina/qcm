-- Suivi par DOSSIER (processus du DG) : le colis devient un dossier en 11 statuts répartis en 3 grandes étapes
-- (Commercial → Partenaire → Importation). Le statut est calculé à partir des informations saisies.
-- Les colis existants sont repris : leurs statuts sont convertis et les champs déclencheurs sont remplis
-- (dates tirées de l'historique, références « REPRISE ») pour qu'ils ne reculent pas au prochain enregistrement.

-- Rôles de l'équipe dossiers
ALTER TYPE "role_admin" ADD VALUE 'commercial';
ALTER TYPE "role_admin" ADD VALUE 'partenaire';
ALTER TYPE "role_admin" ADD VALUE 'importation';

-- CreateEnum
CREATE TYPE "statut_dossier" AS ENUM ('creation_dossier', 'quotation', 'commande_client', 'paiement_fournisseur', 'reception_marchandise', 'mise_fob', 'transit_maritime', 'arrivee_port', 'dedouanement', 'en_entrepot', 'livre');

-- colis → dossiers
ALTER TABLE "colis" RENAME TO "dossiers";
ALTER SEQUENCE "colis_id_seq" RENAME TO "dossiers_id_seq";
ALTER TABLE "dossiers" RENAME CONSTRAINT "colis_pkey" TO "dossiers_pkey";
ALTER TABLE "dossiers" RENAME CONSTRAINT "colis_utilisateur_id_fkey" TO "dossiers_utilisateur_id_fkey";
ALTER TABLE "dossiers" RENAME CONSTRAINT "colis_pays_id_fkey" TO "dossiers_pays_id_fkey";
DROP INDEX "colis_utilisateur_id_statut_idx";
DROP INDEX "colis_statut_idx";

ALTER TABLE "dossiers" RENAME COLUMN "description" TO "contenu";
ALTER TABLE "dossiers" ALTER COLUMN "nombre_cartons" DROP NOT NULL;
ALTER TABLE "dossiers"
  ADD COLUMN "numero" TEXT,
  ADD COLUMN "numero_devis" TEXT,
  ADD COLUMN "date_devis" DATE,
  ADD COLUMN "groupage" TEXT,
  ADD COLUMN "reference_acceptation" TEXT,
  ADD COLUMN "date_acceptation" DATE,
  ADD COLUMN "reference_paiement" TEXT,
  ADD COLUMN "date_paiement" DATE,
  ADD COLUMN "numero_bon_reception" TEXT,
  ADD COLUMN "date_reception" DATE,
  ADD COLUMN "depart_estime" DATE,
  ADD COLUMN "numero_dossier_posteur" TEXT,
  ADD COLUMN "connaissement" TEXT,
  ADD COLUMN "date_arrivee_port" DATE,
  ADD COLUMN "date_dedouanement" DATE,
  ADD COLUMN "date_entreposage" DATE,
  ADD COLUMN "date_livraison" DATE,
  ADD COLUMN "information" TEXT;

ALTER TABLE "dossiers" ALTER COLUMN "statut" DROP DEFAULT;
ALTER TABLE "dossiers" ALTER COLUMN "statut" TYPE "statut_dossier" USING (
  CASE "statut"::text
    WHEN 'recu_entrepot' THEN 'reception_marchandise'
    WHEN 'expedie' THEN 'transit_maritime'
    WHEN 'en_transit' THEN 'transit_maritime'
    WHEN 'arrive_madagascar' THEN 'arrivee_port'
    WHEN 'en_dedouanement' THEN 'dedouanement'
    WHEN 'disponible' THEN 'en_entrepot'
    ELSE 'livre'
  END
)::"statut_dossier";
ALTER TABLE "dossiers" ALTER COLUMN "statut" SET DEFAULT 'creation_dossier';

-- etapes_colis → etapes_dossier
ALTER TABLE "etapes_colis" RENAME TO "etapes_dossier";
ALTER SEQUENCE "etapes_colis_id_seq" RENAME TO "etapes_dossier_id_seq";
ALTER TABLE "etapes_dossier" RENAME CONSTRAINT "etapes_colis_pkey" TO "etapes_dossier_pkey";
ALTER TABLE "etapes_dossier" RENAME CONSTRAINT "etapes_colis_colis_id_fkey" TO "etapes_dossier_dossier_id_fkey";
DROP INDEX "etapes_colis_colis_id_date_idx";
ALTER TABLE "etapes_dossier" RENAME COLUMN "colis_id" TO "dossier_id";
ALTER TABLE "etapes_dossier" ALTER COLUMN "statut" TYPE "statut_dossier" USING (
  CASE "statut"::text
    WHEN 'recu_entrepot' THEN 'reception_marchandise'
    WHEN 'expedie' THEN 'transit_maritime'
    WHEN 'en_transit' THEN 'transit_maritime'
    WHEN 'arrive_madagascar' THEN 'arrivee_port'
    WHEN 'en_dedouanement' THEN 'dedouanement'
    WHEN 'disponible' THEN 'en_entrepot'
    ELSE 'livre'
  END
)::"statut_dossier";
DROP TYPE "statut_colis";

-- Reprise : numéro, étapes commerciales et partenaire (un ancien colis était déjà reçu à l'entrepôt)
UPDATE "dossiers" d SET
  "numero" = 'QCM-' || to_char(d."created_at", 'YY') || '-' || lpad(d."id"::text, 4, '0'),
  "contenu" = COALESCE(d."contenu", 'Marchandise'),
  "numero_devis" = 'REPRISE', "date_devis" = d."created_at"::date,
  "reference_acceptation" = 'REPRISE', "date_acceptation" = d."created_at"::date,
  "reference_paiement" = 'REPRISE', "date_paiement" = d."created_at"::date,
  "numero_bon_reception" = 'REPRISE',
  "date_reception" = COALESCE((SELECT min(e."date")::date FROM "etapes_dossier" e WHERE e."dossier_id" = d."id" AND e."statut" = 'reception_marchandise'), d."created_at"::date);

-- Champ déclencheur de chaque statut atteint, daté par l'historique
UPDATE "dossiers" d SET
  "depart_estime" = COALESCE((SELECT min(e."date")::date FROM "etapes_dossier" e WHERE e."dossier_id" = d."id" AND e."statut" = 'transit_maritime'), d."updated_at"::date),
  "connaissement" = 'REPRISE'
WHERE d."statut" >= 'transit_maritime';
UPDATE "dossiers" d SET "date_arrivee_port" = COALESCE((SELECT min(e."date")::date FROM "etapes_dossier" e WHERE e."dossier_id" = d."id" AND e."statut" = 'arrivee_port'), d."updated_at"::date)
WHERE d."statut" >= 'arrivee_port';
UPDATE "dossiers" d SET "date_dedouanement" = COALESCE((SELECT min(e."date")::date FROM "etapes_dossier" e WHERE e."dossier_id" = d."id" AND e."statut" = 'dedouanement'), d."updated_at"::date)
WHERE d."statut" >= 'dedouanement';
UPDATE "dossiers" d SET "date_entreposage" = COALESCE((SELECT min(e."date")::date FROM "etapes_dossier" e WHERE e."dossier_id" = d."id" AND e."statut" = 'en_entrepot'), d."updated_at"::date)
WHERE d."statut" >= 'en_entrepot';
UPDATE "dossiers" d SET "date_livraison" = COALESCE((SELECT min(e."date")::date FROM "etapes_dossier" e WHERE e."dossier_id" = d."id" AND e."statut" = 'livre'), d."updated_at"::date)
WHERE d."statut" = 'livre';

ALTER TABLE "dossiers" ALTER COLUMN "numero" SET NOT NULL;
ALTER TABLE "dossiers" ALTER COLUMN "contenu" SET NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "dossiers_numero_key" ON "dossiers"("numero");
CREATE INDEX "dossiers_utilisateur_id_statut_idx" ON "dossiers"("utilisateur_id", "statut");
CREATE INDEX "dossiers_statut_idx" ON "dossiers"("statut");
CREATE INDEX "etapes_dossier_dossier_id_date_idx" ON "etapes_dossier"("dossier_id", "date");
