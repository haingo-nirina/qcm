import { libellesModeExpedition } from "@/lib/libelles";
import type { DossierAdmin, ModeExpedition, SectionDossier, StatutDossier, TypePiece } from "@/types";

/** « pays » : liste des destinations ; « liste » : choix parmi des options fixes. */
export type TypeChamp = "texte" | "date" | "nombre" | "entier" | "pays" | "liste";

export interface Champ {
  cle: (keyof DossierAdmin & string) | "pays_id";
  libelle: string;
  type: TypeChamp;
  /** Options d'une liste */
  options?: { valeur: string; libelle: string }[];
  /** Longueur maximale d'un texte (120 par défaut) */
  max?: number;
  /** Obligatoire pour atteindre le statut du groupe (selon les valeurs saisies si c'est une fonction) */
  requis?: boolean | ((v: Valeurs) => boolean);
  placeholder?: string;
  /** Visible par le client dans son espace */
  client?: boolean;
  /** Affiché sans être modifiable (saisi dans une autre grande étape, non renvoyé à l'enregistrement) */
  lectureSeule?: boolean;
  /** Affiché seulement si la condition est vraie ; masqué, il n'est pas requis et s'enregistre vide */
  visibleSi?: (v: Valeurs) => boolean;
  /** Quand visibleSi est faux : le champ reste affiché, mais grisé et vide (au lieu d'être masqué) */
  griseSiMasque?: boolean;
}

/** Champ obligatoire avec les valeurs saisies. */
export const champRequis = (c: Champ, v: Valeurs) => (typeof c.requis === "function" ? c.requis(v) : !!c.requis);

/** Champ affiché avec les valeurs saisies. */
export const champVisible = (c: Champ, v: Valeurs) => !c.visibleSi || c.visibleSi(v);

/** Champ affiché dans la fiche : visible, ou grisé quand sa condition est fausse. */
export const champAffiche = (c: Champ, v: Valeurs) => champVisible(c, v) || !!c.griseSiMasque;

/** Champs d'une grande étape, groupés par statut : quand les champs requis d'un groupe sont remplis, le statut est atteint. */
export interface Groupe {
  statut: StatutDossier;
  /** Titre du bloc (par défaut : le libellé du statut) */
  titre?: string;
  champs: Champ[];
  /** Pièce justificative obligatoire du groupe (PDF, JPG ou PNG) */
  piece?: TypePiece;
  /** Pièce facultative du groupe (PDF, JPG ou PNG) */
  pieceFacultative?: TypePiece;
  /** Bloc d'information : ne fait pas avancer le statut (coche verte quand ses champs sont remplis) */
  informatif?: boolean;
  /** Champs sans astérisque, mais l'un d'eux doit être rempli pour atteindre le statut (ex. date de livraison ou de récupération) */
  unSuffit?: boolean;
}

const MODES = (Object.keys(libellesModeExpedition) as ModeExpedition[]).map((m) => ({ valeur: m, libelle: libellesModeExpedition[m] }));

/** Le N° de connaissement n'est obligatoire qu'en conteneur plein (facultatif en groupage). */
const horsGroupage = (v: Valeurs) => v.mode_expedition !== "groupage";

