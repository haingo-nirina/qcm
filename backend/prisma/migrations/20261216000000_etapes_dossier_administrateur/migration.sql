-- Historique des dossiers : membre de l'équipe qui a créé le dossier ou validé chaque statut.
-- Les étapes existantes restent sans auteur (null).
ALTER TABLE "etapes_dossier" ADD COLUMN "administrateur_id" INTEGER;

CREATE INDEX "etapes_dossier_administrateur_id_idx" ON "etapes_dossier"("administrateur_id");

ALTER TABLE "etapes_dossier" ADD CONSTRAINT "etapes_dossier_administrateur_id_fkey" FOREIGN KEY ("administrateur_id") REFERENCES "administrateurs"("id") ON DELETE SET NULL ON UPDATE CASCADE;
