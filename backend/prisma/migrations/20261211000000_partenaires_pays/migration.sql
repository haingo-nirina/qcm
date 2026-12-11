-- Pays couverts par un compte « partenaire » (vide = tous les pays : les comptes existants gardent l'accès à tous les dossiers).
-- AlterTable
ALTER TABLE "administrateurs" ADD COLUMN     "pays_ids" INTEGER[] DEFAULT ARRAY[]::INTEGER[];
