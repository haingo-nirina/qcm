-- Partenaire (Mise à FOB) : dates d'arrivée au port estimée et réelle.
ALTER TABLE "dossiers" ADD COLUMN "arrivee_port_estimee" DATE,
  ADD COLUMN "arrivee_port_reelle" DATE;
