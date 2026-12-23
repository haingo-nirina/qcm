"use client";

import Link from "next/link";
import { type ReactNode, useDeferredValue, useMemo, useState } from "react";
import { AdminPageHeader } from "@/components/admin/layout/AdminPageHeader";
import { useAdminSession } from "@/components/admin/layout/AdminSession";
import { ChargementListe, EtatErreur, EtatVide } from "@/components/admin/ui/etats";
import { Onglets } from "@/components/admin/ui/Onglets";
import { Pill } from "@/components/admin/ui/Pill";
import { peutAcceder, rubriqueDe } from "@/lib/admin-rubriques";
import { formatDateCourte } from "@/lib/dates";
import {
  auteurEtape,
  libellesSection,
  libellesStatutDossier,
  ordreStatutsDossier,
  rangStatut,
  sectionDuStatut,
  sectionOuverte,
  sectionsDossier,
  sectionTerminee,
  statutsDeSection,
} from "@/lib/libelles";
import { useDonnees } from "@/lib/useDonnees";
import { getDossiersAdmin } from "@/services/dossiers";
import type { DossierAdmin, ModeExpedition, SectionDossier, StatutDossier } from "@/types";
import { Avancement, etatSection, PastilleSection } from "./Avancement";

const PAGE_DOSSIERS = "/admin/dossiers";
const couleurSection: Record<SectionDossier, string> = { commercial: "#1E4FB8", partenaire: "#F58A07", importation: "#0E7C86" };
const COULEUR_LIVRAISON = "#16A34A";

/** Grande étape où se trouve le dossier (null quand il est livré). */
function sectionActive(statut: StatutDossier): SectionDossier | null {
  if (statut === "livre") return null;
  return sectionsDossier.find((s) => !sectionTerminee(s, statut)) ?? null;
}

type Filtre = "tous" | "en_cours" | "cloture" | SectionDossier | "livre";

/** Type d'envoi suivi : tout le tableau de bord (compteurs, camembert, clients, activité) s'y restreint. */
type FiltreMode = "tous" | ModeExpedition;
const ongletsMode: { valeur: FiltreMode; libelle: string }[] = [
  { valeur: "tous", libelle: "Tous" },
  { valeur: "groupage", libelle: "Groupage" },
  { valeur: "conteneur_plein", libelle: "Conteneur plein (FCL)" },
];

interface Client {
  mark: string;
  nom: string;
  dossiers: DossierAdmin[];
  derniereActivite: string;
}

/** Regroupe les dossiers par client (shipping mark), le plus récemment actif en premier. */
function regrouper(dossiers: DossierAdmin[]): Client[] {
  const parMark = new Map<string, Client>();
  for (const d of dossiers) {
    const mark = d.utilisateur.shipping_mark ?? `#${d.utilisateur.id}`;
    const c = parMark.get(mark) ?? {
      mark,
      nom: [d.utilisateur.prenom, d.utilisateur.nom].filter(Boolean).join(" ") + (d.utilisateur.societe ? ` · ${d.utilisateur.societe}` : ""),
      dossiers: [],
      derniereActivite: d.updated_at,
    };
    c.dossiers.push(d);
    if (d.updated_at > c.derniereActivite) c.derniereActivite = d.updated_at;
    parMark.set(mark, c);
  }
  return [...parMark.values()].sort((a, b) => b.derniereActivite.localeCompare(a.derniereActivite));
}

/**
 * Tableau de bord des dossiers (lecture seule, tous les rôles) : où en sont les dossiers,
 * et la traçabilité complète de chaque client, statut par statut, avec les dates.
 */
