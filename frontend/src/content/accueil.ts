import type { Langue, Traduit } from "@/i18n/config";

/** Diapositives du diaporama de l'accueil (image + cadrage + légende dans chaque langue). */
const diapos: Array<{ image: string; position: string; titre: Traduit; texte: Traduit }> = [
  {
    image: "/assets/handshake.jpg",
    position: "50% 45%",
    titre: { fr: "Sourcing fiable", en: "Reliable sourcing" },
    texte: { fr: "Des fournisseurs vérifiés, choisis pour vous.", en: "Verified suppliers, selected for you." },
  },
  {
    image: "/assets/hero.jpg",
    position: "50% 40%",
    titre: { fr: "Paiement des fournisseurs", en: "Supplier payment" },
    texte: { fr: "Vos règlements à l’étranger, en toute sécurité.", en: "Your payments abroad, completely secure." },
  },
  {
    image: "/assets/handshake.jpg",
    position: "85% 75%",
    titre: { fr: "Dédouanement simplifié", en: "Simplified customs clearance" },
    texte: { fr: "Nous gérons toutes les formalités pour vous.", en: "We handle all the formalities for you." },
  },
  {
    image: "/assets/hero.jpg",
    position: "80% 10%",
    titre: { fr: "Voyages d’affaires guidés", en: "Guided business trips" },
    texte: { fr: "Rencontrez vos fournisseurs, accompagné sur place.", en: "Meet your suppliers, with on-site support." },
  },
  {
    image: "/assets/entrepot-aerien.jpg",
    position: "50% 55%",
    titre: { fr: "Groupage maritime", en: "Sea consolidation" },
    texte: {
      fr: "Vos marchandises regroupées et stockées dans notre entrepôt.",
      en: "Your goods consolidated and stored in our warehouse.",
    },
  },
];

export function getDiapositives(lang: Langue) {
  return diapos.map((d) => ({ image: d.image, position: d.position, titre: d.titre[lang], texte: d.texte[lang] }));
}

/** Bandeau des 5 engagements, en bas de la bannière d'accueil. */
const engagements: Traduit<string[]> = {
  fr: ["Nous sourçons.", "Nous payons.", "Nous acheminons.", "Nous dédouanons.", "Nous livrons."],
  en: ["We source.", "We pay.", "We ship.", "We clear customs.", "We deliver."],
};

export function getEngagementsAccueil(lang: Langue): string[] {
  return engagements[lang];
}

/** Durée d'une diapositive (ms) */
export const DUREE_DIAPO = 6000;
