import { libellesSection, sectionOuverte, sectionsDossier, sectionTerminee } from "@/lib/libelles";
import type { SectionDossier, StatutDossier } from "@/types";

export type EtatSection = "terminee" | "en_cours" | "verrouillee";

export function etatSection(section: SectionDossier, statut: StatutDossier): EtatSection {
  if (sectionTerminee(section, statut)) return "terminee";
  return sectionOuverte(section, statut) ? "en_cours" : "verrouillee";
}

/** Rond d'une grande étape : coche verte (terminée), point orange (en cours), cadenas gris (pas encore ouverte). */
export function PastilleSection({ etat, taille = 22 }: { etat: EtatSection; taille?: number }) {
  const base = "inline-flex shrink-0 items-center justify-center rounded-full";
  const style = { width: taille, height: taille };
  if (etat === "terminee") {
    return (
      <span className={`${base} bg-[#16A34A] text-white`} style={style} aria-hidden="true">
        <svg viewBox="0 0 24 24" width={taille * 0.62} height={taille * 0.62} fill="none" stroke="currentColor" strokeWidth={3.2} strokeLinecap="round" strokeLinejoin="round">
          <path d="M5 12.5l4.5 4.5L19 7.5" />
        </svg>
      </span>
    );
  }
  if (etat === "en_cours") {
    return (
      <span className={`${base} bg-[#FFF1DD] ring-2 ring-[#F58A07]`} style={style} aria-hidden="true">
        <span className="h-2 w-2 rounded-full bg-[#F58A07]" />
      </span>
    );
  }
  return (
    <span className={`${base} border-2 border-[#D5DCEA] bg-white text-[#9AA6BF]`} style={style} aria-hidden="true">
      <svg viewBox="0 0 24 24" width={taille * 0.5} height={taille * 0.5} fill="none" stroke="currentColor" strokeWidth={2.6} strokeLinecap="round">
        <rect x="5" y="11" width="14" height="9" rx="2" />
        <path d="M8 11V8a4 4 0 0 1 8 0v3" />
      </svg>
    </span>
  );
}

const texteEtat: Record<EtatSection, string> = { terminee: "terminée", en_cours: "en cours", verrouillee: "pas encore commencée" };

/** Les 3 grandes étapes en ligne (tableau du back-office). */
export function Avancement({ statut }: { statut: StatutDossier }) {
  return (
    <ol className="m-0 flex list-none items-center gap-1 p-0" aria-label="Grandes étapes">
      {sectionsDossier.map((s, i) => {
        const etat = etatSection(s, statut);
        return (
          <li key={s} className="flex items-center gap-1" title={`${libellesSection[s].equipe} : ${texteEtat[etat]}`}>
            {i > 0 && <span aria-hidden="true" className={`h-0.5 w-3 rounded ${etat === "verrouillee" ? "bg-[#D5DCEA]" : "bg-[#16A34A]"}`} />}
            <PastilleSection etat={etat} taille={20} />
            <span className="sr-only">
              {libellesSection[s].equipe} : {texteEtat[etat]}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
