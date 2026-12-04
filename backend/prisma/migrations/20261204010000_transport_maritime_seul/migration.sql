-- Transport uniquement maritime : plus de mode de transport ni de lieu d'arrivée (Toamasina / Ivato)
ALTER TABLE "colis" DROP COLUMN "mode_transport",
DROP COLUMN "lieu_arrivee";

-- DropEnum
DROP TYPE "mode_transport";

-- DropEnum
DROP TYPE "lieu_arrivee";
