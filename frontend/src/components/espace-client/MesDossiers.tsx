"use client";

import Image from "next/image";
import { Fragment, useEffect, useId, useState } from "react";
import { Icon, type NomIcone } from "@/components/ui/Icon";
import { messagesWhatsApp, NUMERO_AGENCE } from "@/config/site";
import { formatDate, joursRestants } from "@/lib/dates";
import {
  libellesSection,
  libellesModeExpedition,
  libellesStatutDossier,
  mesures,
  ordreStatutsDossier,
  rangStatut,
  sectionDuStatut,
  sectionsDossier,
  sectionTerminee,
  statutsDeSection,
} from "@/lib/libelles";
import type { Dossier, SectionDossier, StatutDossier } from "@/types";
import { delai } from "./BlocsShippingMark";
import { BoutonCopier } from "./ui";

const TOTAL = ordreStatutsDossier.length;

/** Pas encore arrivé au port : les dates estimées ont un sens. */
const enRoute = (d: Dossier) => rangStatut(d.statut) < rangStatut("arrivee_port");
const pasParti = (d: Dossier) => rangStatut(d.statut) < rangStatut("transit_maritime");
/** Marchandise prête ou remise : couleur verte au lieu d'orange. */
const estPret = (s: StatutDossier) => s === "en_entrepot" || s === "livre";
/** Numéro de l'étape en cours (1 à 11). */
const numeroEtape = (s: StatutDossier) => rangStatut(s) + 1;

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

/** « 12 janv. 2027 · J-5 » */
function avecJours(iso: string): string {
  const j = joursRestants(iso);
  return formatDate(iso) + (j > 0 ? ` · J-${j}` : j === 0 ? " · aujourd’hui" : "");
}

const majuscule = (s: string) => s.charAt(0).toLocaleUpperCase("fr-FR") + s.slice(1);
/** Minuscules sans accents, pour la recherche. */
const simplifier = (s: string) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

const iconeStatut: Record<StatutDossier, NomIcone> = {
  creation_dossier: "sourcing",
  attente_devis: "sourcing",
  attente_approbation: "sourcing",
  approuve_client: "check",
  commande_client: "paiement",
  paiement_fournisseur: "paiement",
  reception_marchandise: "carton",
  mise_fob: "carton",
  transit_maritime: "fret",
  arrivee_port: "lieu",
  dedouanement: "douane",
  en_entrepot: "carton",
  livre: "check",
};

/** Phrase qui explique au client le statut en cours (et ce qu'on attend de lui, le cas échéant). */
function explication(d: Dossier): string {
  switch (d.statut) {
    case "creation_dossier":
      return "Votre dossier est ouvert : notre équipe enregistre votre demande.";
    case "attente_devis":
      return "Votre demande est enregistrée : notre équipe prépare votre devis.";
    case "attente_approbation":
      return `Votre devis${d.numero_devis ? ` n° ${d.numero_devis}` : ""} est prêt : vérifiez-le et confirmez-le-nous pour lancer la commande.`;
    case "approuve_client":
      return "Merci, votre devis est validé : nous confirmons votre commande.";
    case "commande_client":
      return "Commande confirmée : nous réglons votre fournisseur.";
    case "paiement_fournisseur":
      return "Votre fournisseur est payé : notre agent attend la réception de votre marchandise.";
    case "reception_marchandise":
      return `Votre marchandise a été reçue et contrôlée par notre agent${d.pays ? ` (${d.pays.nom})` : ""}.`;
    case "mise_fob":
      return "Votre marchandise est au port de départ, prête à embarquer.";
    case "transit_maritime":
      return "Votre marchandise est en mer, en route vers Madagascar.";
    case "arrivee_port":
      return "Votre marchandise est arrivée au port à Madagascar.";
    case "dedouanement":
      return "Votre marchandise est en cours de dédouanement.";
    case "en_entrepot":
      return "Votre marchandise vous attend à notre entrepôt : vous pouvez venir la récupérer.";
    case "livre":
      return "Marchandise livrée / récupérée. Merci de votre confiance !";
  }
}

