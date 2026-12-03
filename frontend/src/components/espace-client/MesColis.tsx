"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { formatDateCourte, formatDateLongue } from "@/lib/dates";
import { libellesStatutColis, mesuresColis, ordreStatutsColis, precisionEtape } from "@/lib/libelles";
import { getMesColis } from "@/services/colis";
import { getPays } from "@/services/departs";
import type { Colis, Id, Pays, StatutColis } from "@/types";
import { Erreur } from "./ui";

const champFiltre = "field !min-h-11 !py-2 font-normal";

/** Liste des colis du client, filtrable par origine et par étape. */
export function MesColis({ shippingMark }: { shippingMark: string }) {
  const [pays, setPays] = useState<Pays[]>([]);
  const [paysId, setPaysId] = useState<Id | "">("");
  const [statut, setStatut] = useState<StatutColis | "">("");
  const [colis, setColis] = useState<Colis[] | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);

  useEffect(() => {
    getPays().then(setPays).catch(() => {});
  }, []);

  useEffect(() => {
    let actif = true;
    getMesColis({ pays_id: paysId || undefined, statut: statut || undefined })
      .then((c) => {
        if (!actif) return;
        setColis(c);
        setErreur(null);
      })
      .catch((e: unknown) => actif && setErreur(e instanceof Error ? e.message : "Impossible de charger vos colis."));
    return () => {
      actif = false;
    };
  }, [paysId, statut]);

  const filtre = Boolean(paysId || statut);

  return (
    <section aria-labelledby="titre-colis" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h3 id="titre-colis" className="m-0 text-lg text-navy">
          Mes colis {colis && <span className="font-normal text-subtle">({colis.length})</span>}
        </h3>
        <div className="flex flex-wrap gap-2.5">
          <label className="flex flex-col gap-1 text-xs font-semibold text-subtle">
            Origine
            <select className={champFiltre} value={paysId} onChange={(e) => setPaysId(e.target.value ? Number(e.target.value) : "")}>
              <option value="">Toutes</option>
              {pays.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nom}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-xs font-semibold text-subtle">
            Étape
            <select className={champFiltre} value={statut} onChange={(e) => setStatut(e.target.value as StatutColis | "")}>
              <option value="">Toutes</option>
              {ordreStatutsColis.map((s) => (
                <option key={s} value={s}>
                  {libellesStatutColis[s]}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      <Erreur>{erreur}</Erreur>
      {!colis && !erreur && (
        <p role="status" className="m-0 py-6 text-center text-sm text-subtle">
          Chargement de vos colis…
        </p>
      )}
      {colis?.length === 0 && (
        <div className="flex items-center gap-4 rounded-2xl border border-dashed border-line px-5 py-6 text-sm text-subtle">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-soft text-navy">
            <Icon name="fret" size={22} />
          </span>
          {filtre ? (
            "Aucun colis ne correspond à ces filtres."
          ) : (
            <span>
              Aucun colis pour l’instant. Dès que vos cartons marqués <strong className="text-navy">{shippingMark}</strong> arrivent
              à notre entrepôt, ils apparaissent ici et vous êtes prévenu par e-mail.
            </span>
          )}
        </div>
      )}
      <ul className="m-0 flex list-none flex-col gap-4 p-0">
        {colis?.map((c) => (
          <li key={c.id}>
            <FicheColis colis={c} />
          </li>
        ))}
      </ul>
    </section>
  );
}

function FicheColis({ colis: c }: { colis: Colis }) {
  const mesures = mesuresColis(c);
  const infos: [string, string][] = [
    ["Cartons", String(c.nombre_cartons)],
    ...(mesures ? ([["Poids / volume", mesures]] as [string, string][]) : []),
    ...(c.arrivee_estimee && c.statut !== "livre" ? ([["Arrivée estimée", formatDateLongue(c.arrivee_estimee)]] as [string, string][]) : []),
  ];

  return (
    <article aria-labelledby={`colis-${c.id}`} className="rounded-3xl border border-line bg-white p-5 shadow-[0_10px_30px_rgba(10,36,99,.06)] sm:p-6">
      <div className="flex flex-wrap gap-5">
        {c.photo_url && (
          <a href={c.photo_url} target="_blank" rel="noopener noreferrer" className="shrink-0" title="Voir la photo à la réception">
            <Image
              src={c.photo_url}
              alt={`Photo du colis n° ${c.id} à la réception`}
              width={112}
              height={112}
              className="h-28 w-28 rounded-2xl object-cover"
            />
          </a>
        )}
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <h4 id={`colis-${c.id}`} className="m-0 text-base text-navy">
              Colis n° {c.id}
            </h4>
            <span className="rounded-full bg-soft px-2.5 py-0.5 text-xs font-semibold text-navy">{c.pays.nom}</span>
            <span
              className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                c.statut === "disponible" ? "bg-[#E6F7EC] text-[#157F3B]" : c.statut === "livre" ? "bg-page text-subtle" : "bg-[#FFF4E5] text-[#9A5B00]"
              }`}
            >
              {libellesStatutColis[c.statut]}
            </span>
          </div>
          {c.description && <p className="m-0 text-sm text-body">{c.description}</p>}
          <dl className="m-0 flex flex-wrap gap-x-6 gap-y-1 text-sm">
            {infos.map(([d, v]) => (
              <div key={d} className="flex gap-1.5">
                <dt className="text-subtle">{d} :</dt>
                <dd className="m-0 font-semibold text-navy">{v}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
      <Frise colis={c} />
    </article>
  );
}

/** Les 6 étapes : franchies (✓ et date), en cours (orange), à venir (grises). */
function Frise({ colis: c }: { colis: Colis }) {
  const actuelle = ordreStatutsColis.indexOf(c.statut);
  // Date de la dernière fois où le colis est passé à chaque étape
  const dates = new Map(c.etapes.map((e) => [e.statut, e]));

  return (
    <ol className="m-0 mt-5 grid list-none gap-3 p-0 sm:grid-cols-6 sm:gap-1" aria-label={`Suivi du colis n° ${c.id}`}>
      {ordreStatutsColis.map((s, i) => {
        const etat = i < actuelle ? "fait" : i === actuelle ? "actuel" : "avenir";
        const e = dates.get(s);
        const precision = etat !== "avenir" ? precisionEtape(s, c) : null;
        return (
          <li key={s} className="flex items-start gap-3 sm:flex-col sm:items-center sm:gap-2 sm:text-center" aria-current={etat === "actuel" ? "step" : undefined}>
            <span
              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                etat === "fait" ? "bg-navy text-white" : etat === "actuel" ? "bg-orange text-navy ring-4 ring-orange/25" : "bg-page text-subtle"
              }`}
            >
              {etat === "fait" ? <Icon name="check" size={16} strokeWidth={3} /> : i + 1}
            </span>
            <span className="flex flex-col gap-0.5">
              <span className={`text-[13px] leading-tight ${etat === "avenir" ? "text-subtle" : "font-semibold text-navy"}`}>
                {libellesStatutColis[s]}
                <span className="sr-only">{etat === "fait" ? " (étape franchie)" : etat === "actuel" ? " (étape actuelle)" : " (à venir)"}</span>
              </span>
              {precision && <span className="text-xs text-body">{precision}</span>}
              {e && etat !== "avenir" && <span className="text-xs text-subtle">{formatDateCourte(e.date)}</span>}
              {e?.commentaire && etat === "actuel" && <span className="text-xs italic text-body">{e.commentaire}</span>}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
