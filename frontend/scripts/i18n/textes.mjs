/**
 * Lecture / écriture des textes traduits du site (partagé par extraire.mjs et appliquer.mjs).
 *
 * Deux sources :
 *  - src/i18n/dictionnaires/{fr,en}.json   → clé « json:accueil.hero.titre »
 *  - src/content/*.ts et src/config/site.ts : chaque objet { fr: …, en: … }
 *                                           → clé « content/services.ts#services[0].titre »
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";

export const RACINE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const DICOS = path.join(RACINE, "src/i18n/dictionnaires");
const FICHIERS_TS = [
  ...fs
    .readdirSync(path.join(RACINE, "src/content"))
    .filter((f) => f.endsWith(".ts"))
    .sort()
    .map((f) => `content/${f}`),
  "config/site.ts",
];

// ---------- Dictionnaires JSON ----------

function aplatir(obj, prefixe = "", sortie = {}) {
  for (const [k, v] of Object.entries(obj)) {
    const cle = prefixe ? `${prefixe}.${k}` : k;
    if (v && typeof v === "object") aplatir(v, cle, sortie);
    else sortie[cle] = v;
  }
  return sortie;
}

const lireDico = (l) => JSON.parse(fs.readFileSync(path.join(DICOS, `${l}.json`), "utf8"));

/** Écrit un dictionnaire comme les fichiers existants : indentation 2, espaces insécables en  . */
function ecrireDico(l, obj) {
  const texte = JSON.stringify(obj, null, 2).replaceAll(" ", "\\u00a0") + "\n";
  fs.writeFileSync(path.join(DICOS, `${l}.json`), texte);
}

// ---------- Fichiers TypeScript ----------

const nomPropriete = (n) => (n && (ts.isIdentifier(n) || ts.isStringLiteral(n)) ? n.text : null);

/** Chemin lisible d'un nœud : services[0].titre, engagements[2]… */
function cheminNoeud(noeud) {
  const morceaux = [];
  let n = noeud;
  while (n && !ts.isSourceFile(n)) {
    const parent = n.parent;
    if (ts.isPropertyAssignment(n)) morceaux.unshift(`.${nomPropriete(n.name)}`);
    else if (ts.isVariableDeclaration(n)) morceaux.unshift(n.name.getText());
    else if (parent && ts.isArrayLiteralExpression(parent)) morceaux.unshift(`[${parent.elements.indexOf(n)}]`);
    n = parent;
  }
  return morceaux.join("").replace(/^\./, "");
}

const estTexte = (n) => n && (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n));

/** Tous les couples { fr, en } d'un fichier TS, avec la position du texte anglais (pour le remplacer). */
function couplesFichier(relatif) {
  const fichier = path.join(RACINE, "src", relatif);
  const source = ts.createSourceFile(fichier, fs.readFileSync(fichier, "utf8"), ts.ScriptTarget.Latest, true);
  const couples = [];
  const visiter = (n) => {
    if (ts.isObjectLiteralExpression(n)) {
      const props = Object.fromEntries(
        n.properties.filter(ts.isPropertyAssignment).map((p) => [nomPropriete(p.name), p.initializer]),
      );
      if (props.fr && props.en) {
        const base = `${relatif}#${cheminNoeud(n)}`;
        if (estTexte(props.fr) && estTexte(props.en)) {
          couples.push({ cle: base, fr: props.fr.text, en: props.en.text, noeudEn: props.en });
        } else if (ts.isArrayLiteralExpression(props.fr) && ts.isArrayLiteralExpression(props.en)) {
          props.fr.elements.forEach((el, i) => {
            const enEl = props.en.elements[i];
            if (estTexte(el) && estTexte(enEl))
              couples.push({ cle: `${base}[${i}]`, fr: el.text, en: enEl.text, noeudEn: enEl });
          });
        }
      }
    }
    ts.forEachChild(n, visiter);
  };
  visiter(source);
  return { source, couples };
}

// ---------- API ----------

/** Toutes les lignes { cle, fr, en } dans l'ordre du site. */
export function lireTextes() {
  const fr = aplatir(lireDico("fr"));
  const en = aplatir(lireDico("en"));
  const lignes = Object.keys(fr).map((k) => ({ cle: `json:${k}`, fr: fr[k], en: en[k] ?? "" }));
  for (const relatif of FICHIERS_TS) {
    for (const { cle, fr: f, en: e } of couplesFichier(relatif).couples) lignes.push({ cle, fr: f, en: e });
  }
  return lignes;
}

/**
 * Applique des textes anglais { cle: nouveauTexte }.
 * Retourne { modifies, inconnues } ; ne touche qu'aux textes anglais.
 */
export function ecrireTextesAnglais(nouveaux) {
  const restantes = new Map(Object.entries(nouveaux));
  let modifies = 0;

  // JSON
  const en = lireDico("en");
  let enModifie = false;
  for (const [cle, valeur] of restantes) {
    if (!cle.startsWith("json:")) continue;
    const morceaux = cle.slice(5).split(".");
    let obj = en;
    for (const m of morceaux.slice(0, -1)) obj = obj?.[m];
    const dernier = morceaux.at(-1);
    if (!obj || typeof obj[dernier] !== "string") continue;
    if (obj[dernier] !== valeur) {
      obj[dernier] = valeur;
      modifies++;
      enModifie = true;
    }
    restantes.delete(cle);
  }
  if (enModifie) ecrireDico("en", en);

  // TypeScript : remplacements de la fin vers le début pour garder les positions valides
  for (const relatif of FICHIERS_TS) {
    const { source, couples } = couplesFichier(relatif);
    let texte = source.getFullText();
    const aFaire = couples
      .filter((c) => restantes.has(c.cle))
      .sort((a, b) => b.noeudEn.getStart() - a.noeudEn.getStart());
    for (const c of aFaire) {
      const valeur = restantes.get(c.cle);
      restantes.delete(c.cle);
      if (valeur === c.en) continue;
      texte = texte.slice(0, c.noeudEn.getStart()) + JSON.stringify(valeur) + texte.slice(c.noeudEn.getEnd());
      modifies++;
    }
    if (aFaire.length) fs.writeFileSync(path.join(RACINE, "src", relatif), texte);
  }
  return { modifies, inconnues: [...restantes.keys()] };
}