/* ------------------------------------------------------------------ résumé */

/** Résumé en 4 tuiles : dossiers en cours, en mer, disponibles à l'entrepôt, prochaine arrivée. */
export function ResumeDossiers({ dossiers }: { dossiers: Dossier[] }) {
  const enCours = dossiers.filter((d) => d.statut !== "livre").length;
  const enMer = dossiers.filter((d) => d.statut === "transit_maritime").length;
  const disponibles = dossiers.filter((d) => d.statut === "en_entrepot").length;
  const prochaine = dossiers
    .filter((d) => enRoute(d) && d.arrivee_estimee && joursRestants(d.arrivee_estimee) >= 0)
    .map((d) => d.arrivee_estimee as string)
    .sort()[0];

  const n1 = useCompteur(enCours);
  const n2 = useCompteur(enMer);
  const n3 = useCompteur(disponibles);

  let dans = "";
  if (prochaine) {
    const j = joursRestants(prochaine);
    dans = j === 0 ? "aujourd’hui" : j === 1 ? "demain" : `dans ${j} jours`;
  }

  const carte = "pop flex flex-col gap-1 rounded-2xl border border-line bg-white px-4 py-3";
  const chiffre = "font-display text-2xl tabular-nums";
  return (
    <section aria-label="Résumé de vos dossiers" className="grid grid-cols-2 gap-3 md:grid-cols-4">
      <div className={carte} style={delai(160)}>
        <span className="text-[13px] text-subtle">Dossiers en cours</span>
        <strong className={`${chiffre} text-navy`}>{n1}</strong>
      </div>
      <div className={`${carte} ${enMer > 0 ? "!border-orange/30 !bg-orange-bg" : ""}`} style={delai(220)}>
        <span className={`text-[13px] ${enMer > 0 ? "text-orange-text" : "text-subtle"}`}>En mer</span>
        <strong className={`${chiffre} ${enMer > 0 ? "text-orange-text" : "text-navy"}`}>{n2}</strong>
      </div>
      <div className={`${carte} ${disponibles > 0 ? "!border-ok/30 !bg-ok-bg" : ""}`} style={delai(280)}>
        <span className={`text-[13px] ${disponibles > 0 ? "text-ok-text" : "text-subtle"}`}>Disponibles à l’entrepôt</span>
        <strong className={`${chiffre} ${disponibles > 0 ? "text-ok-text" : "text-navy"}`}>{n3}</strong>
      </div>
      <div className={carte} style={delai(340)}>
        <span className="text-[13px] text-subtle">Prochaine arrivée</span>
        {prochaine ? (
          <strong className="font-display text-lg leading-8 text-navy">
            {formatDate(prochaine, { annee: false })} <span className="text-sm font-normal text-subtle">· {dans}</span>
          </strong>
        ) : (
          <strong className="text-sm leading-8 text-navy">Aucune arrivée prévue</strong>
        )}
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ tableau */

type Filtre = "tous" | "en_cours" | "livres";

/** Colonnes du tableau (desktop) ; sur mobile chaque ligne s'empile. */
const colonnes = "md:grid md:grid-cols-[minmax(130px,1.1fr)_1.2fr_.8fr_.9fr_1.4fr_1.2fr] md:items-center md:gap-4";

/** Tableau des dossiers : filtres Tous / En cours / Livrés, recherche, lignes dépliables (la première est ouverte). */
export function MesDossiers({ dossiers }: { dossiers: Dossier[] }) {
  const [filtre, setFiltre] = useState<Filtre>("tous");
  const [recherche, setRecherche] = useState("");
  const [ouverts, setOuverts] = useState<Set<Dossier["id"]>>(() => new Set(dossiers.slice(0, 1).map((d) => d.id)));

  const nbLivres = dossiers.filter((d) => d.statut === "livre").length;
  const compte: Record<Filtre, number> = { tous: dossiers.length, en_cours: dossiers.length - nbLivres, livres: nbLivres };
  const libelleFiltre: Record<Filtre, string> = { tous: "Tous", en_cours: "En cours", livres: "Livrés" };

  const q = simplifier(recherche.trim());
  const visibles = dossiers.filter((d) => {
    if (filtre === "en_cours" && d.statut === "livre") return false;
    if (filtre === "livres" && d.statut !== "livre") return false;
    if (!q) return true;
    return [d.numero, d.contenu, d.pays?.nom, d.numero_devis, d.connaissement, d.mode_expedition && libellesModeExpedition[d.mode_expedition]].some((v) => v && simplifier(v).includes(q));
  });

  const basculer = (id: Dossier["id"]) =>
    setOuverts((o) => {
      const n = new Set(o);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });

  return (
    <section aria-labelledby="titre-dossiers" className="pop overflow-hidden rounded-3xl border border-line bg-white" style={delai(400)}>
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6">
        <h3 id="titre-dossiers" className="m-0 text-lg text-navy">
          Mes dossiers <span className="font-normal text-subtle">({dossiers.length})</span>
        </h3>
        <div className="flex flex-wrap items-center gap-2">
          <div role="group" aria-label="Filtrer les dossiers" className="flex gap-1.5">
            {(Object.keys(libelleFiltre) as Filtre[]).map((f) => (
              <button
                key={f}
                type="button"
                aria-pressed={filtre === f}
                onClick={() => setFiltre(f)}
                className={`cursor-pointer rounded-full border px-3 py-1.5 text-[13px] font-semibold transition-colors ${
                  filtre === f ? "border-navy bg-navy text-white" : "border-line bg-white text-navy hover:border-mist"
                }`}
              >
                {libelleFiltre[f]} · {compte[f]}
              </button>
            ))}
          </div>
          <label className="sr-only" htmlFor="recherche-dossiers">
            Rechercher un dossier
          </label>
          <input
            id="recherche-dossiers"
            type="search"
            className="field !min-h-9 !w-full !rounded-full !py-1.5 !text-[13px] sm:!w-56"
            placeholder="Rechercher (réf., marchandise…)"
            value={recherche}
            onChange={(e) => setRecherche(e.target.value)}
          />
        </div>
      </div>

      <div aria-hidden="true" className={`hidden border-y border-line bg-page px-6 py-2.5 text-[11px] font-bold uppercase tracking-wider text-subtle ${colonnes}`}>
        <span>Dossier</span>
        <span>Marchandise</span>
        <span>Origine</span>
        <span>Poids / vol.</span>
        <span>Avancement</span>
        <span>Statut</span>
      </div>

      {visibles.length === 0 ? (
        <p className="m-0 flex items-center gap-3 border-t border-line px-6 py-6 text-sm text-subtle md:border-t-0">
          <Icon name="carton" size={20} />
          Aucun dossier ne correspond à votre recherche.
        </p>
      ) : (
        <ul className="m-0 list-none p-0">
          {visibles.map((d) => (
            <LigneDossier key={d.id} dossier={d} ouvert={ouverts.has(d.id)} onBasculer={() => basculer(d.id)} />
          ))}
        </ul>
      )}
    </section>
  );
}

/** Pastille du statut (point + libellé). */
function PastilleStatut({ statut }: { statut: StatutDossier }) {
  const pret = estPret(statut);
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${
        pret ? "bg-ok-bg text-ok-text" : "bg-orange-bg text-orange-text"
      }`}
    >
      <span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${pret ? "bg-ok" : "bg-orange"}`} />
      {libellesStatutDossier[statut]}
    </span>
  );
}

