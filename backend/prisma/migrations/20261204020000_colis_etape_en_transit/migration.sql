-- Suivi des colis en 7 étapes : ajout de « Marchandise en cours d'acheminement » (In Transit)
-- entre le départ du navire (expedie) et son arrivée (arrive_madagascar).
ALTER TYPE "statut_colis" ADD VALUE 'en_transit' AFTER 'expedie';
