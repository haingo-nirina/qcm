-- Étape Importation : date d'acheminement, date de récupération (séparée de la date de livraison) et pièce jointe facultative.
ALTER TYPE "type_piece" ADD VALUE 'importation';
ALTER TABLE "dossiers" ADD COLUMN "date_acheminement" DATE;
ALTER TABLE "dossiers" ADD COLUMN "date_recuperation" DATE;