function LigneDossier({ dossier: d, ouvert, onBasculer }: { dossier: Dossier; ouvert: boolean; onBasculer: () => void }) {
  const idDetail = useId();
  const n = numeroEtape(d.statut);
  const pret = estPret(d.statut);
  const m = mesures(d);

  return (
    <li className={`border-t border-line first:border-t-0 md:first:border-t-0 ${ouvert ? "border-l-4 border-l-orange" : "border-l-4 border-l-transparent"}`}>
      <div className={`flex flex-col gap-2 px-4 py-3.5 sm:px-5 ${colonnes}`}>
        <div className="flex items-center justify-between gap-2 md:justify-start">
          <span className="flex items-center gap-0.5">
            <button
              type="button"
              aria-expanded={ouvert}
              aria-controls={idDetail}
              onClick={onBasculer}
              className="inline-flex cursor-pointer items-center gap-1.5 border-0 bg-transparent p-0 font-display text-[15px] font-bold text-navy"
            >
              <Icon name="fleche" size={14} className={`transition-transform ${ouvert ? "rotate-90" : ""}`} />
              <span className="sr-only">{ouvert ? "Masquer" : "Afficher"} le détail du dossier </span>
              {d.numero}
            </button>
            <BoutonCopier valeur={d.numero} libelle="Copier le numéro de dossier" discret />
          </span>
          <span className="md:hidden">
            <PastilleStatut statut={d.statut} />
          </span>
        </div>
        <span className="text-sm text-body">
          <span className="sr-only">Marchandise : </span>
          {d.contenu ? majuscule(d.contenu) : "Demande en cours d’enregistrement"}
          {d.pays && <span className="text-subtle md:hidden"> · {d.pays.nom}</span>}
        </span>
        <span className="hidden md:block">
          {d.pays ? <span className="rounded-full bg-soft px-2.5 py-0.5 text-xs font-semibold text-navy">{d.pays.nom}</span> : "—"}
        </span>
        <span className="hidden text-[13px] text-body md:block">{m || "—"}</span>
        <div className="flex items-center gap-2.5">
          <div
            role="progressbar"
            aria-label={`Avancement du dossier ${d.numero}`}
            aria-valuemin={1}
            aria-valuemax={TOTAL}
            aria-valuenow={n}
            aria-valuetext={`Étape ${n} sur ${TOTAL}`}
            className="h-1.5 flex-1 overflow-hidden rounded-full bg-line"
          >
            <span className={`ec-barre block h-full rounded-full ${pret ? "bg-ok" : "bg-orange"}`} style={{ width: `${(n / TOTAL) * 100}%` }} />
          </div>
          <span className="text-xs font-semibold text-navy tabular-nums">
            {n} / {TOTAL}
          </span>
        </div>
        <span className="hidden md:block">
          <PastilleStatut statut={d.statut} />
        </span>
      </div>

      <div id={idDetail} hidden={!ouvert} className="flex flex-col gap-5 px-4 pb-5 sm:px-5">
        <Bandeau dossier={d} />
        <div className="grid gap-4 lg:grid-cols-[1fr_300px]">
          <Historique dossier={d} />
          <Infos dossier={d} />
        </div>
      </div>
    </li>
  );
}

