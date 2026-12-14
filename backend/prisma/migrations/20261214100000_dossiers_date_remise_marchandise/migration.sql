-- Mise à FOB : le « N° dossier posteur » est remplacé par la date de remise de la marchandise.
ALTER TABLE "dossiers" DROP COLUMN "numero_dossier_posteur",
  ADD COLUMN "date_remise_marchandise" DATE;
