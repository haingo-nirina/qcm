"use client";

import { useEffect, useRef, useState, type ClipboardEvent, type FormEvent, type ReactNode } from "react";
import { useAdminSession } from "@/components/admin/layout/AdminSession";
import { useToast } from "@/components/admin/ui/Toaster";
import { formatDateCourte } from "@/lib/dates";
import { validerImage } from "@/lib/image";
import { auteurEtape, libellesPiece, libellesSection, libellesStatutDossier, rangStatut, rolesSection, sectionsDossier } from "@/lib/libelles";
import { deposerPiece, enregistrerSection, enregistrerSuivi, retirerPiece, urlPiece } from "@/services/dossiers";
import { televerserImage } from "@/services/publications";
import type { DossierAdmin, Pays, RoleAdmin, SaisieCommercial, SaisieImportation, SaisiePartenaire, SectionDossier, StatutDossier, TypePiece } from "@/types";
import { etatSection, PastilleSection } from "./Avancement";
import { champRequis, champVisible, erreurMesures, GROUPES, groupeRempli, saisieDe, validerPiece, valeursDe, type Champ, type Valeurs } from "./champs";

const QUI: Record<SectionDossier, string> = {
  commercial: "Rempli par le commercial",
  partenaire: "Rempli par le partenaire dans le pays d’origine",
  importation: "Rempli par l’équipe importation",
};

/**
 * Ordre des cartes : le partenaire et l'importation voient d'abord leur propre étape, puis les autres
 * (de la plus récente à la plus ancienne) : la partie commerciale, déjà terminée, passe en bas.
 */
function ordreCartes(role: RoleAdmin): SectionDossier[] {
  if (role !== "partenaire" && role !== "importation") return sectionsDossier;
  return [role, ...[...sectionsDossier].reverse().filter((s) => s !== role)];
}

