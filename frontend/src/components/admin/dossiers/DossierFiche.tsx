"use client";

import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { useAdminSession } from "@/components/admin/layout/AdminSession";
import { useToast } from "@/components/admin/ui/Toaster";
import { formatDateCourte } from "@/lib/dates";
import { validerImage } from "@/lib/image";
import { libellesSection, libellesStatutDossier, rangStatut, rolesSection, sectionsDossier } from "@/lib/libelles";
import { enregistrerSection, enregistrerSuivi } from "@/services/dossiers";
import { televerserImage } from "@/services/publications";
import type { DossierAdmin, Pays, SaisieCommercial, SaisieImportation, SaisiePartenaire, SectionDossier } from "@/types";
import { etatSection, PastilleSection } from "./Avancement";
import { erreurMesures, GROUPES, groupeRempli, saisieDe, valeursDe, type Champ, type Valeurs } from "./champs";

const QUI: Record<SectionDossier, string> = {
  commercial: "Rempli par le commercial",
  partenaire: "Rempli par le partenaire dans le pays d’origine",
  importation: "Rempli par l’équipe importation",
};

/** Fiche d'un dossier : les 3 grandes étapes (chacune modifiable par son rôle), le suivi client et l'historique. */
export function DossierFiche({ dossier: d, pays, onFermer }: { dossier: DossierAdmin; pays: Pays[]; onFermer: () => void }) {
  const titreRef = useRef<HTMLHeadingElement>(null);
  const client = [d.utilisateur.prenom, d.utilisateur.nom].filter(Boolean).join(" ");

  useEffect(() => {
    titreRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
    titreRef.current?.focus({ preventScroll: true });
  }, [d.id]);

  return (
    <section className="bo-card bo-fade flex flex-col gap-5 p-5 sm:p-6" aria-labelledby="titre-fiche-dossier">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 id="titre-fiche-dossier" ref={titreRef} tabIndex={-1} className="m-0 text-lg text-[#0A2463] outline-none">
            Dossier {d.numero}
          </h2>
          <p className="m-0 mt-1 text-sm text-[#5A6987]">
            <strong className="text-[#0A2463]">{d.utilisateur.shipping_mark ?? "Shipping mark à attribuer"}</strong> · {client}
            {d.utilisateur.societe && <> · {d.utilisateur.societe}</>} · {d.pays.nom} · {d.contenu}
          </p>
          <p className="m-0 mt-1 text-sm text-[#5A6987]">
            Statut : <strong className="text-[#0A2463]">{libellesStatutDossier[d.statut]}</strong>
          </p>
        </div>
        <button type="button" className="bo-b bo-b-l" onClick={onFermer}>
          Fermer
        </button>
      </div>

      <ol className="m-0 grid list-none gap-2 p-0 sm:grid-cols-3" aria-label="Grandes étapes">
        {sectionsDossier.map((s, i) => {
          const etat = etatSection(s, d.statut);
          return (
            <li
              key={s}
              className={`flex items-center gap-3 rounded-xl border px-3 py-2.5 ${
                etat === "terminee" ? "border-[#16A34A]/30 bg-[#E6F7EC]" : etat === "en_cours" ? "border-[#F58A07]/40 bg-[#FFF8EE]" : "border-[#E3E8F2] bg-[#F7F9FC]"
              }`}
            >
              <PastilleSection etat={etat} taille={28} />
              <span className="flex flex-col">
                <strong className="text-sm text-[#0A2463]">
                  {i + 1}. {libellesSection[s].equipe}
                </strong>
                <span className={`text-xs ${etat === "terminee" ? "text-[#157F3B]" : "text-[#5A6987]"}`}>
                  {etat === "terminee" ? "Terminée" : etat === "en_cours" ? "En cours" : "En attente"}
                </span>
              </span>
            </li>
          );
        })}
      </ol>

      {sectionsDossier.map((s) => (
        <SectionCarte key={`${s}-${d.updated_at}`} section={s} dossier={d} pays={pays} />
      ))}
      <SuiviCarte key={`suivi-${d.updated_at}`} dossier={d} />
      <Historique dossier={d} />
    </section>
  );
}

