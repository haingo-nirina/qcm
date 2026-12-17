import type { ReactNode } from "react";
import { Icon, type NomIcone } from "@/components/ui/Icon";
import { siteConfig } from "@/config/site";
import { getTraductions } from "@/i18n/serveur";
import { lienWhatsApp } from "@/lib/whatsapp";

const carte =
  "info flex items-center gap-4 rounded-[20px] bg-white p-5 text-navy no-underline shadow-[0_6px_24px_rgba(10,36,99,.07)] transition-[transform,background] duration-300 hover:translate-x-1.5 hover:bg-soft hover:text-navy";

function Ligne({ icone, label, valeur, whatsapp }: { icone: NomIcone; label: string; valeur: ReactNode; whatsapp?: boolean }) {
  return (
    <>
      <span
        aria-hidden="true"
        className={`flex h-[50px] w-[50px] shrink-0 items-center justify-center rounded-[14px] ${
          whatsapp ? "bg-whatsapp text-[#06301A]" : "bg-orange text-navy-deep"
        }`}
      >
        <Icon name={icone} size={22} strokeWidth={1.9} />
      </span>
      <span className="flex flex-col">
        <span className="text-[13px] text-subtle">{label}</span>
        <strong className="text-[17px]">{valeur}</strong>
      </span>
    </>
  );
}

/** Coordonnées QCM (téléphone, e-mail, adresse, WhatsApp) : valeurs issues de config/site.ts. */
export async function ContactInfo() {
  const { lang, t } = await getTraductions();
  const c = t.contact;
  const emailValide = siteConfig.email.includes("@") && !siteConfig.email.startsWith("[");
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 rounded-[28px] bg-navy px-7 py-8 text-white">
        <h2 className="m-0 text-[22px]">{c.infoTitre}</h2>
        <p className="m-0 leading-[1.6] text-mist">{siteConfig.horaires[lang]}</p>
      </div>
      {siteConfig.telephones.map((tel) => (
        <a key={tel.lien} className={carte} href={`tel:${tel.lien}`}>
          <Ligne icone="telephone" label={tel.nom ? `${c.telephone} · ${tel.nom}` : c.telephone} valeur={tel.affiche} />
        </a>
      ))}
      {emailValide ? (
        <a className={carte} href={`mailto:${siteConfig.email}`}>
          <Ligne icone="email" label={c.email} valeur={siteConfig.email} />
        </a>
      ) : (
        <div className={carte}>
          <Ligne icone="email" label={c.email} valeur={siteConfig.email} />
        </div>
      )}
      <address className={`${carte} not-italic`}>
        <Ligne icone="lieu" label={c.adresse} valeur={siteConfig.adresseBureaux} />
      </address>
      <a className={carte} href={lienWhatsApp(t.whatsapp.devis)} target="_blank" rel="noopener noreferrer">
        <Ligne icone="whatsapp" label={c.whatsapp} valeur={c.demanderDevis} whatsapp />
      </a>
    </div>
  );
}
