"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { useToast } from "@/components/admin/ui/Toaster";
import { libellesStatutColis, ordreStatutsColis } from "@/lib/libelles";
import { changerEtapeColis } from "@/services/colis";
import type { ColisAdmin, StatutColis } from "@/types";

/** Fenêtre « Changer d'étape » : étape, précision facultative, e-mail au client. */
export function EtapeDialog({ colis, onFermer }: { colis: ColisAdmin; onFermer: () => void }) {
  const toast = useToast();
  const ref = useRef<HTMLDialogElement>(null);
  const actuelle = ordreStatutsColis.indexOf(colis.statut);
  const [statut, setStatut] = useState<StatutColis>(ordreStatutsColis[Math.min(actuelle + 1, ordreStatutsColis.length - 1)]);
  const [commentaire, setCommentaire] = useState("");
  const [notifier, setNotifier] = useState(true);
  const [envoi, setEnvoi] = useState(false);

  useEffect(() => {
    ref.current?.showModal();
  }, []);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setEnvoi(true);
    try {
      await changerEtapeColis(colis.id, statut, commentaire.trim() || null, notifier);
      toast.succes(`Colis n° ${colis.id} : « ${libellesStatutColis[statut]} »${notifier ? ", client prévenu par e-mail" : ""}.`);
      onFermer();
    } catch (err) {
      toast.erreur(err);
      setEnvoi(false);
    }
  }

  const manque =
    (statut === "expedie" && !colis.mode_transport) || (statut === "arrive_madagascar" && !colis.lieu_arrivee);

  return (
    <dialog
      ref={ref}
      onClose={onFermer}
      aria-labelledby="titre-etape"
      className="m-auto w-[calc(100%-32px)] max-w-[480px] rounded-2xl p-0 backdrop:bg-[#061A47]/50"
    >
      <form onSubmit={onSubmit} className="flex flex-col gap-3.5 p-6">
        <h2 id="titre-etape" className="m-0 text-lg text-[#0A2463]">
          Colis n° {colis.id} · {colis.utilisateur.shipping_mark}
        </h2>
        <p className="m-0 text-sm text-[#5A6987]">
          Étape actuelle : <strong className="text-[#0A2463]">{libellesStatutColis[colis.statut]}</strong>
        </p>
        <label className="bo-label">
          Nouvelle étape
          <select className="bo-field" value={statut} onChange={(e) => setStatut(e.target.value as StatutColis)} autoFocus>
            {ordreStatutsColis.map((s) => (
              <option key={s} value={s} disabled={s === colis.statut}>
                {libellesStatutColis[s]}
              </option>
            ))}
          </select>
        </label>
        {manque && (
          <p className="m-0 rounded-xl bg-[#FFF4E5] px-3.5 py-2.5 text-[13px] text-[#7A4A00]">
            {statut === "expedie" ? "Le mode de transport (bateau / avion)" : "Le lieu d’arrivée (Toamasina / Ivato)"} n’est pas renseigné :
            ajoutez-le avec « Modifier » pour qu’il apparaisse dans l’e-mail.
          </p>
        )}
        <label className="bo-label">
          Précision pour le client (facultatif)
          <input className="bo-field" maxLength={300} placeholder="Ex. Conteneur MSCU1234567" value={commentaire} onChange={(e) => setCommentaire(e.target.value)} />
        </label>
        <label className="bo-check">
          <input type="checkbox" checked={notifier} onChange={(e) => setNotifier(e.target.checked)} /> Prévenir le client par e-mail
        </label>
        <div className="flex justify-end gap-2.5">
          <button type="button" className="bo-b bo-b-l" onClick={() => ref.current?.close()}>
            Annuler
          </button>
          <button type="submit" className="bo-b bo-b-n" disabled={envoi}>
            {envoi ? "Enregistrement…" : "Valider l’étape"}
          </button>
        </div>
      </form>
    </dialog>
  );
}
