-- Un partenaire traite désormais toujours au moins un pays (une liste vide ne signifie plus « tous les pays »).
-- Les partenaires existants sans pays gardent leur accès : on leur coche explicitement tous les pays.
UPDATE "administrateurs"
SET "pays_ids" = COALESCE((SELECT array_agg("id" ORDER BY "id") FROM "pays"), ARRAY[]::INTEGER[])
WHERE "role" = 'partenaire' AND cardinality("pays_ids") = 0;
