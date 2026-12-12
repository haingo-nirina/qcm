"use client";

import type { Id, Pays } from "@/types";

/** Pays traités par un partenaire : cases à cocher, au moins une (la dernière cochée ne peut pas être décochée). */
export function ChoixPays({
  pays,
  valeur,
  onChange,
  disabled,
  legende,
  erreur,
}: {
  pays: Pays[];
  valeur: Id[];
  onChange: (ids: Id[]) => void;
  disabled?: boolean;
  legende: string;
  /** Message d'erreur (formulaire de création) */
  erreur?: string;
}) {
  const basculer = (id: Id) => onChange(valeur.includes(id) ? valeur.filter((x) => x !== id) : [...valeur, id]);
  return (
    <fieldset className="m-0 flex flex-col gap-1.5 border-0 p-0" disabled={disabled}>
      <legend className="sr-only">{legende}</legend>
      <div className="flex flex-wrap gap-x-3 gap-y-1.5">
        {pays.map((p) => (
          <label key={p.id} className="inline-flex cursor-pointer items-center gap-1.5 text-[13px] font-normal text-[#0A2463]">
            <input
              type="checkbox"
              checked={valeur.includes(p.id)}
              disabled={valeur.length === 1 && valeur[0] === p.id}
              title={valeur.length === 1 && valeur[0] === p.id ? "Un partenaire traite au moins un pays" : undefined}
              onChange={() => basculer(p.id)}
            />
            {p.nom}
          </label>
        ))}
      </div>
      {erreur ? (
        <span role="alert" className="bo-erreur">
          {erreur}
        </span>
      ) : (
        <span className="text-xs font-normal text-[#5A6987]">
          {valeur.length ? "Ne voit et ne traite que les dossiers de ces pays." : "Cochez au moins un pays."}
        </span>
      )}
    </fieldset>
  );
}
