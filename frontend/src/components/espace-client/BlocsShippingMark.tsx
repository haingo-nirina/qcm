"use client";

import type { CSSProperties } from "react";
import { Icon } from "@/components/ui/Icon";
import { URL_ETIQUETTE } from "@/services/compte-client";
import { BoutonCopier, ShippingMark } from "./ui";

/** Délai d'apparition échelonnée (classe « pop » de globals.css). */
export const delai = (ms: number): CSSProperties => ({ animationDelay: `${ms}ms` });

/** Explication du marquage des cartons (reprise dans la modale et dans le grand bloc). */
function Explication() {
  return (
    <>
      <p className="m-0 text-sm text-body">
        Inscrivez votre shipping mark sur <strong className="text-navy">chacun de vos cartons</strong> avant l’envoi à
        notre entrepôt. Il est valable pour toutes les origines : Chine, Dubaï, Indonésie et Inde.
      </p>
      <p className="m-0 text-sm text-subtle">
        L’étiquette PDF est à envoyer à vos fournisseurs : elle explique en français et en anglais comment marquer les
        cartons, avec six étiquettes prêtes à découper.
      </p>
    </>
  );
}

/** Encart sombre (le client a déjà des dossiers) : mark, Copier, Étiquette PDF. */
export function BarreShippingMark({ valeur }: { valeur: string }) {
  return (
    <section aria-label="Votre shipping mark" className="flex flex-col gap-2.5 rounded-2xl bg-navy px-4 py-3.5 text-white shadow-[0_10px_30px_rgba(10,36,99,.25)] sm:px-5">
      <p className="m-0 text-[11px] font-bold uppercase tracking-wider text-white/75">Votre shipping mark · à inscrire sur chaque colis</p>
      <div className="flex flex-wrap items-center gap-2">
        <span className="ec-tampon rounded-lg border-2 border-dashed border-orange px-2.5 py-1 font-mono text-lg font-bold tracking-[.06em] text-orange-light">
          {valeur}
        </span>
        <BoutonCopier valeur={valeur} className="!min-h-9 !border-0 !bg-white/10 !px-3 !text-[13px] !text-white hover:!bg-white/20" />
        <a href={URL_ETIQUETTE} className="btn btn-sm btn-o !min-h-9 !px-3.5 !text-[13px]">
          Étiquette PDF (FR/EN)
        </a>
      </div>
    </section>
  );
}

const ETAPES_ACCUEIL = [
  { icone: "carton", titre: "Marquez vos cartons", texte: "Votre shipping mark sur chaque carton, bien visible." },
  { icone: "fret", titre: "Envoyez-les à notre entrepôt", texte: "En Chine, à Dubaï, en Indonésie ou en Inde." },
  { icone: "transparence", titre: "Suivez-les ici", texte: "Chaque étape s’affiche, et vous êtes prévenu par e-mail." },
] as const;

/** État vide (aucun colis) : grand shipping mark puis les 3 étapes, qui apparaissent l'une après l'autre. */
export function AccueilSansColis({ valeur }: { valeur: string }) {
  return (
    <>
      <section
        aria-labelledby="titre-shipping-mark"
        className="pop flex flex-col items-center gap-4 rounded-3xl bg-white px-5 py-7 text-center"
        style={delai(80)}
      >
        <h3 id="titre-shipping-mark" className="m-0 text-lg text-navy">
          Votre shipping mark
        </h3>
        <ShippingMark valeur={valeur} />
        <div className="flex max-w-[560px] flex-col gap-2">
          <Explication />
        </div>
        <a href={URL_ETIQUETTE} className="btn btn-n btn-sm">
          Télécharger l’étiquette PDF (FR / EN)
        </a>
      </section>

      <section aria-labelledby="titre-premiers-pas" className="flex flex-col gap-4">
        <h3 id="titre-premiers-pas" className="pop m-0 text-center text-lg text-navy" style={delai(500)}>
          Comment ça marche ?
        </h3>
        <div className="relative">
          {/* Trajet animé du carton entre les étapes (desktop) */}
          <div aria-hidden="true" className="pointer-events-none absolute inset-x-[16%] top-7 hidden h-0 border-t-2 border-dashed border-mist md:block">
            <span className="ec-trajet absolute -top-[15px] left-0 flex h-7 w-7 items-center justify-center rounded-lg bg-orange text-navy opacity-0 shadow-md motion-reduce:hidden">
              <Icon name="carton" size={16} strokeWidth={2.2} />
            </span>
          </div>
          <ol className="relative m-0 grid list-none gap-4 p-0 md:grid-cols-3 md:gap-6">
            {ETAPES_ACCUEIL.map((e, i) => (
              <li key={e.titre} className="pop flex items-start gap-4 md:flex-col md:items-center md:text-center" style={delai(650 + i * 220)}>
                <span className="relative flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-soft text-navy">
                  <Icon name={e.icone} size={26} />
                  <span className="absolute -right-1.5 -top-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-orange text-xs font-bold text-navy">
                    {i + 1}
                  </span>
                </span>
                <span className="flex flex-col gap-1">
                  <strong className="text-[15px] text-navy">{e.titre}</strong>
                  <span className="text-sm text-subtle">{e.texte}</span>
                </span>
              </li>
            ))}
          </ol>
        </div>
      </section>
    </>
  );
}
