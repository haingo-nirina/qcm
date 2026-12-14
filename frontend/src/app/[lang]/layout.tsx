import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import { siteConfig } from "@/config/site";
import { langues, estLangue } from "@/i18n/config";
import { classesPolices } from "@/lib/polices";
import "../globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(siteConfig.url),
  title: {
    default: "Quick Cargo Madagascar – Transit et groupage maritime",
    template: "%s | Quick Cargo Madagascar",
  },
  description:
    "Société de transit et de groupage maritime : sourcing, paiement fournisseur, fret, dédouanement et livraison depuis la Chine, Dubaï, l’Inde et l’Indonésie vers Madagascar.",
  applicationName: siteConfig.nom,
  openGraph: {
    type: "website",
    locale: "fr_FR",
    siteName: siteConfig.nom,
    images: [{ url: "/assets/hero.jpg", width: 1600, height: 900 }],
  },
};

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
      <body className="relative antialiased">{children}</body>
    </html>
  );
}
