import type { CompteursTableauDeBord, RoleAdmin } from "@/types";

export interface RubriqueAdmin {
  href: string;
  libelle: string;
  /** Sous-titre affiché sous le titre de la page */
  description: string;
  /** Pictogramme de la maquette */
  icone: string;
  roles: RoleAdmin[];
  /** Compteur affiché en badge dans le menu */
  badge?: keyof CompteursTableauDeBord;
  /** Rubrique encore en préparation : masquée en production (voir dossiersActifs). */
  horsProd?: boolean;
}

/**
 * Rubriques des dossiers (Suivi des dossiers, Dossiers clients) : visibles en développement,
 * masquées dans le build de production tant que NEXT_PUBLIC_DOSSIERS_ACTIFS ne vaut pas « true ».
 */
const dossiersActifs =
  process.env.NODE_ENV !== "production" || process.env.NEXT_PUBLIC_DOSSIERS_ACTIFS === "true";

const tous: RoleAdmin[] = ["admin", "moderateur"];
const admin: RoleAdmin[] = ["admin"];
/** Équipe des dossiers : chacun remplit sa grande étape (commercial, partenaire, importation). */
const dossiers: RoleAdmin[] = ["admin", "commercial", "partenaire", "importation"];
/** Tous les rôles du back-office (lecture seule du suivi des dossiers). */
const tousLesRoles: RoleAdmin[] = ["admin", "moderateur", "commercial", "partenaire", "importation"];

/** Rubriques du back-office, dans l'ordre du menu. Chaque rôle ne voit que les siennes. */
export const rubriquesAdmin: RubriqueAdmin[] = [
  { href: "/admin", libelle: "Tableau de bord", description: "Vue d’ensemble de l’activité du site", icone: "▦", roles: tous },
  { href: "/admin/publications", libelle: "Publications", description: "Créer et gérer les publications du site", icone: "✎", roles: admin },
  { href: "/admin/commentaires", libelle: "Commentaires", description: "Valider, refuser ou répondre aux commentaires", icone: "❞", roles: tous, badge: "commentaires_en_attente" },
  { href: "/admin/experiences-clients", libelle: "Expériences clients", description: "Valider les témoignages avant leur affichage sur le site", icone: "★", roles: tous, badge: "experiences_en_attente" },
  { href: "/admin/suivi-dossiers", libelle: "Suivi des dossiers", description: "Où en sont les dossiers et la traçabilité de chaque client, statut par statut", icone: "☑", roles: tousLesRoles, horsProd: true },
  { href: "/admin/dossiers", libelle: "Dossiers clients", description: "Du devis à la livraison : chaque équipe remplit sa grande étape, le statut avance tout seul et le client est prévenu par e-mail", icone: "▣", roles: dossiers, horsProd: true },
  { href: "/admin/clients", libelle: "Clients", description: "Clients inscrits avec le formulaire de l’espace client du site", icone: "☺", roles: ["admin", "commercial"] },
  { href: "/admin/departs", libelle: "Départs groupage", description: "Les départs affichés sur l’accueil et la page Publications", icone: "⇄", roles: admin },
  { href: "/admin/abonnes", libelle: "Abonnés", description: "Adresses inscrites pour recevoir les nouveautés par e-mail", icone: "@", roles: admin },
  { href: "/admin/devis", libelle: "Demandes de devis", description: "Demandes reçues depuis le formulaire de contact", icone: "✉", roles: tous, badge: "devis_nouveaux" },
  { href: "/admin/administrateurs", libelle: "Administrateurs", description: "Comptes de l’équipe QCM et leurs droits", icone: "◉", roles: admin },
];

/** Rubrique correspondant à une URL (la plus précise). */
export function rubriqueDe(pathname: string): RubriqueAdmin | undefined {
  return [...rubriquesAdmin]
    .sort((a, b) => b.href.length - a.href.length)
    .find((r) => pathname === r.href || pathname.startsWith(`${r.href}/`));
}

/** Page d'accueil après connexion : le tableau de bord, ou la première rubrique du rôle. */
export function accueilPour(role: RoleAdmin): string {
  return rubriquesPour(role)[0]?.href ?? "/admin";
}

function visible(r: RubriqueAdmin): boolean {
  return !r.horsProd || dossiersActifs;
}

export function peutAcceder(role: RoleAdmin, pathname: string): boolean {
  const r = rubriqueDe(pathname);
  return r ? visible(r) && r.roles.includes(role) : role === "admin";
}

export function rubriquesPour(role: RoleAdmin): RubriqueAdmin[] {
  return rubriquesAdmin.filter((r) => visible(r) && r.roles.includes(role));
}

/** Seule adresse de retour acceptée après connexion : une page du back-office (évite les redirections ouvertes). */
export function retourSur(suivant: string | null): string {
  return suivant && /^\/admin(\/[\w\-/]*)?$/.test(suivant) && !suivant.startsWith("/admin/connexion") ? suivant : "/admin";
}
