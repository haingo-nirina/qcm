import { langueParDefaut, langues, type Langue } from "./config";

/**
 * Lien interne dans la langue voulue :
 * lien("fr", "/contact") → "/contact" ; lien("en", "/contact") → "/en/contact" ; lien("en", "/") → "/en".
 * Les liens externes (https://, mailto:, tel:, #ancre) sont rendus tels quels.
 */
export function lien(lang: Langue, href: string): string {
  if (!href.startsWith("/") || href.startsWith("//") || lang === langueParDefaut) return href;
  // "/", "/#ancre", "/?q=…" → "/en", "/en#ancre", "/en?q=…"
  if (href === "/" || href.startsWith("/#") || href.startsWith("/?")) return `/${lang}${href.slice(1)}`;
  return `/${lang}${href}`;
}

/**
 * Chemin sans préfixe de langue : "/en/contact" → "/contact", "/fr" → "/".
 * (Côté serveur, les pages françaises sont rendues sous /fr/… ; dans le navigateur, sans préfixe.)
 */
export function cheminSansLangue(pathname: string): string {
  const [, premier = "", ...reste] = pathname.split("/");
  if (!(langues as readonly string[]).includes(premier)) return pathname || "/";
  return `/${reste.join("/")}`;
}

/**
 * Balises SEO d'une page : URL canonique de la langue courante + versions dans les autres langues (hreflang).
 * Exemple : alternatesPage("en", "/services").
 */
export function alternatesPage(lang: Langue, chemin: string) {
  return {
    canonical: lien(lang, chemin),
    languages: {
      ...Object.fromEntries(langues.map((l) => [l, lien(l, chemin)])),
      "x-default": lien(langueParDefaut, chemin),
    },
  };
}