/** Même règle que l'API (backend/src/dossiers/dossiers.statut.ts, CHAMPS_REQUIS). */
export const GROUPES: Record<SectionDossier, Groupe[]> = {
  commercial: [
    {
      statut: "attente_devis",
      titre: "Demande client",
      champs: [
        { cle: "pays_id", libelle: "Destination", type: "pays", requis: true, client: true },
        { cle: "contenu", libelle: "Contenu / marchandise", type: "texte", requis: true, max: 300, placeholder: "Ex. Vêtements, pièces détachées…", client: true },
        { cle: "mode_expedition", libelle: "Groupage / conteneur plein", type: "liste", options: MODES, requis: true, client: true },
        {
          cle: "cbm",
          libelle: "CBM (m³)",
          type: "nombre",
          requis: true,
          placeholder: "Ex. 2,5",
          client: true,
          // Le volume n'est demandé qu'en groupage ; en conteneur plein, le champ reste affiché mais désactivé
          visibleSi: (v) => v.mode_expedition === "groupage",
          griseSiMasque: true,
        },
      ],
    },
    {
      statut: "attente_approbation",
      titre: "Quotation",
      piece: "devis",
      champs: [
        { cle: "numero_devis", libelle: "N° devis", type: "texte", requis: true, placeholder: "Ex. DV-2026-118", client: true },
        { cle: "date_devis", libelle: "Date du devis", type: "date", requis: true, client: true },
      ],
    },
    { statut: "approuve_client", titre: "Validation du devis", piece: "validation_client", champs: [] },
    {
      statut: "commande_client",
      titre: "Commande client",
      champs: [
        { cle: "reference_acceptation", libelle: "Référence d’acceptation", type: "texte", requis: true, placeholder: "Ex. BC-0457" },
        { cle: "date_acceptation", libelle: "Date d’acceptation", type: "date", requis: true, client: true },
      ],
    },
    {
      statut: "commande_client",
      titre: "Envoi demande",
      informatif: true,
      champs: [{ cle: "date_envoi_commande", libelle: "Date d’envoi de la commande marchandise", type: "date" }],
    },
  ],
  partenaire: [
    {
      statut: "paiement_fournisseur",
      champs: [
        { cle: "reference_paiement", libelle: "Référence du paiement", type: "texte", requis: true, placeholder: "Ex. VIR-88213" },
        { cle: "date_paiement", libelle: "Date de paiement", type: "date", requis: true },
      ],
    },
    {
      statut: "reception_marchandise",
      champs: [
        { cle: "numero_bon_reception", libelle: "N° bon de réception", type: "texte", requis: true },
        { cle: "date_reception", libelle: "Date de réception", type: "date", requis: true, client: true },
        { cle: "nombre_cartons", libelle: "Nombre de cartons", type: "entier", client: true },
        { cle: "poids_kg", libelle: "Poids (kg)", type: "nombre", placeholder: "Ex. 340,5", client: true },
        { cle: "volume_m3", libelle: "Volume (m³)", type: "nombre", placeholder: "Ex. 2,4", client: true },
      ],
      pieceFacultative: "reception",
    },
    {
      statut: "mise_fob",
      champs: [
        { cle: "depart_estime", libelle: "Date de départ estimée", type: "date", requis: true, client: true },
        { cle: "arrivee_port_estimee", libelle: "Date d’arrivée estimée à Tamatave", type: "date" },
      ],
    },
  ],
  importation: [
    {
      statut: "transit_maritime",
      champs: [
        // Saisi par l'importation, en groupage comme en conteneur plein ; information interne, jamais montrée au client
        { cle: "connaissement", libelle: "N° connaissement (B/L)", type: "texte", max: 60, requis: horsGroupage },
      ],
    },
    { statut: "arrivee_port", champs: [{ cle: "date_arrivee_port", libelle: "Date d’arrivée réelle à Tamatave", type: "date", requis: true, client: true }] },
    { statut: "dedouanement", champs: [{ cle: "date_dedouanement", libelle: "Début du dédouanement", type: "date", requis: true }] },
    // Sous le dédouanement, sur sa propre ligne : information qui ne change pas le statut
    { statut: "dedouanement", titre: "Acheminement", informatif: true, champs: [{ cle: "date_acheminement", libelle: "Date d’acheminement", type: "date" }] },
    {
      statut: "en_entrepot",
      champs: [{ cle: "date_entreposage", libelle: "Date de disponibilité de la marchandise", type: "date", requis: true, client: true }],
    },
    {
      statut: "livre",
      // Livrée au client ou récupérée par lui : aucune des deux n'est obligatoire, mais l'une des deux valide le statut
      unSuffit: true,
      champs: [
        { cle: "date_livraison", libelle: "Date de livraison", type: "date", client: true },
        { cle: "date_recuperation", libelle: "Date de récupération", type: "date", client: true },
      ],
    },
    { statut: "livre", titre: "Pièce jointe", informatif: true, pieceFacultative: "importation", champs: [] },
  ],
};