/** Fiche d'un dossier : les 3 grandes étapes (chacune modifiable par son rôle), le suivi client et l'historique. */
export function DossierFiche({ dossier: d, pays, onFermer }: { dossier: DossierAdmin; pays: Pays[]; onFermer: () => void }) {
  const { admin } = useAdminSession();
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
            {d.utilisateur.societe && <> · {d.utilisateur.societe}</>}
            {d.pays && <> · {d.pays.nom}</>}
            {d.contenu && <> · {d.contenu}</>}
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

      {ordreCartes(admin.role).map((s) => (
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
  const [photoUrl, setPhotoUrl] = useState<string | null>(d.photo_url);
  const [photo, setPhoto] = useState<{ fichier: File; apercu: string } | null>(null);
  /** Pièces choisies (envoyées à l'enregistrement) et pièces à retirer */
  const [aDeposer, setADeposer] = useState<Partial<Record<TypePiece, File>>>({});
  const [aRetirer, setARetirer] = useState<Set<TypePiece>>(() => new Set());
  const [notifier, setNotifier] = useState(true);
  const [erreur, setErreur] = useState<string | null>(null);
  const [envoi, setEnvoi] = useState(false);
  const idTitre = `section-${section}`;

  useEffect(() => () => {
    if (photo) URL.revokeObjectURL(photo.apercu);
  }, [photo]);

  /** Pièces présentes après enregistrement (aperçu des coches vertes). */
  const pieces = new Set<TypePiece>([
    ...d.pieces.map((p) => p.type).filter((t) => !aRetirer.has(t)),
    ...(Object.keys(aDeposer) as TypePiece[]),
  ]);
  /**
   * Commercial : chaque bloc s'affiche quand le statut précédent est atteint (Demande client → Quotation → Validation
   * du devis → Commande client). Les autres grandes étapes affichent tous leurs blocs.
   */
  const groupes = GROUPES[section].filter((g) => section !== "commercial" || rangStatut(d.statut) >= rangStatut(g.statut) - 1);
  /**
   * Commercial : le client n'est prévenu qu'au début du dossier (Dossier créé → Demande client), quand son devis est prêt
   * (→ Attente d'approbation) et au passage en « Commande client ». À la validation du devis, la case est masquée et rien n'est envoyé.
   */
  const notifiable = section !== "commercial" || (["creation_dossier", "attente_devis", "approuve_client"] as StatutDossier[]).includes(d.statut);
  const prevenir = notifier && notifiable;

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const err = erreurMesures(valeurs, section);
    setErreur(err);
    if (err) return;
    setEnvoi(true);
    try {
      const saisie = saisieDe(valeurs, section);
      let r: DossierAdmin;
      // Les pièces d'abord : le statut est recalculé avec elles à l'enregistrement des champs
      for (const t of aRetirer) if (d.pieces.some((p) => p.type === t) && !aDeposer[t]) await retirerPiece(d.id, t);
      for (const [t, f] of Object.entries(aDeposer) as [TypePiece, File][]) await deposerPiece(d.id, t, f);
      if (section === "commercial") {
        r = await enregistrerSection(d.id, "commercial", saisie as unknown as SaisieCommercial, prevenir);
      } else if (section === "partenaire") {
        const photo_url = photo ? await televerserImage(photo.fichier, "colis") : photoUrl;
        r = await enregistrerSection(d.id, "partenaire", { ...(saisie as unknown as SaisiePartenaire), photo_url }, notifier);
      } else {
        r = await enregistrerSection(d.id, "importation", saisie as unknown as SaisieImportation, notifier);
      }
      const avance = rangStatut(r.statut) > rangStatut(d.statut);
      const envoye = avance && prevenir && r.etapes.at(-1)?.notifie_le;
      toast.succes(
        avance
          ? `Dossier ${r.numero} : « ${libellesStatutDossier[r.statut]} »${envoye ? ", client prévenu par e-mail" : ""}.`
          : r.statut !== d.statut
            ? `Dossier ${r.numero} revenu à « ${libellesStatutDossier[r.statut]} » (information retirée).`
            : `${libellesSection[section].equipe} enregistré.`,
      );
    } catch (err2) {
      toast.erreur(err2);
      setEnvoi(false);
    }
  }

  const apercu = photo?.apercu ?? photoUrl;
  const champ = (c: Champ) => {
    const commun = {
      className: "bo-field",
      disabled: !editable || c.lectureSeule,
      value: valeurs[c.cle] ?? "",
      onChange: (e: { target: { value: string } }) => setValeurs((v) => ({ ...v, [c.cle]: e.target.value })),
    };
    return (
      <label key={c.cle} className={`bo-label ${c.max && c.max > 120 ? "sm:col-span-2" : ""}`}>
        <span>
          {c.libelle}
          {champRequis(c, valeurs) && (
            <span aria-hidden="true" className="text-[#B42318]">
              {" "}
              *
            </span>
          )}
          {c.lectureSeule && <span className="ml-1 text-[11px] font-normal text-[#5A6987]">· saisi par le partenaire</span>}
        </span>
        {c.type === "pays" || c.type === "liste" ? (
          <select {...commun}>
            <option value="">Choisir…</option>
            {(c.type === "pays" ? pays.map((p) => ({ valeur: String(p.id), libelle: p.nom })) : (c.options ?? [])).map((o) => (
              <option key={o.valeur} value={o.valeur}>
                {o.libelle}
              </option>
            ))}
          </select>
        ) : (
          <input
            {...commun}
            type={c.type === "date" ? "date" : "text"}
            inputMode={c.type === "nombre" ? "decimal" : c.type === "entier" ? "numeric" : undefined}
            maxLength={c.max ?? 120}
            placeholder={c.placeholder}
          />
        )}
      </label>
    );
  };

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
        <Bloc titre="Nouveau dossier" statut="creation_dossier" fait>
          <p className="m-0 text-sm text-[#5A6987] sm:col-span-full">
            E-mail du client : <strong className="text-[#0A2463]">{d.utilisateur.email ?? "—"}</strong> · N° dossier :{" "}
            <strong className="text-[#0A2463]">{d.numero}</strong>
          </p>
        </Bloc>
      )}

      {groupes.map((g) => {
        const piece = g.piece ?? g.pieceFacultative;
        return (
        <Bloc
          key={g.titre ?? g.statut}
          titre={g.titre ?? libellesStatutDossier[g.statut]}
          statut={g.titre && !g.informatif ? g.statut : undefined}
          fait={groupeRempli(g, valeurs, pieces)}
          atteint={g.informatif ? undefined : rangStatut(d.statut) >= rangStatut(g.statut)}
        >
          {g.champs.filter((c) => champVisible(c, valeurs)).map(champ)}
          {!g.piece && g.champs.length > 0 && !g.champs.some((c) => champVisible(c, valeurs)) && (
            <p className="m-0 text-sm text-[#5A6987] sm:col-span-full">Aucune information à saisir pour un envoi en groupage.</p>
          )}
          {g.unSuffit && <p className="m-0 text-[12px] text-[#5A6987] sm:col-span-full">Selon le cas, renseignez la date de livraison ou la date de récupération pour clôturer le dossier.</p>}
          {piece && (
            <ChampPiece
              dossier={d}
              type={piece}
              requis={!!g.piece}
              editable={editable}
              choisie={aDeposer[piece] ?? null}
              retiree={aRetirer.has(piece)}
              onChoisir={(f) => {
                const t = piece;
                const err = validerPiece(f);
                setErreur(err);
                if (err) return;
                setADeposer((x) => ({ ...x, [t]: f }));
                setARetirer((x) => new Set([...x].filter((y) => y !== t)));
              }}
              onRetirer={() => {
                const t = piece;
                setADeposer((x) => {
                  const reste = { ...x };
                  delete reste[t];
                  return reste;
                });
                if (d.pieces.some((p) => p.type === t)) setARetirer((x) => new Set(x).add(t));
              }}
            />
          )}
          {g.statut === "reception_marchandise" && (
            <div className="flex flex-wrap items-end gap-3 sm:col-span-full">
              {apercu && (
                // eslint-disable-next-line @next/next/no-img-element -- aperçu local (blob:) avant l'envoi
                <img src={apercu} alt="Photo de la marchandise à la réception" className="h-20 w-20 rounded-xl object-cover" />
              )}
              {editable && (
                <label className="bo-label">
                  Photo à la réception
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
        );
      })}

      {erreur && (
        <p role="alert" className="bo-erreur m-0">
          {erreur}
        </p>
      )}
      {editable && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          {notifiable ? (
            <label className="bo-check">
              <input type="checkbox" checked={notifier} onChange={(e) => setNotifier(e.target.checked)} /> Prévenir le client par e-mail si le statut avance
            </label>
          ) : (
            <span />
          )}
          <button type="submit" className="bo-b bo-b-n" disabled={envoi}>
            {envoi ? "Enregistrement…" : `Enregistrer « ${libellesSection[section].equipe} »`}
          </button>
        </div>
      )}
    </form>
  );
}

const taille = (o: number) => (o < 1024 * 1024 ? `${Math.max(1, Math.round(o / 1024))} Ko` : `${(o / 1024 / 1024).toFixed(1).replace(".", ",")} Mo`);

/** Pièce justificative d'un bloc : celle déjà déposée (à ouvrir), celle choisie (envoyée à l'enregistrement), ou le choix du fichier. */
function ChampPiece({
  dossier: d,
  type,
  requis,
  editable,
  choisie,
  retiree,
  onChoisir,
  onRetirer,
}: {
  dossier: DossierAdmin;
  type: TypePiece;
  /** Pièce obligatoire pour atteindre le statut (astérisque) */
  requis: boolean;
  editable: boolean;
  choisie: File | null;
  retiree: boolean;
  onChoisir: (f: File) => void;
  onRetirer: () => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [survol, setSurvol] = useState(false);
  const deposee = retiree ? undefined : d.pieces.find((p) => p.type === type);
  const id = `piece-${type}`;

  /** Une capture collée arrive sous le nom générique « image.png » : on lui donne un nom parlant. */
  const nommer = (f: File | Blob, nom?: string) => {
    if (f instanceof File && f.name && f.name !== "image.png") return f;
    const ext = f.type === "image/jpeg" ? "jpg" : f.type === "application/pdf" ? "pdf" : "png";
    const horodatage = new Date().toISOString().slice(0, 19).replace(/[-:]/g, "").replace("T", "-");
    return new File([f], nom ?? `capture-${type}-${horodatage}.${ext}`, { type: f.type });
  };

  /** Coller (⌘V / Ctrl+V) une capture d'écran ou un fichier copié directement dans le champ. */
  const surCollage = (e: ClipboardEvent<HTMLDivElement>) => {
    if (!editable) return;
    const f = Array.from(e.clipboardData.files)[0];
    if (!f) return;
    e.preventDefault();
    onChoisir(nommer(f));
  };

  return (
    <div className="flex flex-col gap-1.5 sm:col-span-full">
      <span id={id} className="text-[13px] font-semibold text-[#0A2463]">
        {libellesPiece[type]}
        {requis && (
          <span aria-hidden="true" className="text-[#B42318]">
            {" "}
            *
          </span>
        )}
        <span className="ml-1 text-[11px] font-normal text-[#5A6987]">(PDF, JPG ou PNG · 5 Mo maximum · jamais visible par le client)</span>
      </span>
      <div
        className={`flex flex-wrap items-center gap-2.5 text-sm ${
          editable
            ? `rounded-xl border border-dashed p-2.5 outline-none focus:border-[#1458C4] focus:ring-2 focus:ring-[#1458C4]/20 ${survol ? "border-[#1458C4] bg-[#EEF4FF]" : "border-[#C9D3E6]"}`
            : ""
        }`}
        aria-labelledby={id}
        role="group"
        tabIndex={editable ? 0 : undefined}
        onPaste={surCollage}
        onDragOver={(e) => {
          if (!editable) return;
          e.preventDefault();
          setSurvol(true);
        }}
        onDragLeave={() => setSurvol(false)}
        onDrop={(e) => {
          if (!editable) return;
          e.preventDefault();
          setSurvol(false);
          const f = e.dataTransfer.files[0];
          if (f) onChoisir(nommer(f));
        }}
      >
        {choisie ? (
          <span className="text-[#8A4200]">
            📎 {choisie.name} ({taille(choisie.size)}) · envoyée à l’enregistrement
          </span>
        ) : deposee ? (
          <a className="font-semibold text-[#1458C4] underline" href={urlPiece(d.id, type, deposee.created_at)} target="_blank" rel="noopener noreferrer">
            📎 {deposee.nom_fichier} ({taille(deposee.taille)})
          </a>
        ) : (
          <span className="text-[#5A6987]">{retiree ? "Pièce retirée à l’enregistrement" : "Aucune pièce déposée"}</span>
        )}
        {deposee && !choisie && (
          <a className="bo-b bo-b-l no-underline" href={urlPiece(d.id, type, deposee.created_at, true)} download={deposee.nom_fichier}>
            Télécharger
          </a>
        )}
        {editable && (
          <>
            <input
              ref={inputRef}
              type="file"
              className="sr-only"
              tabIndex={-1}
              accept="application/pdf,image/jpeg,image/png"
              onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = "";
                if (f) onChoisir(f);
              }}
            />
            <button type="button" className="bo-b bo-b-l" onClick={() => inputRef.current?.click()}>
              {choisie || deposee ? "Remplacer" : "Choisir un fichier"}
            </button>
            {(choisie || deposee) && (
              <button type="button" className="bo-b bo-b-l" onClick={onRetirer}>
                Retirer
              </button>
            )}
            <span className="w-full text-[11px] text-[#5A6987]">Ou cliquez ici puis collez une capture (⌘V / Ctrl+V), ou glissez-déposez un fichier.</span>
          </>
        )}
      </div>
    </div>
  );
}

/** Groupe de champs d'un statut. Coche verte : informations requises remplies (dans le formulaire). */
function Bloc({
  titre,
  statut,
  fait,
  atteint,
  children,
}: {
  titre: string;
  /** Statut obtenu quand le bloc est rempli (affiché à côté du titre) */
  statut?: StatutDossier;
  fait: boolean;
  atteint?: boolean;
  children: ReactNode;
}) {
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
        {statut && <span className="text-xs font-normal text-[#5A6987]">→ statut « {libellesStatutDossier[statut]} »</span>}
        <span className="sr-only">{fait ? " : informations complètes" : " : informations à compléter"}</span>
        {fait && atteint === false && <span className="text-xs font-normal text-[#8A4200]">· sera validé à l’enregistrement</span>}
      </legend>
      {/* items-end : les champs restent alignés même quand un libellé passe sur deux lignes */}
      <div className="grid grid-cols-[repeat(auto-fit,minmax(190px,1fr))] items-end gap-3">{children}</div>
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
            {auteurEtape(e) && <span className="text-[#1C2333]">par {auteurEtape(e)}</span>}
            <span className="text-xs leading-5 text-[#5A6987]">{e.notifie_le ? "· e-mail envoyé" : "· pas d’e-mail"}</span>
          </li>
        ))}
      </ol>
    </details>
  );
}
