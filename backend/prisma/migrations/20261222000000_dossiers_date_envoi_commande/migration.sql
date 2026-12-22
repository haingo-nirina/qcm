-- Étape commerciale : bloc « Envoi demande » sous « Commande client » (date d'envoi de la commande marchandise).
ALTER TABLE "dossiers" ADD COLUMN "date_envoi_commande" DATE;
