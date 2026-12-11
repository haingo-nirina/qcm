"use client";

import type { Id, Pays } from "@/types";

/** Pays traités par un partenaire : cases à cocher ; aucune case cochée = tous les pays. */
export function ChoixPays({
  pays,
  valeur,
  onChange,
  disabled,
  legende,
}: {
  pays: Pays[];
  valeur: Id[];
  onChange: (ids: Id[]) => void;
  disabled?: boolean;
  legende: string;
}) {
  const basculer = (id: Id) => onChange(valeur.includes(id) ? valeur.filter((x) => x !== id) : [...valeur, id]);
  return (
    <fieldset className="m-0 flex flex-col gap-1.5 border-0 p-0" disabled={disabled}>
      <legend className="sr-only">{legende}</legend>
      <div className="flex flex-wrap gap-x-3 gap-y-1.5">
        {pays.map((p) => (
          <label key={p.id} className="inline-flex cursor-pointer items-center gap-1.5 text-[13px] font-normal text-[#0A2463]">
            <input type="checkbox" checked={valeur.includes(p.id)} onChange={() => basculer(p.id)} />
            {p.nom}
          </label>
        ))}
      </div>
      <span className="text-xs font-normal text-[#5A6987]">
        {valeur.length ? "Ne voit et ne traite que les dossiers de ces pays." : "Aucun pays coché : tous les pays."}
      </span>
    </fieldset>
  );
}
