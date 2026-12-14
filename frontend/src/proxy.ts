import { NextResponse, type NextRequest } from "next/server";
import { estLangue, langueParDefaut } from "@/i18n/config";

/**
 * Langue dans l'URL :
 * - /contact        → réécrit en interne vers /fr/contact (URL inchangée pour le visiteur) ;
 * - /fr/contact     → redirigé vers /contact (une seule URL par page pour le référencement) ;
 * - /en/contact     → servi tel quel (langue non par défaut).
 */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const premier = pathname.split("/")[1] ?? "";

  if (premier === langueParDefaut) {
    const url = request.nextUrl.clone();
    url.pathname = pathname.slice(langueParDefaut.length + 1) || "/";
    return NextResponse.redirect(url, 308);
  }
  if (estLangue(premier)) return NextResponse.next();

  const url = request.nextUrl.clone();
  url.pathname = `/${langueParDefaut}${pathname === "/" ? "" : pathname}`;
  return NextResponse.rewrite(url);
}

export const config = {
  // Hors back-office, API, fichiers internes Next et fichiers statiques (favicon.ico, robots.txt, sitemap.xml, images…).
  matcher: ["/((?!admin|api|_next|.*\\..*).*)"],
};
