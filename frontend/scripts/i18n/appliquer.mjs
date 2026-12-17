/**
 * Réimporte les textes anglais corrigés (JSON produit par tableur.py import).
 * Usage : node scripts/i18n/appliquer.mjs corrections.json
 * Format : [{ "cle": "...", "en": "..." }, ...]
 */
import fs from "node:fs";
import { ecrireTextesAnglais } from "./textes.mjs";

const fichier = process.argv[2];
if (!fichier) {
  console.error("Usage : node scripts/i18n/appliquer.mjs corrections.json");
  process.exit(1);
}
const lignes = JSON.parse(fs.readFileSync(fichier, "utf8"));
const { modifies, inconnues } = ecrireTextesAnglais(Object.fromEntries(lignes.map((l) => [l.cle, l.en])));
console.log(`${modifies} texte(s) anglais modifié(s).`);
if (inconnues.length) {
  console.warn(`${inconnues.length} clé(s) introuvable(s) dans le code (texte supprimé ou déplacé depuis l'export) :`);
  for (const c of inconnues) console.warn(`  - ${c}`);
  process.exitCode = 2;
}
