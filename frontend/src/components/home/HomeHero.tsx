import Link from "next/link";
import { Icon } from "@/components/ui/Icon";
import { lien } from "@/i18n/liens";
import { getTraductions } from "@/i18n/serveur";
import { lienWhatsApp } from "@/lib/whatsapp";
import { EngagementsBand } from "./EngagementsBand";
import { HeroSlideshow } from "./HeroSlideshow";

/** Bannière de l'accueil : diaporama + accroche + boutons + bandeau des engagements. */
export async function HomeHero() {
  const { lang, t } = await getTraductions();
  const h = t.accueil.hero;
  return (
    <HeroSlideshow footer={<EngagementsBand />}>
      <span className="up d1 inline-flex items-center gap-2.5 self-start rounded-full border border-[rgba(245,138,7,.55)] bg-[rgba(245,138,7,.16)] px-4 py-2 text-sm font-semibold tracking-[.04em] text-orange-pale">
        <span aria-hidden="true" className="h-2 w-2 rounded-full bg-orange" />
        {h.badge}
      </span>
      <h1 className="up d2 m-0 max-w-[820px] text-[clamp(2.4rem,5.2vw,4.6rem)] font-extrabold leading-[1.05] tracking-[-.02em]">
        {h.titreLigne1}
        <br />
        {h.titreEt} <span className="shine">{h.titreFort}</span>
      </h1>
      <p className="up d3 m-0 max-w-[600px] text-[19px] leading-[1.6] text-sky">
        {h.texte}
      </p>
      <div className="up d4 mt-1.5 flex flex-wrap gap-4">
        <a className="btn btn-o" href={lienWhatsApp(t.whatsapp.devis)} target="_blank" rel="noopener noreferrer">
          <Icon name="whatsapp" size={20} />
          {h.devis}
        </a>
        <Link className="btn btn-g" href={lien(lang, "/services")}>
          {h.services}
          <Icon name="fleche" size={18} />
        </Link>
      </div>
    </HeroSlideshow>
  );
}
