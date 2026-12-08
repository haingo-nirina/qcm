"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { useToast } from "@/components/admin/ui/Toaster";
import { libellesStatutDossier } from "@/lib/libelles";
import { creerDossier, getClientParShippingMark } from "@/services/dossiers";
import type { ClientDossier, Id, Pays, SaisieCommercial } from "@/types";
import { GROUPES, groupeRempli, saisieDe, valeursDe, type Valeurs } from "./champs";

type Erreurs = Partial<Record<"mark" | "contenu", string>>;

/** « Nouveau dossier » (commercial) : client retrouvé par son shipping mark, destination, contenu et, si connus, devis et acceptation. */
export function CreationDossier({ pays, onFermer, onCree }: { pays: Pays[]; onFermer: () => void; onCree: (id: Id) => void }) {
  const toast = useToast();
  const [mark, setMark] = useState("");
  const [client, setClient] = useState<ClientDossier | null>(null);
  const [recherche, setRecherche] = useState<"idle" | "en_cours" | "introuvable">("idle");
  const [numero, setNumero] = useState("");
  const [paysId, setPaysId] = useState(pays[0]?.id ?? 1);
  const [contenu, setContenu] = useState("");
  const [valeurs, setValeurs] = useState<Valeurs>(() => valeursDe(null, "commercial"));
  const [notifier, setNotifier] = useState(true);
  const [erreurs, setErreurs] = useState<Erreurs>({});
  const [envoi, setEnvoi] = useState(false);
  const titreRef = useRef<HTMLHeadingElement>(null);
  const markRef = useRef<HTMLInputElement>(null);
  const contenuRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    titreRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
    markRef.current?.focus({ preventScroll: true });
  }, []);

  async function chercherClient() {
    if (!mark.trim()) return;
    setRecherche("en_cours");
    try {
      const trouve = await getClientParShippingMark(mark);
      setClient(trouve);
      setRecherche(trouve ? "idle" : "introuvable");
      if (trouve) setMark(trouve.shipping_mark ?? mark);
    } catch (e) {
      toast.erreur(e);
      setRecherche("idle");
    }
  }

  async function onSubmit(ev: FormEvent) {
    ev.preventDefault();
    const e: Erreurs = {};
    if (!client) e.mark = recherche === "introuvable" ? "Aucun client avec ce shipping mark." : "Indiquez le shipping mark du client puis vérifiez-le.";
    if (contenu.trim().length < 2) e.contenu = "Indiquez le contenu / la marchandise.";
    setErreurs(e);
    if (e.mark) return markRef.current?.focus();
    if (e.contenu) return contenuRef.current?.focus();
    setEnvoi(true);
    try {
      const saisie = { ...(saisieDe(valeurs, "commercial") as unknown as SaisieCommercial), pays_id: paysId, contenu: contenu.trim() };
      const d = await creerDossier({ ...saisie, shipping_mark: mark, numero: numero.trim() || null, notifier });
      toast.succes(
        `Dossier ${d.numero} ouvert pour ${d.utilisateur.shipping_mark} (« ${libellesStatutDossier[d.statut]} »)${notifier && d.utilisateur.email ? " : le client est prévenu par e-mail" : ""}.`,
      );
      onCree(d.id);
    } catch (err) {
      toast.erreur(err);
      setEnvoi(false);
    }
  }

  const erreurDe = (cle: keyof Erreurs) =>
    erreurs[cle] && (
      <span id={`dossier-${cle}-err`} role="alert" className="bo-erreur">
        {erreurs[cle]}
      </span>
    );

  return (
    <form onSubmit={onSubmit} noValidate className="bo-card bo-fade flex flex-col gap-4 p-5 sm:p-6" aria-labelledby="titre-creation-dossier">
      <div>
        <h2 id="titre-creation-dossier" ref={titreRef} className="m-0 text-lg text-[#0A2463]">
          Nouveau dossier
        </h2>
        <p className="m-0 mt-1 text-sm text-[#5A6987]">
          Le statut avance tout seul : « Quotation » quand le devis est saisi, « Commande client » quand l’acceptation est saisie.
        </p>
      </div>

      <div className="grid grid-cols-[repeat(auto-fit,minmax(220px,1fr))] items-start gap-3.5">
        <label className="bo-label">
          <span>
            Shipping mark du client <span aria-hidden="true" className="text-[#B42318]">*</span>
          </span>
          <span className="flex gap-2">
            <input
              ref={markRef}
              className="bo-field uppercase"
              placeholder="KOTO-QCM"
              maxLength={40}
              value={mark}
              aria-invalid={erreurs.mark ? true : undefined}
              aria-describedby={erreurs.mark ? "dossier-mark-err" : "dossier-client"}
              onChange={(e) => {
                setMark(e.target.value);
                setClient(null);
                setRecherche("idle");
              }}
              onBlur={chercherClient}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  void chercherClient();
                }
              }}
            />
            <button type="button" className="bo-b bo-b-l shrink-0" onClick={chercherClient} disabled={recherche === "en_cours"}>
              Vérifier
            </button>
          </span>
          <span id="dossier-client" aria-live="polite" className="text-[13px] font-normal">
            {recherche === "en_cours" && <span className="text-[#5A6987]">Recherche…</span>}
            {client && (
              <span className="text-[#157F3B]">
                ✓ {[client.prenom, client.nom].filter(Boolean).join(" ")}
                {client.societe && <> · {client.societe}</>}
              </span>
            )}
            {recherche === "introuvable" && <span className="text-[#B42318]">Aucun client avec ce shipping mark.</span>}
          </span>
          {erreurDe("mark")}
        </label>
        <label className="bo-label">
          N° dossier
          <input className="bo-field" maxLength={40} placeholder="Vide : généré (QCM-26-0012)" value={numero} onChange={(e) => setNumero(e.target.value)} />
        </label>
        <label className="bo-label">
          Destination
          <select className="bo-field" value={paysId} onChange={(e) => setPaysId(Number(e.target.value))}>
            {pays.map((p) => (
              <option key={p.id} value={p.id}>
                {p.nom}
              </option>
            ))}
          </select>
        </label>
      </div>

      <label className="bo-label">
        <span>
          Contenu / marchandise <span aria-hidden="true" className="text-[#B42318]">*</span>
        </span>
        <input
          ref={contenuRef}
          className="bo-field"
          maxLength={300}
          placeholder="Ex. Vêtements, pièces détachées…"
          value={contenu}
          aria-invalid={erreurs.contenu ? true : undefined}
          aria-describedby={erreurs.contenu ? "dossier-contenu-err" : undefined}
          onChange={(e) => setContenu(e.target.value)}
        />
        {erreurDe("contenu")}
      </label>

      {GROUPES.commercial.map((g) => (
        <fieldset key={g.statut} className="m-0 flex flex-col gap-2.5 border-0 p-0">
          <legend className="mb-2 flex items-center gap-2 p-0 text-[13px] font-bold text-[#0A2463]">
            <span
              aria-hidden="true"
              className={`inline-flex h-[18px] w-[18px] items-center justify-center rounded-full text-[11px] ${groupeRempli(g, valeurs) ? "bg-[#16A34A] text-white" : "border-2 border-[#D5DCEA]"}`}
            >
              {groupeRempli(g, valeurs) && "✓"}
            </span>
            {libellesStatutDossier[g.statut]} <span className="font-normal text-[#5A6987]">(facultatif à la création)</span>
          </legend>
          <div className="grid grid-cols-[repeat(auto-fit,minmax(190px,1fr))] items-start gap-3">
            {g.champs.map((c) => (
              <label key={c.cle} className="bo-label">
                {c.libelle}
                <input
                  className="bo-field"
                  type={c.type === "date" ? "date" : "text"}
                  maxLength={120}
                  placeholder={c.placeholder}
                  value={valeurs[c.cle] ?? ""}
                  onChange={(e) => setValeurs((v) => ({ ...v, [c.cle]: e.target.value }))}
                />
              </label>
            ))}
          </div>
        </fieldset>
      ))}

      <label className="bo-check">
        <input type="checkbox" checked={notifier} onChange={(e) => setNotifier(e.target.checked)} /> Prévenir le client par e-mail
      </label>

      <div className="flex flex-wrap justify-end gap-2.5">
        <button type="button" className="bo-b bo-b-l" onClick={onFermer}>
          Annuler
        </button>
        <button type="submit" className="bo-b bo-b-n" disabled={envoi}>
          {envoi ? "Enregistrement…" : "Ouvrir le dossier"}
        </button>
      </div>
    </form>
  );
}