/* ------------------------------------------------------------------ grande étape */

function SectionCarte({ section, dossier: d, pays }: { section: SectionDossier; dossier: DossierAdmin; pays: Pays[] }) {
  const { admin } = useAdminSession();
  const toast = useToast();
  const etat = etatSection(section, d.statut);
  const editable = rolesSection[section].includes(admin.role) && etat !== "verrouillee";
  const [valeurs, setValeurs] = useState<Valeurs>(() => valeursDe(d, section));
  const [paysId, setPaysId] = useState(d.pays.id);
  const [contenu, setContenu] = useState(d.contenu);
  const [photoUrl, setPhotoUrl] = useState<string | null>(d.photo_url);
  const [photo, setPhoto] = useState<{ fichier: File; apercu: string } | null>(null);
  const [notifier, setNotifier] = useState(true);
  const [erreur, setErreur] = useState<string | null>(null);
  const [envoi, setEnvoi] = useState(false);
  const idTitre = `section-${section}`;

  useEffect(() => () => {
    if (photo) URL.revokeObjectURL(photo.apercu);
  }, [photo]);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const err = section === "commercial" && contenu.trim().length < 2 ? "Indiquez le contenu / la marchandise." : erreurMesures(valeurs, section);
    setErreur(err);
    if (err) return;
    setEnvoi(true);
    try {
      const saisie = saisieDe(valeurs, section);
      let r: DossierAdmin;
      if (section === "commercial") {
        r = await enregistrerSection(d.id, "commercial", { ...(saisie as unknown as SaisieCommercial), pays_id: paysId, contenu: contenu.trim() }, notifier);
      } else if (section === "partenaire") {
        const photo_url = photo ? await televerserImage(photo.fichier, "colis") : photoUrl;
        r = await enregistrerSection(d.id, "partenaire", { ...(saisie as unknown as SaisiePartenaire), photo_url }, notifier);
      } else {
        r = await enregistrerSection(d.id, "importation", saisie as unknown as SaisieImportation, notifier);
      }
      const avance = rangStatut(r.statut) > rangStatut(d.statut);
      const envoye = avance && notifier && r.etapes.at(-1)?.notifie_le;
      toast.succes(
        avance
          ? `Dossier ${r.numero} : « ${libellesStatutDossier[r.statut]} »${envoye ? ", client prévenu par e-mail" : ""}.`
          : `${libellesSection[section].equipe} enregistré.`,
      );
    } catch (err2) {
      toast.erreur(err2);
      setEnvoi(false);
    }
  }

  const apercu = photo?.apercu ?? photoUrl;
  const champ = (c: Champ) => (
    <label key={c.cle} className="bo-label">
      <span>
        {c.libelle}
        {c.requis && (
          <span aria-hidden="true" className="text-[#B42318]">
            {" "}
            *
          </span>
        )}
        {c.client && <span className="ml-1 text-[11px] font-normal text-[#5A6987]">(vu par le client)</span>}
      </span>
      <input
        className="bo-field"
        type={c.type === "date" ? "date" : "text"}
        inputMode={c.type === "nombre" ? "decimal" : c.type === "entier" ? "numeric" : undefined}
        maxLength={120}
        placeholder={c.placeholder}
        disabled={!editable}
        required={false}
        value={valeurs[c.cle] ?? ""}
        onChange={(e) => setValeurs((v) => ({ ...v, [c.cle]: e.target.value }))}
      />
    </label>
  );

  return (
    <form
      onSubmit={onSubmit}
      noValidate
      aria-labelledby={idTitre}
      className={`flex flex-col gap-4 rounded-2xl border p-4 sm:p-5 ${etat === "terminee" ? "border-[#16A34A]/35" : "border-[#E3E8F2]"} ${etat === "verrouillee" ? "opacity-70" : ""}`}
    >
      <div className="flex flex-wrap items-center gap-3">
        <PastilleSection etat={etat} taille={30} />
        <div className="min-w-0 flex-1">
          <h3 id={idTitre} className="m-0 text-base text-[#0A2463]">
            {sectionsDossier.indexOf(section) + 1}. {libellesSection[section].equipe}
            {etat === "terminee" && <span className="ml-2 text-sm font-semibold text-[#157F3B]">Terminée</span>}
          </h3>
          <p className="m-0 text-xs text-[#5A6987]">
            {etat === "verrouillee"
              ? `S’ouvre quand l’étape « ${libellesSection[section === "partenaire" ? "commercial" : "partenaire"].equipe} » est terminée.`
              : QUI[section]}
            {!rolesSection[section].includes(admin.role) && etat !== "verrouillee" && " · lecture seule pour votre rôle"}
          </p>
        </div>
      </div>

      {section === "commercial" && (
        <Bloc titre={libellesStatutDossier.creation_dossier} fait>
          <label className="bo-label">
            Destination
            <select className="bo-field" value={paysId} disabled={!editable} onChange={(e) => setPaysId(Number(e.target.value))}>
              {pays.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nom}
                </option>
              ))}
            </select>
          </label>
          <label className="bo-label sm:col-span-2">
            Contenu / marchandise <span className="text-[11px] font-normal text-[#5A6987]">(vu par le client)</span>
            <input className="bo-field" maxLength={300} disabled={!editable} value={contenu} onChange={(e) => setContenu(e.target.value)} />
          </label>
        </Bloc>
      )}

      {GROUPES[section].map((g) => (
        <Bloc key={g.statut} titre={libellesStatutDossier[g.statut]} fait={groupeRempli(g, valeurs)} atteint={rangStatut(d.statut) >= rangStatut(g.statut)}>
          {g.champs.map(champ)}
          {g.statut === "reception_marchandise" && (
            <div className="flex flex-wrap items-end gap-3 sm:col-span-full">
              {apercu && (
                // eslint-disable-next-line @next/next/no-img-element -- aperçu local (blob:) avant l'envoi
                <img src={apercu} alt="Photo de la marchandise à la réception" className="h-20 w-20 rounded-xl object-cover" />
              )}
              {editable && (
                <label className="bo-label">
                  Photo à la réception <span className="text-[11px] font-normal text-[#5A6987]">(vue par le client)</span>
                  <input
                    className="text-sm"
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      const err = validerImage(f);
                      setErreur(err);
                      if (!err) setPhoto({ fichier: f, apercu: URL.createObjectURL(f) });
                    }}
                  />
                </label>
              )}
              {editable && apercu && (
                <button
                  type="button"
                  className="bo-b bo-b-l"
                  onClick={() => {
                    setPhoto(null);
                    setPhotoUrl(null);
                  }}
                >
                  Retirer la photo
                </button>
              )}
            </div>
          )}
        </Bloc>
      ))}

      {erreur && (
        <p role="alert" className="bo-erreur m-0">
          {erreur}
        </p>
      )}
      {editable && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <label className="bo-check">
            <input type="checkbox" checked={notifier} onChange={(e) => setNotifier(e.target.checked)} /> Prévenir le client par e-mail si le statut avance
          </label>
          <button type="submit" className="bo-b bo-b-n" disabled={envoi}>
            {envoi ? "Enregistrement…" : `Enregistrer « ${libellesSection[section].equipe} »`}
          </button>
        </div>
      )}
    </form>
  );
}

