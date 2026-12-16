"use client";

import { useId, useRef, useState, type FormEvent } from "react";
import { useLangue } from "@/i18n/client";
import { sAbonner } from "@/services/abonnes";

type Etat = { type: "repos" } | { type: "envoi" } | { type: "ok" } | { type: "erreur"; message: string };

type Props = {
  titre?: string;
  description?: string;
  /** « sombre » : pied de page (fond navy) ; « clair » : encart sur fond blanc. */
  theme?: "sombre" | "clair";
  className?: string;
};

/**
 * Inscription aux nouveautés (nouvelles publications et nouveaux départs groupage).
 * Utilisé dans le pied de page et sous le tableau des départs groupage.
 */
export function NewsletterForm({
  titre,
  description,
  theme = "sombre",
  className = "max-w-[380px]",
}: Props) {
  const { t } = useLangue();
  const n = t.newsletter;
  const clair = theme === "clair";
  const id = useId();
  const [email, setEmail] = useState("");
  const [etat, setEtat] = useState<Etat>({ type: "repos" });
  const champRef = useRef<HTMLInputElement>(null);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setEtat({ type: "envoi" });
    try {
      await sAbonner(email);
      setEtat({ type: "ok" });
      setEmail("");
    } catch (err) {
      setEtat({ type: "erreur", message: err instanceof Error ? err.message : n.erreur });
      champRef.current?.focus();
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate className={`flex w-full flex-col gap-2.5 ${className}`} aria-labelledby={`${id}-titre`}>
      <strong id={`${id}-titre`} className={clair ? "font-display text-lg text-navy" : "text-white"}>
        {titre ?? n.titre}
      </strong>
      <p className={`m-0 text-sm leading-[1.6] ${clair ? "text-muted" : ""}`}>{description ?? n.description}</p>
      <div className="flex flex-col gap-2 min-[420px]:flex-row">
        <label htmlFor={`${id}-email`} className="sr-only">
          {n.email}
        </label>
        <input
          ref={champRef}
          id={`${id}-email`}
          type="email"
          name="email"
          autoComplete="email"
          inputMode="email"
          required
          maxLength={254}
          placeholder={n.placeholder}
          className="field !min-h-11 !py-2.5 min-w-0 flex-1"
          value={email}
          aria-invalid={etat.type === "erreur" ? true : undefined}
          aria-describedby={`${id}-etat`}
          onChange={(e) => {
            setEmail(e.target.value);
            if (etat.type === "erreur" || etat.type === "ok") setEtat({ type: "repos" });
          }}
        />
        <button type="submit" className="btn btn-o btn-sm shrink-0" disabled={etat.type === "envoi"}>
          {etat.type === "envoi" ? n.envoi : n.sAbonner}
        </button>
      </div>
      <p id={`${id}-etat`} role="status" aria-live="polite" className="m-0 min-h-5 text-sm">
        {etat.type === "ok" && <span className={clair ? "text-[#1a7f3c]" : "text-[#8EE3A8]"}>{n.merci}</span>}
        {etat.type === "erreur" && <span className={clair ? "text-orange-text" : "text-orange-light"}>{etat.message}</span>}
      </p>
    </form>
  );
}
