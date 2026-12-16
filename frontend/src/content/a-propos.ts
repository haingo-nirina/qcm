import type { NomIcone } from "@/components/ui/Icon";
import type { Langue, Traduit } from "@/i18n/config";

type Atout = { titre: string; texte: string; icone: NomIcone };
type AtoutSource = { titre: Traduit; texte: Traduit; icone: NomIcone };

const traduire = (liste: AtoutSource[], lang: Langue): Atout[] =>
  liste.map((a) => ({ titre: a.titre[lang], texte: a.texte[lang], icone: a.icone }));

const engagements: AtoutSource[] = [
  {
    titre: { fr: "Sécurité", en: "Security" },
    texte: {
      fr: "Vos paiements et vos marchandises sont protégés du départ à l’arrivée.",
      en: "Your payments and goods are protected from departure to arrival.",
    },
    icone: "securite",
  },
  {
    titre: { fr: "Transparence", en: "Transparency" },
    texte: { fr: "Des devis clairs et détaillés, sans frais cachés.", en: "Clear, detailed quotes with no hidden fees." },
    icone: "transparence",
  },
  {
    titre: { fr: "Suivi", en: "Tracking" },
    texte: {
      fr: "Vous êtes informé de l’avancement de votre commande à chaque étape.",
      en: "You are kept informed of your order’s progress at every step.",
    },
    icone: "lieu",
  },
  {
    titre: { fr: "Réactivité", en: "Responsiveness" },
    texte: {
      fr: "Une équipe joignable et des réponses rapides à vos demandes.",
      en: "A reachable team and quick answers to your requests.",
    },
    icone: "horloge",
  },
];

/** « Nos engagements » (page À propos) ; leurs titres servent aussi de valeurs sur l'accueil. */
export function getEngagements(lang: Langue): Atout[] {
  return traduire(engagements, lang);
}

/** Partenaires (placeholders). logo : chemin dans public/, null = emplacement réservé. */
export const partenaires: Array<{ nom: string; logo: string | null }> = [1, 2, 3, 4, 5, 6].map((n) => ({
  nom: `[Logo partenaire ${n}]`,
  logo: null,
}));

/** « Pourquoi nous choisir ? » (contenu de la plaquette commerciale). */
const pourquoiNousChoisir: AtoutSource[] = [
  {
    titre: { fr: "Expertise reconnue", en: "Recognised expertise" },
    texte: {
      fr: "Plus de 20 ans d’expérience dans la logistique maritime.",
      en: "More than 20 years of experience in sea logistics.",
    },
    icone: "fret",
  },
  {
    titre: { fr: "Réseau mondial", en: "Global network" },
    texte: { fr: "Couvrant la Chine, Dubaï, l’Inde et l’Indonésie.", en: "Covering China, Dubai, India and Indonesia." },
    icone: "voyage",
  },
  {
    titre: { fr: "Paiement des fournisseurs", en: "Supplier payment" },
    texte: {
      fr: "Règlement de vos fournisseurs à l’étranger et simulation des coûts d’importation.",
      en: "Payment of your suppliers abroad and import cost simulation.",
    },
    icone: "paiement",
  },
  {
    titre: { fr: "Accompagnement complet", en: "End-to-end support" },
    texte: {
      fr: "De l’importation au dédouanement, et jusqu’à la livraison.",
      en: "From import to customs clearance, all the way to delivery.",
    },
    icone: "douane",
  },
  {
    titre: { fr: "Fiabilité et sécurité", en: "Reliability and security" },
    texte: { fr: "Un suivi personnalisé à chaque étape.", en: "Personalised follow-up at every step." },
    icone: "securite",
  },
];

export function getPourquoiNousChoisir(lang: Langue): Atout[] {
  return traduire(pourquoiNousChoisir, lang);
}