/** Groupe de champs d'un statut. Coche verte : informations requises remplies (dans le formulaire). */
function Bloc({ titre, fait, atteint, children }: { titre: string; fait: boolean; atteint?: boolean; children: ReactNode }) {
  return (
    <fieldset className="m-0 flex flex-col gap-2.5 border-0 p-0">
      <legend className="mb-2 flex items-center gap-2 p-0 text-[13px] font-bold text-[#0A2463]">
        <span
          aria-hidden="true"
          className={`inline-flex h-[18px] w-[18px] items-center justify-center rounded-full text-[11px] ${fait ? "bg-[#16A34A] text-white" : "border-2 border-[#D5DCEA]"}`}
        >
          {fait && "✓"}
        </span>
        {titre}
        <span className="sr-only">{fait ? " : informations complètes" : " : informations à compléter"}</span>
        {fait && atteint === false && <span className="text-xs font-normal text-[#8A4200]">· sera validé à l’enregistrement</span>}
      </legend>
      <div className="grid grid-cols-[repeat(auto-fit,minmax(190px,1fr))] items-start gap-3">{children}</div>
    </fieldset>
  );
}

/* ------------------------------------------------------------------ suivi client */

/** Arrivée estimée et message au client : toute l'équipe, à tout moment, sans changer le statut. */
function SuiviCarte({ dossier: d }: { dossier: DossierAdmin }) {
  const toast = useToast();
  const [arrivee, setArrivee] = useState(d.arrivee_estimee?.slice(0, 10) ?? "");
  const [information, setInformation] = useState(d.information ?? "");
  const [envoi, setEnvoi] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setEnvoi(true);
    try {
      await enregistrerSuivi(d.id, { arrivee_estimee: arrivee || null, information: information.trim() || null });
      toast.succes("Suivi client enregistré.");
    } catch (err) {
      toast.erreur(err);
      setEnvoi(false);
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate aria-labelledby="titre-suivi" className="flex flex-col gap-3 rounded-2xl border border-dashed border-[#C7D3EE] bg-[#F7F9FC] p-4 sm:p-5">
      <div>
        <h3 id="titre-suivi" className="m-0 text-base text-[#0A2463]">
          Suivi client
        </h3>
        <p className="m-0 text-xs text-[#5A6987]">Affiché dans l’espace client. Modifiable à tout moment, sans changer le statut.</p>
      </div>
      <div className="grid grid-cols-[repeat(auto-fit,minmax(190px,1fr))] items-start gap-3">
        <label className="bo-label">
          Date d’arrivée estimée
          <input className="bo-field" type="date" value={arrivee} onChange={(e) => setArrivee(e.target.value)} />
        </label>
        <label className="bo-label sm:col-span-2">
          Information pour le client
          <input
            className="bo-field"
            maxLength={300}
            placeholder="Ex. Navire retardé de 3 jours à cause de la météo"
            value={information}
            onChange={(e) => setInformation(e.target.value)}
          />
        </label>
      </div>
      <div className="flex justify-end">
        <button type="submit" className="bo-b bo-b-l" disabled={envoi}>
          {envoi ? "Enregistrement…" : "Enregistrer le suivi"}
        </button>
      </div>
    </form>
  );
}

/* ------------------------------------------------------------------ historique */

function Historique({ dossier: d }: { dossier: DossierAdmin }) {
  return (
    <details className="rounded-2xl border border-[#E3E8F2] px-4 py-3">
      <summary className="cursor-pointer text-sm font-semibold text-[#0A2463]">Historique des statuts ({d.etapes.length})</summary>
      <ol className="m-0 mt-3 flex list-none flex-col gap-1.5 p-0 text-sm">
        {d.etapes.map((e) => (
          <li key={e.id} className="flex flex-wrap gap-x-2">
            <span className="text-[#5A6987]">{formatDateCourte(e.date)}</span>
            <strong className="text-[#0A2463]">{libellesStatutDossier[e.statut]}</strong>
            <span className="text-xs leading-5 text-[#5A6987]">{e.notifie_le ? "· e-mail envoyé" : "· pas d’e-mail"}</span>
          </li>
        ))}
      </ol>
    </details>
  );
}
