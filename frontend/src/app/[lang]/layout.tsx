import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import { siteConfig } from "@/config/site";
import { LangueProvider } from "@/i18n/client";
import { langues, estLangue, localesOpenGraph } from "@/i18n/config";
import { dictionnaire } from "@/i18n/serveur";
import { classesPolices } from "@/lib/polices";
import "../globals.css";

export async function generateMetadata({ params }: LayoutProps<"/[lang]">): Promise<Metadata> {
  const { lang } = await params;
  if (!estLangue(lang)) return {};
  const { meta } = dictionnaire(lang);
  return {
    metadataBase: new URL(siteConfig.url),
    title: { default: meta.titre, template: "%s | Quick Cargo Madagascar" },
    description: meta.description,
    applicationName: siteConfig.nom,
    openGraph: {
      type: "website",
      locale: localesOpenGraph[lang],
      siteName: siteConfig.nom,
      images: [{ url: "/assets/hero.jpg", width: 1600, height: 900 }],
    },
  };
}

export const viewport: Viewport = {
  themeColor: "#061A47",
};

/** Une version pré-générée par langue (obligatoire avec cacheComponents : [lang] est un paramètre racine). */
export function generateStaticParams() {
  return langues.map((lang) => ({ lang }));
}

/** Layout racine du site public (le back-office a le sien : app/admin/layout.tsx). */
export default async function RootLayout({ children, params }: LayoutProps<"/[lang]">) {
  const { lang } = await params;
  if (!estLangue(lang)) notFound();
  return (
    <html lang={lang} className={classesPolices}>
      <body className="relative antialiased">
        <LangueProvider lang={lang} dictionnaire={dictionnaire(lang)}>
          {children}
        </LangueProvider>
      </body>
    </html>
  );
}
