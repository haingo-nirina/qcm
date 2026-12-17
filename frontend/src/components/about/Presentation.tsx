import Image from "next/image";
import { getDictionnaire } from "@/i18n/serveur";
import { images } from "@/lib/images";

export async function Presentation() {
  const { apropos: a } = await getDictionnaire();
  return (
    <div className="flex flex-wrap items-center gap-14">
      <div className="rv min-w-0 flex-[1_1_480px]">
        <Image
          {...images.services}
          alt={a.presentationAlt}
          sizes="(min-width: 1024px) 50vw, 100vw"
          className="float block h-auto w-full rounded-3xl shadow-[0_30px_70px_rgba(10,36,99,.22)]"
        />
      </div>
      <div className="rv flex min-w-0 flex-[1_1_440px] flex-col gap-5">
        <span className="eyebrow">{a.presentationSurtitre}</span>
        <h2 className="m-0 text-[clamp(2rem,3.4vw,2.8rem)] leading-[1.15] text-navy">
          {a.presentationTitre}
        </h2>
        <p className="m-0 text-[17px] leading-[1.75] text-muted">{a.presentationTexte1}</p>
        <p className="m-0 text-[17px] leading-[1.75] text-muted">{a.presentationTexte2}</p>
      </div>
    </div>
  );
}