export type Valeurs = Record<string, string>;

/** Valeur d'API → texte du champ. */
export function versChamp(v: unknown, type: TypeChamp): string {
  if (v === null || v === undefined) return "";
  if (type === "date") return String(v).slice(0, 10);
  return String(v);
}

/** Texte du champ → valeur d'API (vide → null). */
export function depuisChamp(v: string, type: TypeChamp): string | number | null {
  const t = v.trim();
  if (t === "") return null;
  if (type === "nombre" || type === "entier" || type === "pays") return Number(t.replace(",", "."));
  return t;
}

export function valeursDe(d: Partial<DossierAdmin> | null, section: SectionDossier): Valeurs {
  // Le mode d'expédition (saisi par le commercial) décide des champs affichés dans toutes les grandes étapes
  const v: Valeurs = { mode_expedition: versChamp(d?.mode_expedition, "liste") };
  for (const g of GROUPES[section]) {
    for (const c of g.champs) v[c.cle] = versChamp(c.cle === "pays_id" ? d?.pays?.id : d?.[c.cle], c.type);
  }
  return v;
}

export function saisieDe(v: Valeurs, section: SectionDossier): Record<string, string | number | null> {
  const s: Record<string, string | number | null> = {};
  for (const g of GROUPES[section]) for (const c of g.champs) if (!c.lectureSeule) s[c.cle] = champVisible(c, v) ? depuisChamp(v[c.cle] ?? "", c.type) : null;
  return s;
}

/** Mesures invalides (texte non numérique, ≤ 0, cartons non entiers). */
export function erreurMesures(v: Valeurs, section: SectionDossier): string | null {
  for (const g of GROUPES[section]) {
    for (const c of g.champs) {
      if ((c.type !== "nombre" && c.type !== "entier") || !champVisible(c, v)) continue;
      const n = depuisChamp(v[c.cle] ?? "", c.type);
      if (n === null) continue;
      if (typeof n !== "number" || !(n > 0) || (c.type === "entier" && !Number.isInteger(n))) {
        return `${c.libelle} : nombre positif attendu.`;
      }
    }
  }
  return null;
}

/** Groupe rempli : ses champs requis sont renseignés et sa pièce déposée (aperçu avant enregistrement). */
export function groupeRempli(g: Groupe, v: Valeurs, pieces: ReadonlySet<TypePiece> = new Set()) {
  const rempli = (c: Champ) => (v[c.cle] ?? "").trim() !== "";
  if (g.informatif) return g.champs.filter((c) => champVisible(c, v)).every(rempli) && (!g.pieceFacultative || pieces.has(g.pieceFacultative));
  const visibles = g.champs.filter((c) => champVisible(c, v));
  const champsOk = g.unSuffit ? visibles.some(rempli) : visibles.filter((c) => champRequis(c, v)).every(rempli);
  return champsOk && (!g.piece || pieces.has(g.piece));
}

/** Pièce justificative : PDF, JPG ou PNG de 5 Mo maximum (vérifié aussi par l'API, d'après le contenu du fichier). */
export function validerPiece(f: File): string | null {
  if (!["application/pdf", "image/jpeg", "image/png"].includes(f.type)) return "Format non accepté : choisissez un PDF, un JPG ou un PNG.";
  if (f.size > 5 * 1024 * 1024) return `Fichier trop lourd (${(f.size / 1024 / 1024).toFixed(1).replace(".", ",")} Mo) : 5 Mo maximum.`;
  return null;
}