export function SuiviDossiers() {
  const { admin } = useAdminSession();
  const { donnees: dossiers, chargement, erreur } = useDonnees("dossiers-admin:::", () => getDossiersAdmin({}));
  const [filtre, setFiltre] = useState<Filtre>("en_cours");
  const [mode, setMode] = useState<FiltreMode>("tous");
  const [recherche, setRecherche] = useState("");
  const [choisi, setChoisi] = useState<string | null>(null);
  const q = useDeferredValue(recherche.trim().toLowerCase());
  const lienFiche = peutAcceder(admin.role, PAGE_DOSSIERS);
  const maSection = sectionsDossier.find((s) => s === admin.role) ?? null;

  // Dossiers du type d'envoi choisi : base de tous les calculs de la page
  const liste = useMemo(() => (dossiers ?? []).filter((d) => mode === "tous" || d.mode_expedition === mode), [dossiers, mode]);
  const parMode = useMemo(() => {
    const n: Record<FiltreMode, number> = { tous: 0, groupage: 0, conteneur_plein: 0 };
    for (const d of dossiers ?? []) {
      n.tous++;
      if (d.mode_expedition) n[d.mode_expedition]++;
    }
    return n;
  }, [dossiers]);

  const stats = useMemo(() => {
    const parStatut = Object.fromEntries(ordreStatutsDossier.map((s) => [s, 0])) as Record<StatutDossier, number>;
    const parSection: Record<SectionDossier, number> = { commercial: 0, partenaire: 0, importation: 0 };
    for (const d of liste) {
      parStatut[d.statut]++;
      const s = sectionActive(d.statut);
      if (s) parSection[s]++;
    }
    const pourMoi = maSection ? liste.filter((d) => sectionOuverte(maSection, d.statut) && !sectionTerminee(maSection, d.statut)).length : null;
    return { total: liste.length, livres: parStatut.livre, enCours: liste.length - parStatut.livre, parStatut, parSection, pourMoi };
  }, [liste, maSection]);

  const clients = useMemo(() => {
    const garde = (d: DossierAdmin) =>
      filtre === "tous" ||
      (filtre === "en_cours" && d.statut !== "livre") ||
      ((filtre === "livre" || filtre === "cloture") && d.statut === "livre") ||
      sectionActive(d.statut) === filtre;
    const cherche = (d: DossierAdmin) =>
      !q ||
      [d.numero, d.contenu, d.pays?.nom, d.utilisateur.shipping_mark, d.utilisateur.nom, d.utilisateur.prenom, d.utilisateur.societe].some((v) =>
        v?.toLowerCase().includes(q),
      );
    return regrouper(liste.filter((d) => garde(d) && cherche(d)));
  }, [liste, filtre, q]);

  const client = clients.find((c) => c.mark === choisi) ?? clients[0];

  const activite = useMemo(
    () =>
      liste
        .flatMap((d) => d.etapes.map((e) => ({ ...e, dossier: d })))
        .sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id)
        .slice(0, 10),
    [liste],
  );

  const kpis: { cle: Filtre; libelle: string; valeur: number; couleur?: string; detail?: ReactNode; classe?: string }[] = [
    { cle: "tous", libelle: "Total des dossiers", valeur: stats.total, detail: `${stats.enCours} en cours · ${stats.livres} clôturé${stats.livres > 1 ? "s" : ""}` },
    {
      cle: "en_cours",
      libelle: "Dossiers en cours",
      valeur: stats.enCours,
      detail: (
        <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
          {sectionsDossier.map((s) => (
            <span key={s} className="inline-flex items-center gap-1" title={libellesSection[s].equipe}>
              <span aria-hidden="true" className="h-2 w-2 rounded-full" style={{ background: couleurSection[s] }} />
              <span className="sr-only">{libellesSection[s].equipe} :</span>
              <strong className="font-semibold text-[#0A2463]">{stats.parSection[s]}</strong>
            </span>
          ))}
        </span>
      ),
    },
    ...sectionsDossier.map((s) => ({ cle: s as Filtre, libelle: libellesSection[s].equipe, valeur: stats.parSection[s], couleur: couleurSection[s] })),
    { cle: "livre", libelle: "Livraison", valeur: stats.livres, couleur: COULEUR_LIVRAISON },
    // Affichée après le bloc « Répartition par statut »
    {
      cle: "cloture",
      libelle: "Dossiers clôturés",
      valeur: stats.livres,
      detail: (
        <span className="inline-flex items-center gap-1" title="Livraison">
          <span aria-hidden="true" className="h-2 w-2 rounded-full" style={{ background: COULEUR_LIVRAISON }} />
          <span className="sr-only">Livraison :</span>
          <strong className="font-semibold text-[#0A2463]">{stats.livres}</strong>
        </span>
      ),
    },
  ];
  // Parts du camembert : chaque dossier compte une seule fois (sa grande étape actuelle, ou livré)
  const parts = kpis.filter((k) => k.couleur) as Part[];
  const cloture = kpis.find((k) => k.cle === "cloture")!;
  const carteKpi = (k: (typeof kpis)[number]) => (
    <button
      key={k.cle}
      type="button"
      aria-pressed={filtre === k.cle}
      onClick={() => setFiltre(filtre === k.cle ? "tous" : k.cle)}
      className={`bo-card bo-kpi flex cursor-pointer flex-col gap-2 p-4 text-left sm:p-5 ${k.classe ?? ""} ${filtre === k.cle ? "ring-2 ring-[#0A2463]" : ""}`}
    >
      <span className="flex items-center gap-2 text-sm text-[#5A6987]">
        {k.couleur && <span aria-hidden="true" className="h-2.5 w-2.5 rounded-full" style={{ background: k.couleur }} />}
        {k.libelle}
      </span>
      <strong className="font-display text-[32px] leading-none text-[#0A2463]">{k.valeur}</strong>
      {k.detail && <span className="text-xs text-[#5A6987]">{k.detail}</span>}
    </button>
  );

  return (
    <>
      <AdminPageHeader titre="Suivi des dossiers" description={rubriqueDe("/admin/suivi-dossiers")?.description} />
      {erreur ? (
        <EtatErreur erreur={erreur} />
      ) : chargement || !dossiers ? (
        <ChargementListe lignes={4} hauteur="h-24" libelle="Chargement du tableau de bord…" />
      ) : (
        <div className="bo-fade flex flex-col gap-[22px]">
          <Onglets
            libelle="Filtrer par type d’envoi"
            onglets={ongletsMode.map((o) => ({ ...o, compteur: parMode[o.valeur] }))}
            actif={mode}
            onChange={(m) => {
              setMode(m);
              setChoisi(null);
            }}
          />
          {stats.pourMoi !== null && (
            <div className="bo-card flex flex-wrap items-center justify-between gap-3 border-l-4 !border-l-[#F58A07] p-4">
              <span className="text-[15px] text-[#0A2463]">
                <strong className="text-xl">{stats.pourMoi}</strong> dossier{stats.pourMoi > 1 ? "s" : ""} attend{stats.pourMoi > 1 ? "ent" : ""} votre saisie (
                {libellesSection[maSection!].equipe}).
              </span>
              {lienFiche && stats.pourMoi > 0 && (
                <Link href={PAGE_DOSSIERS} className="bo-b bo-b-n no-underline">
                  Compléter <span aria-hidden="true">→</span>
                </Link>
              )}
            </div>
          )}

          {/* Compteurs : un clic filtre la liste des clients */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6" role="group" aria-label="Filtrer par avancement">
            {kpis.filter((k) => k.cle !== "cloture").map(carteKpi)}
          </div>

          <div className="grid items-stretch gap-4 lg:grid-cols-[minmax(300px,380px)_1fr] xl:grid-cols-[minmax(300px,380px)_1fr_minmax(200px,230px)]">
            <Camembert parts={parts} total={stats.total} filtre={filtre} onFiltre={(c) => setFiltre(filtre === c ? "tous" : c)} />
            <RepartitionStatuts parStatut={stats.parStatut} total={stats.total} />
            {carteKpi(cloture)}
          </div>

          <div className="grid items-start gap-4 lg:grid-cols-[minmax(260px,340px)_1fr]">
            {/* Liste des clients */}
            <section className="bo-card flex flex-col gap-3 p-4" aria-labelledby="titre-clients">
              <h2 id="titre-clients" className="m-0 text-base text-[#0A2463]">
                Clients <span className="font-normal text-[#5A6987]">({clients.length})</span>
              </h2>
              <label className="bo-label">
                <span className="sr-only">Rechercher un client</span>
                <input
                  className="bo-field"
                  type="search"
                  placeholder="Shipping mark, nom, n° dossier…"
                  value={recherche}
                  onChange={(e) => setRecherche(e.target.value)}
                />
              </label>
              {clients.length === 0 ? (
                <EtatVide icone="▣">Aucun dossier ne correspond.</EtatVide>
              ) : (
                <ul className="m-0 flex max-h-[560px] list-none flex-col gap-1 overflow-y-auto p-0">
                  {clients.map((c) => {
                    const actif = c.mark === client?.mark;
                    return (
                      <li key={c.mark}>
                        <button
                          type="button"
                          aria-current={actif ? "true" : undefined}
                          onClick={() => setChoisi(c.mark)}
                          className={`flex w-full cursor-pointer items-center gap-3 rounded-lg border-0 px-3 py-2.5 text-left ${actif ? "bg-[#EEF3FF]" : "bg-transparent hover:bg-[#F5F7FB]"}`}
                        >
                          <span className="min-w-0 flex-1">
                            <strong className="block truncate text-[#0A2463]">{c.mark}</strong>
                            <span className="block truncate text-xs text-[#5A6987]">{c.nom || "—"}</span>
                          </span>
                          <span className="shrink-0 text-xs text-[#5A6987]">
                            {c.dossiers.length} dossier{c.dossiers.length > 1 ? "s" : ""}
                          </span>
                          <Chevron />
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>

            {/* Traçabilité du client choisi */}
            {client ? (
              <section className="flex flex-col gap-4" aria-labelledby="titre-tracabilite">
                <h2 id="titre-tracabilite" className="m-0 text-lg text-[#0A2463]">
                  Traçabilité de {client.mark}
                  {client.nom && <span className="ml-2 text-sm font-normal text-[#5A6987]">{client.nom}</span>}
                </h2>
                {client.dossiers.map((d) => (
                  <Tracabilite key={d.id} dossier={d} lienFiche={lienFiche} />
                ))}
              </section>
            ) : (
              <span />
            )}
          </div>

          <ActiviteRecente
            activite={activite}
            onClient={(mark) => {
              setFiltre("tous");
              setRecherche("");
              setChoisi(mark);
              document.getElementById("titre-tracabilite")?.scrollIntoView({ behavior: "smooth", block: "start" });
            }}
          />
        </div>
      )}
    </>
  );
}

/* ------------------------------------------------------------------ camembert */

interface Part {
  cle: Filtre;
  libelle: string;
  valeur: number;
  couleur: string;
}

/** Anneau (camembert) : part de chaque grande étape et des livraisons dans le total des dossiers. Un clic filtre la liste. */
function Camembert({ parts, total, filtre, onFiltre }: { parts: Part[]; total: number; filtre: Filtre; onFiltre: (cle: Filtre) => void }) {
  const [survol, setSurvol] = useState<Filtre | null>(null);
  const r = 60;
  const circ = 2 * Math.PI * r;
  const visibles = parts.filter((p) => p.valeur > 0);
  const ecart = visibles.length > 1 ? 2 : 0; // 2px d'espace entre les parts
  // Début et longueur de chaque part sur le cercle (calculés avant le rendu)
  const segments = visibles.map((p, i) => {
    const avant = visibles.slice(0, i).reduce((t, q) => t + q.valeur, 0);
    return { ...p, debut: (avant / total) * circ, longueur: (p.valeur / total) * circ };
  });
  const actif = parts.find((p) => p.cle === survol);

  return (
    <section className="bo-card flex flex-col justify-center p-4 sm:p-5" aria-label="Répartition des dossiers par étape">
      <div className="flex flex-wrap items-center justify-center gap-5">
        <div className="relative h-[160px] w-[160px] shrink-0">
          <svg viewBox="0 0 160 160" width="160" height="160" role="img" aria-label={parts.map((p) => `${p.libelle} : ${p.valeur}`).join(", ")}>
            <circle cx="80" cy="80" r={r} fill="none" stroke="#EEF1F6" strokeWidth="22" />
            {segments.map(({ debut, longueur, ...p }) => {
              const estompe = (survol && survol !== p.cle) || (filtre !== "tous" && filtre !== "en_cours" && filtre !== p.cle && !(filtre === "cloture" && p.cle === "livre") && !survol);
              return (
                <circle
                  key={p.cle}
                  cx="80"
                  cy="80"
                  r={r}
                  fill="none"
                  stroke={p.couleur}
                  strokeWidth={survol === p.cle ? 26 : 22}
                  strokeDasharray={`${Math.max(0, longueur - ecart)} ${circ}`}
                  strokeDashoffset={-debut}
                  transform="rotate(-90 80 80)"
                  opacity={estompe ? 0.35 : 1}
                  className="cursor-pointer transition-all"
                  onMouseEnter={() => setSurvol(p.cle)}
                  onMouseLeave={() => setSurvol(null)}
                  onClick={() => onFiltre(p.cle)}
                />
              );
            })}
          </svg>
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center" aria-hidden="true">
            <strong className="font-display text-[28px] leading-none text-[#0A2463]">{actif ? actif.valeur : total}</strong>
            <span className="mt-1 max-w-[90px] text-[11px] leading-tight text-[#5A6987]">{actif ? actif.libelle : "dossiers"}</span>
          </div>
        </div>
        <ul className="m-0 flex min-w-[150px] flex-1 list-none flex-col gap-1 p-0">
          {parts.map((p) => (
            <li key={p.cle}>
              <button
                type="button"
                aria-pressed={filtre === p.cle}
                onClick={() => onFiltre(p.cle)}
                onMouseEnter={() => setSurvol(p.cle)}
                onMouseLeave={() => setSurvol(null)}
                onFocus={() => setSurvol(p.cle)}
                onBlur={() => setSurvol(null)}
                className={`flex w-full cursor-pointer items-center gap-2 rounded-md border-0 px-2 py-1.5 text-left text-sm ${filtre === p.cle || survol === p.cle ? "bg-[#F5F7FB]" : "bg-transparent"}`}
              >
                <span aria-hidden="true" className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: p.couleur }} />
                <span className="flex-1 text-[#0A2463]">{p.libelle}</span>
                <strong className="text-[#0A2463]">{p.valeur}</strong>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ répartition */

function RepartitionStatuts({ parStatut, total }: { parStatut: Record<StatutDossier, number>; total: number }) {
  const max = Math.max(1, ...Object.values(parStatut));
  return (
    <section className="bo-card p-4 sm:p-5" aria-labelledby="titre-repartition">
      <h2 id="titre-repartition" className="m-0 mb-3 text-base text-[#0A2463]">
        Répartition par statut <span className="font-normal text-[#5A6987]">({total} dossiers)</span>
      </h2>
      <div className="grid gap-x-8 gap-y-1 md:grid-cols-3">
        {sectionsDossier.map((s) => (
          <div key={s} className="flex flex-col gap-1.5">
            <span className="text-xs font-bold tracking-wide text-[#5A6987] uppercase">{libellesSection[s].equipe}</span>
            {statutsDeSection(s).map((st) => (
              <div key={st} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 text-[13px]">
                <span className="truncate text-[#0A2463]">{libellesStatutDossier[st]}</span>
                <strong className="text-[#0A2463]">{parStatut[st]}</strong>
                <span className="col-span-2 h-1.5 overflow-hidden rounded-full bg-[#EEF1F6]" aria-hidden="true">
                  <span className="block h-full rounded-full" style={{ width: `${(parStatut[st] / max) * 100}%`, background: couleurSection[s] }} />
                </span>
              </div>
            ))}
          </div>
        ))}
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ traçabilité d'un dossier */

/** Coche façon « liste de contrôle » : pleine et verte quand c'est fait, cerclée et grise sinon. */
function Coche({ fait, actuel }: { fait: boolean; actuel: boolean }) {
  if (fait) {
    return (
      <span aria-hidden="true" className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#2E6B4F] text-white">
        <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" strokeWidth={3.4} strokeLinecap="round" strokeLinejoin="round">
          <path d="M5 12.5l4.5 4.5L19 7.5" />
        </svg>
      </span>
    );
  }
  return (
    <span
      aria-hidden="true"
      className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-[1.5px] ${actuel ? "border-[#F58A07] text-[#F58A07]" : "border-[#8A94A8] text-[#8A94A8]"}`}
    >
      <svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round">
        <path d="M5 12.5l4.5 4.5L19 7.5" />
      </svg>
    </span>
  );
}

function Chevron() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="#5A6987" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="shrink-0">
      <path d="M9 6l6 6-6 6" />
    </svg>
  );
}

function Tracabilite({ dossier: d, lienFiche }: { dossier: DossierAdmin; lienFiche: boolean }) {
  const [deplie, setDeplie] = useState(d.statut !== "livre");
  const rangActuel = rangStatut(d.statut);
  // Date de chaque statut atteint (la plus récente si un statut a été repris)
  const dates = new Map<StatutDossier, { date: string; mail: boolean; par: string | null }>();
  for (const e of d.etapes) dates.set(e.statut, { date: e.date, mail: !!e.notifie_le, par: auteurEtape(e) });
  const idListe = `trace-${d.id}`;

  return (
    <article className="bo-card overflow-hidden">
      <header className="flex flex-wrap items-center gap-x-4 gap-y-2 p-4">
        <div className="min-w-0 flex-1">
          <strong className="text-[#0A2463]">{d.numero}</strong>
          <span className="ml-2 text-sm text-[#5A6987]">
            {[d.pays?.nom, d.contenu].filter(Boolean).join(" · ") || "Demande client à saisir"}
          </span>
          <span className="mt-1 block text-xs text-[#5A6987]">
            Départ estimé : {d.depart_estime ? formatDateCourte(d.depart_estime) : "—"} · Arrivée estimée : {d.arrivee_estimee ? formatDateCourte(d.arrivee_estimee) : "—"}
          </span>
        </div>
        <Avancement statut={d.statut} />
        <Pill ton={d.statut === "livre" ? "gris" : d.statut === "en_entrepot" ? "vert" : "orange"}>{libellesStatutDossier[d.statut]}</Pill>
        <button type="button" className="bo-b bo-b-l" aria-expanded={deplie} aria-controls={idListe} onClick={() => setDeplie(!deplie)}>
          {deplie ? "Masquer" : "Historique"}
        </button>
      </header>

      {d.information && (
        <p className="m-0 border-t border-[#EEF1F6] bg-[#FFF8EE] px-4 py-2 text-sm text-[#7A4A00]">
          <strong>Information client :</strong> {d.information}
        </p>
      )}

      {deplie && (
        <div id={idListe} className="border-t border-[#EEF1F6]">
          {sectionsDossier.map((s) => {
            const etat = etatSection(s, d.statut);
            return (
              <div key={s}>
                <h3 className="m-0 flex items-center gap-2 bg-[#F7F9FC] px-4 py-2 text-[13px] text-[#0A2463]">
                  <PastilleSection etat={etat} taille={18} />
                  {libellesSection[s].equipe}
                  <span className="font-normal text-[#5A6987]">
                    {etat === "terminee" ? "· terminée" : etat === "en_cours" ? "· en cours" : "· pas encore commencée"}
                  </span>
                </h3>
                <ol className="m-0 list-none p-0">
                  {statutsDeSection(s).map((st) => {
                    const fait = rangStatut(st) <= rangActuel;
                    const actuel = rangStatut(st) === rangActuel + 1;
                    const info = dates.get(st);
                    return (
                      <li key={st} className="mx-4 flex items-center gap-3 border-b border-[#EEF1F6] py-3 last:border-b-0">
                        <Coche fait={fait} actuel={actuel} />
                        <span className={`flex-1 text-sm ${fait ? "text-[#1C2333]" : "text-[#5A6987]"}`}>
                          {libellesStatutDossier[st]}
                          {actuel && <span className="ml-2 text-xs font-semibold text-[#B45F00]">prochaine étape</span>}
                          <span className="sr-only">{fait ? " : fait" : " : à venir"}</span>
                        </span>
                        <span className="text-right text-xs text-[#5A6987]">
                          {fait && info ? (
                            <>
                              {formatDateCourte(info.date)}
                              {info.par && <span className="block font-semibold text-[#1C2333]">par {info.par}</span>}
                              <span className="block">{info.mail ? "e-mail envoyé" : "pas d’e-mail"}</span>
                            </>
                          ) : fait ? (
                            "—"
                          ) : null}
                        </span>
                      </li>
                    );
                  })}
                </ol>
              </div>
            );
          })}
          {lienFiche && (
            <Link
              href={`${PAGE_DOSSIERS}?dossier=${d.id}`}
              className="flex items-center justify-between border-t border-[#EEF1F6] px-4 py-3 text-sm font-semibold text-[var(--bo-orange-texte)] no-underline hover:bg-[#F5F7FB]"
            >
              Ouvrir la fiche du dossier
              <Chevron />
            </Link>
          )}
        </div>
      )}
    </article>
  );
}

/* ------------------------------------------------------------------ activité récente */

function ActiviteRecente({
  activite,
  onClient,
}: {
  activite: (DossierAdmin["etapes"][number] & { dossier: DossierAdmin })[];
  onClient: (mark: string) => void;
}) {
  return (
    <section className="bo-card p-4 sm:p-5" aria-labelledby="titre-activite">
      <h2 id="titre-activite" className="m-0 mb-2 text-base text-[#0A2463]">
        Activité récente
      </h2>
      {activite.length === 0 ? (
        <EtatVide>Aucun changement de statut pour l’instant.</EtatVide>
      ) : (
        <ol className="m-0 list-none p-0">
          {activite.map((e) => {
            const s = sectionDuStatut[e.statut];
            return (
              <li key={e.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-[#EEF1F6] py-2.5 text-sm last:border-b-0">
                <span aria-hidden="true" className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: couleurSection[s] }} />
                <span className="w-24 shrink-0 text-xs text-[#5A6987]">{formatDateCourte(e.date)}</span>
                <span className="min-w-0 flex-1">
                  <strong className="text-[#0A2463]">{e.dossier.numero}</strong> → {libellesStatutDossier[e.statut]}
                  {e.dossier.pays && <span className="text-[#5A6987]"> · {e.dossier.pays.nom}</span>}
                  {auteurEtape(e) && <span className="block text-xs text-[#5A6987]">par {auteurEtape(e)}</span>}
                </span>
                {e.dossier.utilisateur.shipping_mark && (
                  <button type="button" className="bo-b bo-b-l" onClick={() => onClient(e.dossier.utilisateur.shipping_mark!)}>
                    {e.dossier.utilisateur.shipping_mark}
                  </button>
                )}
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
