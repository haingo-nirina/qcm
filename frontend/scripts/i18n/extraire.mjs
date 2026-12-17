/**
 * Exporte tous les textes FR/EN du site en JSON (étape 1 du tableur de traduction).
 * Usage : node scripts/i18n/extraire.mjs > textes.json
 */
import { lireTextes } from "./textes.mjs";

process.stdout.write(JSON.stringify(lireTextes(), null, 2) + "\n");
