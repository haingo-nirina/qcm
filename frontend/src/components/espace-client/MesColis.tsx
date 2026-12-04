"use client";

import Image from "next/image";
import { useEffect, useId, useMemo, useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { messagesWhatsApp, NUMERO_AGENCE } from "@/config/site";
import { formatDate, joursRestants } from "@/lib/dates";
import { libellesStatutColis, mesuresColis, ordreStatutsColis, precisionEtape } from "@/lib/libelles";
import type { Colis, Id, StatutColis } from "@/types";
import { delai } from "./BlocsShippingMark";
import { BoutonCopier } from "./ui";

const champFiltre = "field !min-h-10 !w-auto !py-1.5 !text-sm font-normal";
/** Nombre de colis à partir duquel les filtres Origine / Étape s'affichent. */
const SEUIL_FILTRES = 4;

/** Référence de suivi affichée au client (à remplacer par le champ « reference » quand le backend l'aura). */
const reference = (c: Colis) => `n° ${c.id}`;
const rang = (s: StatutColis) => ordreStatutsColis.indexOf(s);
/** Pas encore arrivé à Madagascar : la date d'arrivée estimée a un sens. */
const enRoute = (c: Colis) => rang(c.statut) < rang("arrive_madagascar");

/** Compteur qui monte de 0 à `cible` (immédiat si l'utilisateur limite les animations). */
function useCompteur(cible: number, duree = 700) {
  const [valeur, setValeur] = useState(0);
  useEffect(() => {
    const instantane = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0;
    const debut = performance.now();
    const pas = (t: number) => {
      const p = instantane ? 1 : Math.min(1, (t - debut) / duree);
      setValeur(Math.round(cible * (1 - (1 - p) ** 3)));
      if (p < 1) raf = requestAnimationFrame(pas);
    };
    raf = requestAnimationFrame(pas);
    return () => cancelAnimationFrame(raf);
  }, [cible, duree]);
  return valeur;
}

/* ------------------------------------------------------------------ résumé */

/** Résumé en 3 chiffres : colis en cours, disponibles à l'agence, prochaine arrivée. */
export function ResumeColis({ colis }: { colis: Colis[] }) {
  const enCours = colis.filter((c) => c.statut !== "livre").length;
  const disponibles = colis.filter((c) => c.statut === "disponible").length;
  const prochaine = colis
    .filter((c) => enRoute(c) && c.arrivee_estimee && joursRestants(c.arrivee_estimee) >= 0)
    .map((c) => c.arrivee_estimee as string)
    .sort()[0];

  const n1 = useCompteur(enCours);
  const n2 = useCompteur(disponibles);

  let dans = "";
  if (prochaine) {
    const j = joursRestants(prochaine);
    dans = j === 0 ? "aujourd’hui" : j === 1 ? "demain" : `dans ${j} jours`;
  }

  const carte = "pop flex flex-col gap-1 rounded-2xl border border-line bg-white px-4 py-3";
  return (
    <section aria-label="Résumé de vos colis" className="grid gap-3 sm:grid-cols-3">
      <div className={carte} style={delai(160)}>
        <span className="text-[13px] text-subtle">Colis en cours</span>
        <strong className="font-display text-2xl text-navy tabular-nums">{n1}</strong>
      </div>
      <div className={`${carte} ${disponibles > 0 ? "!border-ok/30 !bg-ok-bg" : ""}`} style={delai(240)}>
        <span className={`text-[13px] ${disponibles > 0 ? "text-ok-text" : "text-subtle"}`}>Disponibles à l’agence</span>
        <strong className={`font-display text-2xl tabular-nums ${disponibles > 0 ? "text-ok-text" : "text-navy"}`}>{n2}</strong>
      </div>
      <div className={carte} style={delai(320)}>
        <span className="text-[13px] text-subtle">Prochaine arrivée</span>
        {prochaine ? (
          <strong className="font-display text-lg leading-8 text-navy">
            {formatDate(prochaine, { annee: false })} <span className="text-sm font-normal text-subtle">· {dans}</span>
          </strong>
        ) : (
          <span className="text-sm leading-8 text-subtle">Aucune arrivée prévue</span>
        )}
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ liste */

/** Liste des colis du client ; filtres Origine / Étape à partir de 4 colis. */
export function MesColis({ colis }: { colis: Colis[] }) {
  const [paysId, setPaysId] = useState<Id | "">("");
  const [statut, setStatut] = useState<StatutColis | "">("");

  // Origines présentes dans les colis du client (pas de choix vide)
  const pays = useMemo(() => [...new Map(colis.map((c) => [c.pays.id, c.pays])).values()], [colis]);
  const avecFiltres = colis.length >= SEUIL_FILTRES;
  const visibles = colis.filter((c) => (!paysId || c.pays.id === paysId) && (!statut || c.statut === statut));

  return (
    <section aria-labelledby="titre-colis" className="flex flex-col gap-4">
      <div className="pop flex flex-wrap items-center justify-between gap-3" style={delai(400)}>
        <h3 id="titre-colis" className="m-0 text-lg text-navy">
          Mes colis{" "}
          <span className="font-normal text-subtle">
            ({visibles.length !== colis.length ? `${visibles.length} sur ${colis.length}` : colis.length})
          </span>
        </h3>
        {avecFiltres && (
          <div className="flex flex-wrap items-center gap-2">
            <label className="sr-only" htmlFor="filtre-origine">
              Origine
            </label>
            <select id="filtre-origine" className={champFiltre} value={paysId} onChange={(e) => setPaysId(e.target.value ? Number(e.target.value) : "")}>
              <option value="">Toutes origines</option>
              {pays.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nom}
                </option>
              ))}
            </select>
            <label className="sr-only" htmlFor="filtre-etape">
              Étape
            </label>
            <select id="filtre-etape" className={champFiltre} value={statut} onChange={(e) => setStatut(e.target.value as StatutColis | "")}>
              <option value="">Toutes étapes</option>
              {ordreStatutsColis.map((s) => (
                <option key={s} value={s}>
                  {libellesStatutColis[s]}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {visibles.length === 0 && (
        <div className="flex items-center gap-4 rounded-2xl border border-dashed border-line px-5 py-6 text-sm text-subtle">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-soft text-navy">
            <Icon name="carton" size={22} />
          </span>
          Aucun colis ne correspond à ces filtres.
        </div>
      )}
      <ul className={`m-0 grid list-none gap-4 p-0 ${visibles.length >= 2 ? "lg:grid-cols-2" : ""}`}>
        {visibles.map((c, i) => (
          <li key={c.id} className="pop flex" style={delai(480 + Math.min(i, 5) * 90)}>
            <FicheColis colis={c} />
          </li>
        ))}
      </ul>
    </section>
  );
}

/* ------------------------------------------------------------------ carte */

function FicheColis({ colis: c }: { colis: Colis }) {
  const ref = reference(c);
  const mesures = mesuresColis(c);
  const description = c.description?.trim();

  let arrivee: string | null = null;
  if (c.arrivee_estimee && enRoute(c)) {
    const j = joursRestants(c.arrivee_estimee);
    arrivee = formatDate(c.arrivee_estimee) + (j > 0 ? ` · J-${j}` : j === 0 ? " · aujourd’hui" : "");
  }
  const infos: [string, string][] = [
    ["Cartons", String(c.nombre_cartons)],
    ...(mesures ? ([["Poids / volume", mesures]] as [string, string][]) : []),
    ...(arrivee ? ([["Arrivée estimée", arrivee]] as [string, string][]) : []),
  ];
  const lienQuestion = `https://wa.me/${NUMERO_AGENCE.replace(/\D/g, "")}?text=${encodeURIComponent(messagesWhatsApp.questionColis(ref))}`;

  return (
    <article
      aria-labelledby={`colis-${c.id}`}
      className="flex w-full flex-col gap-4 rounded-3xl border border-line bg-white p-4 shadow-[0_8px_24px_rgba(10,36,99,.06)] sm:p-6"
    >
      <div className="flex gap-4">
        {c.photo_url && (
          <a href={c.photo_url} target="_blank" rel="noopener noreferrer" className="shrink-0" title="Voir la photo à la réception">
            <Image
              src={c.photo_url}
              alt={`Photo du colis ${ref} à la réception`}
              width={96}
              height={96}
              className="h-20 w-20 rounded-2xl object-cover sm:h-24 sm:w-24"
            />
          </a>
        )}
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <h4 id={`colis-${c.id}`} className="m-0 flex items-center gap-0.5 text-base text-navy">
              Colis {ref}
              <BoutonCopier valeur={ref} libelle="Copier la référence" discret />
            </h4>
            <span className="rounded-full bg-soft px-2.5 py-0.5 text-xs font-semibold text-navy">{c.pays.nom}</span>
            {c.statut === "disponible" && (
              <span className="rounded-full bg-ok-bg px-2.5 py-0.5 text-xs font-semibold text-ok-text">Disponible au retrait</span>
            )}
          </div>
          {description ? (
            <p className="m-0 text-sm text-body">{description.charAt(0).toLocaleUpperCase("fr-FR") + description.slice(1)}</p>
          ) : (
            <p className="m-0 text-sm italic text-subtle">Description à compléter</p>
          )}
          <dl className="m-0 flex flex-wrap gap-x-5 gap-y-1 text-[13px]">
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

      <div className="mt-auto flex justify-end">
        <a href={lienQuestion} target="_blank" rel="noopener noreferrer" className="btn btn-sm btn-l !min-h-9 !px-3.5 !text-[13px]">
          <Icon name="whatsapp" size={16} />
          Une question ?
        </a>
      </div>
    </article>
  );
}

/* ------------------------------------------------------------------ frise */

type Etat = "fait" | "actuel" | "avenir";
const texteEtat: Record<Etat, string> = { fait: "terminée", actuel: "en cours", avenir: "à venir" };

/**
 * Les 6 étapes. Desktop (≥ 768 px) : frise horizontale reliée par une ligne.
 * Mobile : barre de progression repliée, « Voir le détail » déplie la frise verticale.
 * Les traits verts se remplissent l'un après l'autre à l'affichage.
 */
function Frise({ colis: c }: { colis: Colis }) {
  const [ouvert, setOuvert] = useState(false);
  const idFrise = useId();
  const livre = c.statut === "livre";
  const actuelle = rang(c.statut);
  // Dernière date de passage à chaque étape (les étapes arrivent triées par date croissante)
  const dates = new Map(c.etapes.map((e) => [e.statut, e]));
  const etatDe = (i: number): Etat => (i < actuelle || livre ? "fait" : i === actuelle ? "actuel" : "avenir");
  const total = ordreStatutsColis.length;

  return (
    <div className="border-t border-line pt-4">
      {/* Mobile : frise repliée */}
      <div className="flex flex-col gap-2 md:hidden">
        <div className="flex items-center justify-between gap-3 text-[13px]">
          <span className="min-w-0">
            <span className="text-subtle">
              Étape {actuelle + 1}/{total} ·{" "}
            </span>
            <strong className="text-navy">{libellesStatutColis[c.statut]}</strong>
          </span>
          <button
            type="button"
            aria-expanded={ouvert}
            aria-controls={idFrise}
            onClick={() => setOuvert((o) => !o)}
            className="inline-flex shrink-0 cursor-pointer items-center gap-1 border-0 bg-transparent p-0 text-[13px] font-semibold text-navy"
          >
            {ouvert ? "Masquer" : "Voir le détail"}
            <Icon name="fleche" size={14} className={`transition-transform ${ouvert ? "-rotate-90" : "rotate-90"}`} />
          </button>
        </div>
        <div
          role="progressbar"
          aria-label={`Suivi du colis ${reference(c)}`}
          aria-valuemin={1}
          aria-valuemax={total}
          aria-valuenow={actuelle + 1}
          aria-valuetext={`Étape ${actuelle + 1} sur ${total} : ${libellesStatutColis[c.statut]}`}
          className="flex h-1.5 overflow-hidden rounded-full bg-page"
        >
          <div className="ec-barre flex h-full w-full">
            <span className="h-full bg-ok" style={{ width: `${((livre ? total : actuelle) / total) * 100}%` }} />
            {!livre && <span className="h-full bg-orange" style={{ width: `${100 / total}%` }} />}
          </div>
        </div>
      </div>

      <ol
        id={idFrise}
        aria-label={`Suivi du colis ${reference(c)}`}
        className={`m-0 mt-4 list-none flex-col p-0 md:mt-0 md:grid md:grid-cols-6 ${ouvert ? "flex" : "hidden"}`}
      >
        {ordreStatutsColis.map((s, i) => {
          const etat = etatDe(i);
          const e = etat !== "avenir" ? dates.get(s) : undefined;
          const date = e ? formatDate(e.date) : null;
          const precision = etat !== "avenir" ? precisionEtape(s) : null;
          const commentaire = etat === "actuel" ? e?.commentaire : null;
          const traitFait = i < actuelle || livre;
          const delaiTrait = delai(250 + i * 160);
          return (
            <li
              key={s}
              aria-label={[`${libellesStatutColis[s]} : ${texteEtat[etat]}`, date && `le ${date}`, precision, commentaire].filter(Boolean).join(", ")}
              aria-current={etat === "actuel" ? "step" : undefined}
              className="relative flex min-w-0 gap-3 pb-5 last:pb-0 md:flex-col md:items-center md:gap-2 md:px-0.5 md:pb-0 md:text-center"
            >
              {i < total - 1 && (
                <>
                  {/* Ligne verticale (mobile) */}
                  <span aria-hidden="true" className="absolute bottom-0 left-[15px] top-8 w-0.5 bg-line md:hidden">
                    {traitFait && <span className="ec-trait-y block h-full w-full bg-ok" style={delaiTrait} />}
                  </span>
                  {/* Ligne horizontale (desktop) : du rond actuel au suivant */}
                  <span aria-hidden="true" className="absolute left-[calc(50%+20px)] top-[15px] hidden h-0.5 w-[calc(100%-40px)] bg-line md:block">
                    {traitFait && <span className="ec-trait-x block h-full w-full bg-ok" style={delaiTrait} />}
                  </span>
                </>
              )}
              <span className="relative flex h-8 w-8 shrink-0">
                {etat === "actuel" && <span aria-hidden="true" className="ec-pulse absolute inset-0 rounded-full bg-orange" />}
                <span
                  className={`ec-rond relative flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold ${
                    etat === "fait"
                      ? "bg-ok text-white"
                      : etat === "actuel"
                        ? "bg-orange text-navy ring-4 ring-orange/25"
                        : "border-2 border-line bg-white text-subtle"
                  }`}
                  style={delai(150 + i * 160)}
                >
                  {etat === "fait" ? <Icon name="check" size={16} strokeWidth={3} /> : i + 1}
                </span>
              </span>
              <span aria-hidden="true" className="flex min-w-0 flex-col gap-0.5 pt-1.5 md:pt-0">
                <span
                  className={`text-[13px] leading-tight md:hyphens-auto md:text-xs md:[overflow-wrap:anywhere] ${
                    etat === "actuel" ? "font-bold text-navy" : etat === "fait" ? "font-medium text-navy" : "text-subtle"
                  }`}
                >
                  {libellesStatutColis[s]}
                </span>
                {date && <span className="text-xs text-subtle md:text-[11px]">{date}</span>}
                {precision && <span className="text-xs text-body md:text-[11px]">{precision}</span>}
                {commentaire && <span className="text-xs italic text-body md:text-[11px]">{commentaire}</span>}
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
