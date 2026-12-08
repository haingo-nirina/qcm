import type { DossierAdmin, SectionDossier, StatutDossier } from "@/types";

export type TypeChamp = "texte" | "date" | "nombre" | "entier";

export interface Champ {
  cle: keyof DossierAdmin & string;
  libelle: string;
  type: TypeChamp;
  /** Obligatoire pour atteindre le statut du groupe */
  requis?: boolean;
  placeholder?: string;
  /** Visible par le client dans son espace */
  client?: boolean;
}

/** Champs d'une grande étape, groupés par statut : quand les champs requis d'un groupe sont remplis, le statut est atteint. */
export interface Groupe {
  statut: StatutDossier;
  champs: Champ[];
}

/** Même règle que l'API (backend/src/dossiers/dossiers.statut.ts, CHAMPS_REQUIS). */
export const GROUPES: Record<SectionDossier, Groupe[]> = {
  commercial: [
    {
      statut: "quotation",
      champs: [
        { cle: "numero_devis", libelle: "N° devis", type: "texte", requis: true, placeholder: "Ex. DV-2026-118", client: true },
        { cle: "date_devis", libelle: "Date du devis", type: "date", requis: true, client: true },
        { cle: "groupage", libelle: "Groupage", type: "texte", placeholder: "Ex. Groupage Guangzhou janvier", client: true },
      ],
    },
    {
      statut: "commande_client",
      champs: [
        { cle: "reference_acceptation", libelle: "Référence d’acceptation", type: "texte", requis: true, placeholder: "Ex. BC-0457" },
        { cle: "date_acceptation", libelle: "Date d’acceptation", type: "date", requis: true, client: true },
      ],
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
    },
    {
      statut: "mise_fob",
      champs: [
        { cle: "depart_estime", libelle: "Date de départ estimée", type: "date", requis: true, client: true },
        { cle: "numero_dossier_posteur", libelle: "N° dossier posteur", type: "texte" },
      ],
    },
  ],
  importation: [
    { statut: "transit_maritime", champs: [{ cle: "connaissement", libelle: "N° connaissement (B/L)", type: "texte", requis: true, client: true }] },
    { statut: "arrivee_port", champs: [{ cle: "date_arrivee_port", libelle: "Date d’arrivée au port", type: "date", requis: true, client: true }] },
    { statut: "dedouanement", champs: [{ cle: "date_dedouanement", libelle: "Début du dédouanement", type: "date", requis: true }] },
    { statut: "en_entrepot", champs: [{ cle: "date_entreposage", libelle: "Date d’entreposage", type: "date", requis: true, client: true }] },
    { statut: "livre", champs: [{ cle: "date_livraison", libelle: "Date de livraison / récupération", type: "date", requis: true, client: true }] },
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
  if (type === "nombre" || type === "entier") return Number(t.replace(",", "."));
  return t;
}

export function valeursDe(d: Partial<DossierAdmin> | null, section: SectionDossier): Valeurs {
  const v: Valeurs = {};
  for (const g of GROUPES[section]) for (const c of g.champs) v[c.cle] = versChamp(d?.[c.cle], c.type);
  return v;
}

export function saisieDe(v: Valeurs, section: SectionDossier): Record<string, string | number | null> {
  const s: Record<string, string | number | null> = {};
  for (const g of GROUPES[section]) for (const c of g.champs) s[c.cle] = depuisChamp(v[c.cle] ?? "", c.type);
  return s;
}

/** Mesures invalides (texte non numérique, ≤ 0, cartons non entiers). */
export function erreurMesures(v: Valeurs, section: SectionDossier): string | null {
  for (const g of GROUPES[section]) {
    for (const c of g.champs) {
      if (c.type !== "nombre" && c.type !== "entier") continue;
      const n = depuisChamp(v[c.cle] ?? "", c.type);
      if (n === null) continue;
      if (typeof n !== "number" || !(n > 0) || (c.type === "entier" && !Number.isInteger(n))) {
        return `${c.libelle} : nombre positif attendu.`;
      }
    }
  }
  return null;
}

/** Groupe rempli : ses champs requis sont renseignés (aperçu avant enregistrement). */
export const groupeRempli = (g: Groupe, v: Valeurs) => g.champs.filter((c) => c.requis).every((c) => (v[c.cle] ?? "").trim() !== "");
