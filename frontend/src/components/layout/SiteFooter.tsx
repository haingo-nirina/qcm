import Image from "next/image";
import Link from "next/link";
import { siteConfig } from "@/config/site";
import { navigation } from "@/content/navigation";
import { getServices } from "@/content/services";
import { lien } from "@/i18n/liens";
import { getTraductions } from "@/i18n/serveur";
import { images } from "@/lib/images";
import { NewsletterForm } from "./NewsletterForm";

export async function SiteFooter() {
  const { lang, t } = await getTraductions();
  const services = getServices(lang);
  return (
    <footer className="foot section-x bg-navy-ink pb-24 pt-[60px] sm:pb-7 text-mist">
      <div className="container-qcm flex flex-col gap-9">
        <div className="flex flex-wrap justify-between gap-8">
          <div className="flex max-w-[340px] flex-col gap-3">
            <span className="self-start rounded-[18px] bg-white px-4 py-2">
              <Image {...images.logo} alt="Quick Cargo Madagascar" sizes="146px" className="block h-[72px] w-auto" />
            </span>
            <p className="m-0 leading-[1.6]">{t.pied.accroche}</p>
          </div>

          <nav aria-label={t.pied.pagesDuSite} className="flex flex-col gap-2.5">
            <strong className="text-white">{t.pied.pages}</strong>
            {navigation.map((item) => (
              <Link key={item.href} href={lien(lang, item.href)}>
                {t.navigation[item.cle]}
              </Link>
            ))}
          </nav>

          <div className="flex flex-col gap-2.5">
            <strong className="text-white">{t.pied.services}</strong>
            <ul className="m-0 flex list-none flex-col gap-2.5 p-0">
              {services.map((s) => (
                <li key={s.numero}>{s.titre}</li>
              ))}
            </ul>
          </div>

          <address className="flex flex-col gap-2.5 not-italic">
            <strong className="text-white">{t.pied.contact}</strong>
            {siteConfig.telephones.map((t) => (
              <a key={t.lien} href={`tel:${t.lien}`}>
                {t.affiche}
                {t.nom && <span className="text-mist"> · {t.nom}</span>}
              </a>
            ))}
            {siteConfig.email.includes("@") && !siteConfig.email.startsWith("[") ? (
              <a href={`mailto:${siteConfig.email}`}>{siteConfig.email}</a>
            ) : (
              <span>{siteConfig.email}</span>
            )}
            <span>{siteConfig.ville}</span>
          </address>
        </div>

        <div className="border-t border-white/12 pt-7">
          <NewsletterForm />
        </div>

        <div className="flex flex-wrap justify-between gap-2.5 border-t border-white/12 pt-[22px] text-sm">
          <span>{t.pied.droits}</span>
          <span className="flex flex-wrap gap-5">
            <Link href={lien(lang, "/confidentialite")}>{t.pied.confidentialite}</Link>
            <a href="#haut">{t.pied.retourHaut}</a>
          </span>
        </div>
      </div>
    </footer>
  );
}
