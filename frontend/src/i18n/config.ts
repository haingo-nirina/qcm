/** Langues du site public. La langue par défaut est servie SANS préfixe (/contact), les autres avec (/en/contact). */
export const langues = ["fr", "en"] as const;
export type Langue = (typeof langues)[number];
export const langueParDefaut: Langue = "fr";

export function estLangue(valeur: string): valeur is Langue {
  return (langues as readonly string[]).includes(valeur);
}

/** Libellés du sélecteur de langue (affichés dans la langue cible). */
export const nomsLangues: Record<Langue, { court: string; long: string }> = {
  fr: { court: "FR", long: "Français" },
  en: { court: "EN", long: "English" },
};

/** Locale Open Graph (partage sur les réseaux sociaux). */
export const localesOpenGraph: Record<Langue, string> = { fr: "fr_FR", en: "en_US" };

/** Texte présent dans chaque langue (contenus de src/content : titres, descriptions…). */
export type Traduit<T = string> = Record<Langue, T>;
