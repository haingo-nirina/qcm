"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { useToast } from "@/components/admin/ui/Toaster";
import { validerImage } from "@/lib/image";
import { libellesLieuArrivee, libellesTransport } from "@/lib/libelles";
import { creerColis, getClientParShippingMark, modifierColis } from "@/services/colis";
import { televerserImage } from "@/services/publications";
import type { ClientColis, ColisAdmin, LieuArrivee, ModeTransport, Pays } from "@/types";

type Erreurs = Partial<Record<"mark" | "cartons" | "mesures" | "photo", string>>;

const nombreOuNull = (v: string) => (v.trim() === "" ? null : Number(v.replace(",", ".")));

/** « Enregistrer un colis » (à la réception à l'entrepôt d'origine) / « Modifier le colis ». */
export function ColisForm({ colis, pays, onFermer }: { colis: ColisAdmin | null; pays: Pays[]; onFermer: () => void }) {
  const toast = useToast();
  const c = colis;
  const [mark, setMark] = useState(c?.utilisateur.shipping_mark ?? "");
  const [client, setClient] = useState<ClientColis | null>(c?.utilisateur ?? null);
  const [recherche, setRecherche] = useState<"idle" | "en_cours" | "introuvable">("idle");
  const [paysId, setPaysId] = useState(c?.pays.id ?? pays[0]?.id ?? 1);
  const [cartons, setCartons] = useState(c ? String(c.nombre_cartons) : "");
  const [poids, setPoids] = useState(c?.poids_kg != null ? String(c.poids_kg) : "");
  const [volume, setVolume] = useState(c?.volume_m3 != null ? String(c.volume_m3) : "");
  const [description, setDescription] = useState(c?.description ?? "");
  const [transport, setTransport] = useState<ModeTransport | "">(c?.mode_transport ?? "");
  const [lieu, setLieu] = useState<LieuArrivee | "">(c?.lieu_arrivee ?? "");
  const [arrivee, setArrivee] = useState(c?.arrivee_estimee?.slice(0, 10) ?? "");
  const [photoUrl, setPhotoUrl] = useState<string | null>(c?.photo_url ?? null);
  const [photo, setPhoto] = useState<{ fichier: File; apercu: string } | null>(null);
  const [notifier, setNotifier] = useState(true);
  const [erreurs, setErreurs] = useState<Erreurs>({});
  const [envoi, setEnvoi] = useState(false);
  const titreRef = useRef<HTMLHeadingElement>(null);
  const markRef = useRef<HTMLInputElement>(null);
  const cartonsRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    titreRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
    (c ? cartonsRef : markRef).current?.focus({ preventScroll: true });
  }, [c]);

  useEffect(() => () => {
    if (photo) URL.revokeObjectURL(photo.apercu);
  }, [photo]);

  async function chercherClient() {
    if (c || !mark.trim()) return;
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

  function choisirPhoto(f: File | undefined) {
    if (!f) return;
    const erreur = validerImage(f);
    if (erreur) {
      setErreurs((x) => ({ ...x, photo: erreur }));
      return;
    }
    setErreurs((x) => ({ ...x, photo: undefined }));
    setPhoto({ fichier: f, apercu: URL.createObjectURL(f) });
  }

  function valider(): Erreurs {
    const e: Erreurs = {};
    if (!c && !client) e.mark = recherche === "introuvable" ? "Aucun client avec ce shipping mark." : "Indiquez le shipping mark du client puis vérifiez-le.";
    const n = Number(cartons);
    if (!Number.isInteger(n) || n < 1) e.cartons = "Indiquez le nombre de cartons (1 minimum).";
    const p = nombreOuNull(poids);
    const v = nombreOuNull(volume);
    if ((p !== null && !(p > 0)) || (v !== null && !(v > 0))) e.mesures = "Le poids et le volume doivent être des nombres positifs.";
    return e;
  }

  async function onSubmit(ev: FormEvent) {
    ev.preventDefault();
    const e = valider();
    setErreurs(e);
    if (e.mark) return markRef.current?.focus();
    if (e.cartons || e.mesures) return cartonsRef.current?.focus();
    setEnvoi(true);
    try {
      const photo_url = photo ? await televerserImage(photo.fichier, "colis") : photoUrl;
      const saisie = {
        pays_id: paysId,
        nombre_cartons: Number(cartons),
        poids_kg: nombreOuNull(poids),
        volume_m3: nombreOuNull(volume),
        description: description.trim() || null,
        photo_url,
        mode_transport: transport || null,
        lieu_arrivee: lieu || null,
        arrivee_estimee: arrivee || null,
      };
      if (c) {
        await modifierColis(c.id, saisie);
        toast.succes(`Colis n° ${c.id} modifié.`);
      } else {
        const nouveau = await creerColis({ ...saisie, shipping_mark: mark, notifier });
        toast.succes(`Colis n° ${nouveau.id} enregistré pour ${nouveau.utilisateur.shipping_mark}${notifier ? " : le client est prévenu par e-mail" : ""}.`);
      }
      onFermer();
    } catch (err) {
      toast.erreur(err);
    } finally {
      setEnvoi(false);
    }
  }

  const apercu = photo?.apercu ?? photoUrl;
  const erreurDe = (cle: keyof Erreurs) =>
    erreurs[cle] && (
      <span id={`colis-${cle}-err`} role="alert" className="bo-erreur">
        {erreurs[cle]}
      </span>
    );

  return (
    <form onSubmit={onSubmit} noValidate className="bo-card bo-fade flex flex-col gap-3.5 p-5 sm:p-6" aria-labelledby="titre-form-colis">
      <h2 id="titre-form-colis" ref={titreRef} className="m-0 text-lg text-[#0A2463]">
        {c ? `Modifier le colis n° ${c.id}` : "Enregistrer un colis reçu à l’entrepôt"}
      </h2>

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
              disabled={Boolean(c)}
              aria-invalid={erreurs.mark ? true : undefined}
              aria-describedby={erreurs.mark ? "colis-mark-err" : "colis-client"}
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
            {!c && (
              <button type="button" className="bo-b bo-b-l shrink-0" onClick={chercherClient} disabled={recherche === "en_cours"}>
                Vérifier
              </button>
            )}
          </span>
          <span id="colis-client" aria-live="polite" className="text-[13px] font-normal">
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
          Origine
          <select className="bo-field" value={paysId} onChange={(e) => setPaysId(Number(e.target.value))}>
            {pays.map((p) => (
              <option key={p.id} value={p.id}>
                {p.nom}
              </option>
            ))}
          </select>
        </label>
        <label className="bo-label">
          <span>
            Nombre de cartons <span aria-hidden="true" className="text-[#B42318]">*</span>
          </span>
          <input
            ref={cartonsRef}
            className="bo-field"
            type="number"
            inputMode="numeric"
            min={1}
            step={1}
            value={cartons}
            aria-invalid={erreurs.cartons ? true : undefined}
            aria-describedby={erreurs.cartons ? "colis-cartons-err" : undefined}
            onChange={(e) => setCartons(e.target.value)}
          />
          {erreurDe("cartons")}
        </label>
      </div>

      <div className="grid grid-cols-[repeat(auto-fit,minmax(170px,1fr))] gap-3.5">
        <label className="bo-label">
          Poids (kg)
          <input className="bo-field" type="text" inputMode="decimal" placeholder="Ex. 340,5" value={poids} onChange={(e) => setPoids(e.target.value)} />
        </label>
        <label className="bo-label">
          Volume (m³)
          <input className="bo-field" type="text" inputMode="decimal" placeholder="Ex. 2,4" value={volume} onChange={(e) => setVolume(e.target.value)} />
        </label>
        <label className="bo-label">
          Transport
          <select className="bo-field" value={transport} onChange={(e) => setTransport(e.target.value as ModeTransport | "")}>
            <option value="">Pas encore connu</option>
            {Object.entries(libellesTransport).map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
        </label>
        <label className="bo-label">
          Arrivée à
          <select className="bo-field" value={lieu} onChange={(e) => setLieu(e.target.value as LieuArrivee | "")}>
            <option value="">Pas encore connu</option>
            {Object.entries(libellesLieuArrivee).map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
        </label>
        <label className="bo-label">
          Arrivée estimée
          <input className="bo-field" type="date" value={arrivee} onChange={(e) => setArrivee(e.target.value)} />
        </label>
      </div>
      {erreurDe("mesures")}

      <label className="bo-label">
        Contenu (visible par le client)
        <input className="bo-field" type="text" maxLength={300} placeholder="Ex. Vêtements, pièces détachées…" value={description} onChange={(e) => setDescription(e.target.value)} />
      </label>

      <div className="flex flex-wrap items-center gap-4">
        {apercu && (
          // eslint-disable-next-line @next/next/no-img-element -- aperçu local (blob:) avant l'envoi
          <img src={apercu} alt="Aperçu de la photo du colis" className="h-24 w-24 rounded-xl object-cover" />
        )}
        <label className="bo-label">
          Photo à la réception
          <input className="text-sm" type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => choisirPhoto(e.target.files?.[0])} />
          {erreurDe("photo")}
        </label>
        {apercu && (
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

      {!c && (
        <label className="bo-check">
          <input type="checkbox" checked={notifier} onChange={(e) => setNotifier(e.target.checked)} /> Prévenir le client par e-mail (« reçu à l’entrepôt »)
        </label>
      )}

      <div className="flex flex-wrap justify-end gap-2.5">
        <button type="button" className="bo-b bo-b-l" onClick={onFermer}>
          Annuler
        </button>
        <button type="submit" className="bo-b bo-b-n" disabled={envoi}>
          {envoi ? "Enregistrement…" : c ? "Enregistrer les modifications" : "Enregistrer le colis"}
        </button>
      </div>
    </form>
  );
}