/* ------------------------------------------------------------------ bandeau */

/** Le statut en cours mis en avant : phase, explication, prochaine étape et barre d'un segment par statut. */
function Bandeau({ dossier: d }: { dossier: Dossier }) {
  const pret = estPret(d.statut);
  const n = numeroEtape(d.statut);
  const section = sectionDuStatut[d.statut];
  const phase = sectionsDossier.indexOf(section) + 1;
  const suivant = d.statut === "livre" ? null : ordreStatutsDossier[n];

  let eta: string | null = null;
  if (suivant) {
    if (enRoute(d)) eta = d.arrivee_estimee ? `ETA : ${avecJours(d.arrivee_estimee)}` : "ETA : date à confirmer";
    if (pasParti(d) && d.depart_estime) eta = `Départ estimé : ${avecJours(d.depart_estime)}`;
  }

  return (
    <div role="status" className={`flex flex-col gap-4 rounded-2xl border px-4 py-4 sm:px-5 ${pret ? "border-ok/30 bg-ok-bg" : "border-orange/30 bg-orange-bg"}`}>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 flex-1 items-start gap-3.5">
          <span
            aria-hidden="true"
            className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full ring-4 ${
              pret ? "bg-ok text-white ring-ok/20" : "bg-orange text-white ring-orange/25"
            }`}
          >
            <Icon name={iconeStatut[d.statut]} size={22} />
          </span>
          <div className="flex min-w-0 flex-col gap-0.5">
            <span className={`text-[11px] font-bold uppercase tracking-wider ${pret ? "text-ok-text" : "text-orange-text"}`}>
              Phase {phase} · {libellesSection[section].client} · Étape {n} sur {TOTAL}
            </span>
            <strong className="font-display text-xl leading-snug text-navy sm:text-2xl">{libellesStatutDossier[d.statut]}</strong>
            <p className="m-0 text-sm text-body">{explication(d)}</p>
          </div>
        </div>
        {suivant && (
          <div className="rounded-xl border border-line bg-white px-3.5 py-2.5 text-[13px]">
            <span className="block text-xs text-subtle">Prochaine étape</span>
            <strong className="block text-navy">{libellesStatutDossier[suivant]}</strong>
            {eta && <span className="block text-xs text-subtle">{eta}</span>}
          </div>
        )}
      </div>

      <ol className="m-0 flex list-none gap-3 p-0 sm:gap-4">
        {sectionsDossier.map((s, k) => {
          const statuts = statutsDeSection(s);
          const fait = sectionTerminee(s, d.statut);
          const actuel = !fait && s === section;
          return (
            <Fragment key={s}>
              {k > 0 && <li aria-hidden="true" className="-my-1.5 w-0.5 shrink-0 self-stretch rounded-full bg-navy/30" />}
              <li
                style={{ flexGrow: statuts.length, flexBasis: 0 }}
                className="flex min-w-0 flex-col gap-1.5"
                aria-current={actuel ? "step" : undefined}
              >
                <div aria-hidden="true" className="flex gap-1">
                  {statuts.map((st) => {
                    const i = rangStatut(st);
                    return (
                      <span
                        key={st}
                        className={`ec-rond h-1.5 flex-1 rounded-full ${
                          i < n - 1 || d.statut === "livre" ? "bg-ok" : i === n - 1 ? (pret ? "bg-ok" : "bg-orange") : "bg-orange-pale/60"
                        }`}
                        style={delai(100 + i * 40)}
                      />
                    );
                  })}
                </div>
                <span
                  className={`truncate text-center text-[11px] font-semibold sm:text-xs ${
                    fait ? "text-ok-text" : actuel ? "text-orange-text" : "text-subtle"
                  }`}
                >
                  <span aria-hidden="true">{fait ? "✓ " : actuel ? "● " : ""}</span>
                  {libellesSection[s].client}
                  <span className="hidden font-normal opacity-75 sm:inline"> · {statuts.length} étapes</span>
                  <span className="sr-only"> : {fait ? "terminée" : actuel ? "en cours" : "à venir"}</span>
                </span>
              </li>
            </Fragment>
          );
        })}
      </ol>
    </div>
  );
}

/* ------------------------------------------------------------------ historique */

type Etat = "fait" | "actuel" | "avenir";
const texteEtat: Record<Etat, string> = { fait: "terminée", actuel: "en cours", avenir: "à venir" };

function etatSection(s: SectionDossier, statut: StatutDossier): Etat {
  if (sectionTerminee(s, statut)) return "fait";
  return sectionDuStatut[statut] === s ? "actuel" : "avenir";
}

/** Point de la ligne du temps. */
function Point({ etat, grand }: { etat: Etat; grand?: boolean }) {
  const taille = grand ? "h-5 w-5" : "h-3.5 w-3.5";
  return (
    <span
      aria-hidden="true"
      className={`relative z-[1] flex ${taille} shrink-0 items-center justify-center rounded-full ${
        etat === "fait" ? "bg-ok text-white" : etat === "actuel" ? "bg-orange ring-4 ring-orange/25" : "border-2 border-mist bg-white"
      }`}
    >
      {etat === "fait" && <Icon name="check" size={grand ? 12 : 9} strokeWidth={3.5} />}
    </span>
  );
}

/** Statuts d'une grande étape en ligne du temps (date sous chaque statut atteint, explication sous le statut en cours). */
function Statuts({ dossier: d, section, dates }: { dossier: Dossier; section: SectionDossier; dates: Map<StatutDossier, string> }) {
  const actuel = rangStatut(d.statut);
  const livre = d.statut === "livre";
  const liste = statutsDeSection(section);
  return (
    <ol className="m-0 flex list-none flex-col p-0">
      {liste.map((st, i) => {
        const r = rangStatut(st);
        const etat: Etat = r < actuel || livre ? "fait" : r === actuel ? "actuel" : "avenir";
        const date = etat !== "avenir" ? dates.get(st) : undefined;
        return (
          <li key={st} className="relative flex gap-3 pb-3 last:pb-0" aria-current={etat === "actuel" ? "step" : undefined}>
            {i < liste.length - 1 && (
              <span aria-hidden="true" className={`absolute left-[6px] top-4 bottom-0 w-0.5 ${etat === "fait" ? "bg-ok" : "bg-line"}`} />
            )}
            <span className="pt-0.5">
              <Point etat={etat} />
            </span>
            <span className="flex min-w-0 flex-col text-[13px]">
              <span className={etat === "avenir" ? "text-subtle" : "font-semibold text-navy"}>
                {libellesStatutDossier[st]}
                <span className="sr-only"> : {texteEtat[etat]}</span>
              </span>
              {etat === "actuel" && !livre && <span className="text-body">{explication(d)}</span>}
              {date && <span className="text-xs text-subtle">{formatDate(date)}</span>}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

/** Historique : une ligne dépliable par grande étape (« terminée le … », « en cours », « à venir ») ; l'étape en cours est ouverte. */
function Historique({ dossier: d }: { dossier: Dossier }) {
  const dates = new Map(d.etapes.map((e) => [e.statut, e.date]));
  const actuel = rangStatut(d.statut);
  const livre = d.statut === "livre";

  return (
    <div className="flex flex-col gap-2">
      <h4 className="m-0 text-[11px] font-bold uppercase tracking-wider text-subtle">Historique</h4>
      {sectionsDossier.map((s) => {
        const etat = etatSection(s, d.statut);
        const liste = statutsDeSection(s);
        const faits = liste.filter((st) => livre || rangStatut(st) < actuel).length;
        const fin = etat === "fait" ? dates.get(liste.at(-1) as StatutDossier) : undefined;
        return (
          <details
            key={s}
            open={etat === "actuel" || undefined}
            className={`group rounded-xl border bg-white ${etat === "actuel" ? "border-orange/40" : "border-line"}`}
          >
            <summary className="flex cursor-pointer list-none items-center gap-3 px-3.5 py-3 text-[13px] [&::-webkit-details-marker]:hidden">
              <Point etat={etat} grand />
              <span className="min-w-0 flex-1">
                <strong className={etat === "avenir" ? "text-subtle" : "text-navy"}>{libellesSection[s].client}</strong>
                <span className={`text-xs ${etat === "actuel" ? "text-orange-text" : "text-subtle"}`}>
                  {" · "}
                  {etat === "fait" ? `terminée${fin ? ` le ${formatDate(fin)}` : ""}` : texteEtat[etat]}
                </span>
              </span>
              <span className="text-xs text-subtle tabular-nums">
                {faits} / {liste.length}
              </span>
              <Icon name="fleche" size={13} className="rotate-90 text-subtle transition-transform group-open:-rotate-90" />
            </summary>
            <div className="px-4 pb-3.5 pt-0.5">
              <Statuts dossier={d} section={s} dates={dates} />
            </div>
          </details>
        );
      })}
    </div>
  );
}

/* ------------------------------------------------------------------ infos */

/** Colonne de droite : infos du dossier, photo, message de l'équipe et bouton WhatsApp. */
function Infos({ dossier: d }: { dossier: Dossier }) {
  const m = mesures(d);
  const infos: [string, string][] = [];
  if (d.contenu) infos.push(["Marchandise", majuscule(d.contenu)]);
  if (d.pays) infos.push(["Origine", d.pays.nom]);
  if (d.mode_expedition) infos.push(["Expédition", libellesModeExpedition[d.mode_expedition]]);
  // Volume annoncé dans la demande, remplacé par le volume mesuré à la réception
  if (d.cbm && !d.volume_m3) infos.push(["Volume annoncé", `${String(d.cbm).replace(".", ",")} m³`]);
  if (d.nombre_cartons) infos.push(["Cartons", String(d.nombre_cartons)]);
  if (m) infos.push(["Poids / volume", m]);
  if (d.numero_devis) infos.push(["Devis", d.numero_devis]);
  if (d.connaissement && d.connaissement !== "REPRISE") infos.push(["Connaissement", d.connaissement]);
  if (d.depart_estime && pasParti(d)) infos.push(["Départ estimé", formatDate(d.depart_estime)]);
  if (d.arrivee_estimee && enRoute(d)) infos.push(["Arrivée estimée", formatDate(d.arrivee_estimee)]);
  if (d.statut === "livre") {
    if (d.date_livraison) infos.push(["Livré le", formatDate(d.date_livraison)]);
    if (d.date_recuperation) infos.push(["Récupéré le", formatDate(d.date_recuperation)]);
  }
  const lienQuestion = `https://wa.me/${NUMERO_AGENCE.replace(/\D/g, "")}?text=${encodeURIComponent(messagesWhatsApp.questionDossier(d.numero))}`;

  return (
    <div className="flex flex-col gap-3 lg:pt-6">
      <div className="flex flex-col gap-3 rounded-xl border border-line bg-white px-4 py-3.5">
        <h4 className="m-0 text-[13px] text-navy">Infos du dossier</h4>
        {d.photo_url && (
          <a href={d.photo_url} target="_blank" rel="noopener noreferrer" title="Voir la photo à la réception">
            <Image
              src={d.photo_url}
              alt={`Photo de la marchandise du dossier ${d.numero} à la réception`}
              width={268}
              height={140}
              className="h-28 w-full rounded-lg object-cover"
            />
          </a>
        )}
        <dl className="m-0 flex flex-col gap-1.5 text-[13px]">
          {infos.map(([t, v]) => (
            <div key={t} className="flex justify-between gap-3">
              <dt className="text-subtle">{t}</dt>
              <dd className="m-0 text-right font-semibold text-navy">{v}</dd>
            </div>
          ))}
        </dl>
      </div>

      {d.information && (
        <p className="m-0 flex items-start gap-2 rounded-xl border border-orange/30 bg-orange-bg px-3.5 py-3 text-[13px] text-navy">
          <Icon name="horloge" size={16} className="mt-0.5 shrink-0" />
          <span>
            <strong>Message de l’équipe : </strong>
            {d.information}
          </span>
        </p>
      )}

      <a href={lienQuestion} target="_blank" rel="noopener noreferrer" className="btn btn-sm btn-n justify-center !min-h-10 !text-[13px]">
        <Icon name="whatsapp" size={16} />
        Une question sur ce dossier ?
      </a>
    </div>
  );
}
