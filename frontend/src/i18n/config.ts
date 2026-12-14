/** Langues du site public. La langue par défaut est servie SANS préfixe (/contact), les autres avec (/en/contact). */
export const langues = ["fr"] as const;
export type Langue = (typeof langues)[number];
export const langueParDefaut: Langue = "fr";

export function estLangue(valeur: string): valeur is Langue {
  return (langues as readonly string[]).includes(valeur);
}
