import type { Dictionnaire } from "@/i18n/types";

/** Pages du menu. Le libellé est dans les dictionnaires (src/i18n/dictionnaires) : navigation.<cle>. */
export const navigation: ReadonlyArray<{ href: string; cle: keyof Dictionnaire["navigation"] }> = [
  { href: "/", cle: "accueil" },
  { href: "/services", cle: "services" },
  { href: "/destinations", cle: "destinations" },
  { href: "/a-propos", cle: "aPropos" },
  { href: "/experience-client", cle: "experienceClient" },
  { href: "/faq", cle: "faq" },
  { href: "/publications", cle: "publications" },
  { href: "/contact", cle: "contact" },
];
