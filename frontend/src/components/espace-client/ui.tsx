"use client";

import { useEffect, useState, type ReactNode } from "react";
import { Icon } from "@/components/ui/Icon";

export const labelCls = "flex flex-col gap-2 text-sm font-semibold text-body";
export const lienCls = "cursor-pointer border-0 bg-transparent p-0 font-semibold text-navy underline";

export function Erreur({ children }: { children: ReactNode }) {
  if (!children) return null;
  return (
    <p role="alert" className="m-0 rounded-xl bg-[#FEF3F2] px-4 py-3 text-sm text-[#B42318]">
      {children}
    </p>
  );
}

/** Champ du code à 8 chiffres (le téléphone propose le code reçu grâce à autocomplete="one-time-code"). */
export function ChampCode({ id, valeur, onChange }: { id: string; valeur: string; onChange: (v: string) => void }) {
  return (
    <label className={labelCls} htmlFor={id}>
      Code reçu par e-mail
      <input
        id={id}
        className="field text-center text-[26px] font-bold tracking-[.35em]"
        inputMode="numeric"
        autoComplete="one-time-code"
        pattern="\d{8}"
        maxLength={8}
        placeholder="••••••••"
        required
        autoFocus
        value={valeur}
        onChange={(e) => onChange(e.target.value.replace(/\D/g, "").slice(0, 8))}
      />
    </label>
  );
}

/** « Renvoyer le code » : disponible une minute après le dernier envoi (même délai que l'API). */
export function BoutonRenvoyer({ envoyeLe, onRenvoyer }: { envoyeLe: number; onRenvoyer: () => Promise<void> }) {
  const [maintenant, setMaintenant] = useState(() => Date.now());
  const [enCours, setEnCours] = useState(false);
  const restant = Math.max(0, Math.ceil((envoyeLe + 60_000 - maintenant) / 1000));

  useEffect(() => {
    if (restant === 0) return;
    const t = setInterval(() => setMaintenant(Date.now()), 1000);
    return () => clearInterval(t);
  }, [restant]);

  async function renvoyer() {
    setEnCours(true);
    try {
      await onRenvoyer();
    } finally {
      setEnCours(false);
      setMaintenant(Date.now());
    }
  }

  return (
    <button type="button" className={`${lienCls} disabled:cursor-default disabled:text-subtle disabled:no-underline`} disabled={restant > 0 || enCours} onClick={renvoyer}>
      {enCours ? "Envoi…" : restant > 0 ? `Renvoyer le code (${restant} s)` : "Renvoyer le code"}
    </button>
  );
}

/** Shipping mark en grand, avec un bouton pour le copier. */
export function ShippingMark({ valeur }: { valeur: string }) {
  const [copie, setCopie] = useState(false);

  async function copier() {
    try {
      await navigator.clipboard.writeText(valeur);
      setCopie(true);
      setTimeout(() => setCopie(false), 2000);
    } catch {
      /* presse-papiers refusé : le client peut le recopier */
    }
  }

  return (
    <div className="flex flex-wrap items-center justify-center gap-3">
      <span className="rounded-2xl border-2 border-dashed border-orange px-5 py-3 font-mono text-[24px] font-bold tracking-[.06em] text-navy sm:text-[28px]">
        {valeur}
      </span>
      <button type="button" onClick={copier} className="btn btn-sm btn-l" aria-live="polite">
        <Icon name={copie ? "check" : "copier"} size={18} />
        {copie ? "Copié" : "Copier"}
      </button>
    </div>
  );
}
