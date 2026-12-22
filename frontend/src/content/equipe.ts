/**
 * Équipe affichée sur la page « À propos » : SEUL fichier à modifier pour l'équipe.
 * photo : chemin dans public/ (WebP). Si le fichier manque ou ne charge pas, l'initiale du prénom s'affiche.
 * phrase : texte du verso de la carte (dans chaque langue).
 */
import type { Langue, Traduit } from "@/i18n/config";

export type ServiceEquipe = "direction" | "commercial" | "transit" | "accueil";

const servicesEquipe: Array<{ id: ServiceEquipe; libelle: Traduit }> = [
  { id: "direction", libelle: { fr: "Direction", en: "Management" } },
  { id: "commercial", libelle: { fr: "Commercial", en: "Sales" } },
  { id: "transit", libelle: { fr: "Transit & douane", en: "Forwarding & customs" } },
  { id: "accueil", libelle: { fr: "Accueil", en: "Reception" } },
];

/** Membre de l'équipe dans une langue (ce que reçoivent les composants). */
export interface MembreEquipe {
  nom: string;
  poste: string;
  service: ServiceEquipe;
  phrase: string;
  photo: string | null;
}

const equipe: Array<Omit<MembreEquipe, "poste" | "phrase"> & { poste: Traduit; phrase: Traduit }> = [
  {
    nom: "Bourhan",
    poste: { fr: "Directeur commercial", en: "Sales Director" },
    service: "commercial",
    phrase: {
      fr: "Je vous aide à trouver la solution d'importation la plus adaptée à votre projet et à votre budget.",
      en: "I help you find the import solution best suited to your project and your budget.",
    },
    photo: "/assets/equipe/bourhan.webp",
  },
  {
    nom: "Anicha",
    poste: { fr: "Commerciale et marketing", en: "Sales and Marketing" },
    service: "commercial",
    phrase: {
      fr: "Je vous présente nos offres et vous accompagne dans votre projet d'importation.",
      en: "I present our offers and support you with your import project.",
    },
    photo: "/assets/equipe/anicha.webp",
  },
  {
    nom: "Toavina",
    poste: { fr: "Commercial", en: "Sales Representative" },
    service: "commercial",
    phrase: {
      fr: "Je réponds à vos demandes de devis et vous accompagne à chaque étape de votre commande.",
      en: "I answer your quote requests and support you at every step of your order.",
    },
    photo: "/assets/equipe/toavina-portrait.webp",
  },
];

export function getEquipe(lang: Langue): MembreEquipe[] {
  return equipe.map((m) => ({ ...m, poste: m.poste[lang], phrase: m.phrase[lang] }));
}

export function getServicesEquipe(lang: Langue): Array<{ id: ServiceEquipe; libelle: string }> {
  return servicesEquipe.map((s) => ({ id: s.id, libelle: s.libelle[lang] }));
}
