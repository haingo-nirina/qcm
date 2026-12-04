"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { deconnexion, getSession } from "@/services/auth";
import { getMesColis } from "@/services/colis";
import type { Colis, Session } from "@/types";
import { AccueilSansColis, BarreShippingMark, delai } from "./BlocsShippingMark";
import { MesColis, ResumeColis } from "./MesColis";
import { Erreur } from "./ui";

/**
 * Accueil de l'espace client. Avec des colis : barre shipping mark compacte, résumé chiffré, liste.
 * Sans colis : grand shipping mark et les 3 étapes pour démarrer.
 * Les blocs apparaissent l'un après l'autre pour un accueil en douceur.
 */
export function TableauDeBord() {
  const router = useRouter();
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [colis, setColis] = useState<Colis[] | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [erreurColis, setErreurColis] = useState<string | null>(null);

  useEffect(() => {
    let actif = true;
    getSession()
      .then((s) => {
        if (!actif) return;
        if (!s) router.replace("/espace-client/connexion");
        else setSession(s);
      })
      .catch((e: unknown) => actif && setErreur(e instanceof Error ? e.message : "Impossible de charger votre compte."));
    return () => {
      actif = false;
    };
  }, [router]);

  const mark = session?.utilisateur.shipping_mark;
  useEffect(() => {
    if (!mark) return;
    let actif = true;
    // Tous les colis d'un coup : le résumé et les filtres (affichés à partir de 4 colis) portent sur l'ensemble.
    getMesColis()
      .then((c) => actif && setColis(c))
      .catch((e: unknown) => actif && setErreurColis(e instanceof Error ? e.message : "Impossible de charger vos colis."));
    return () => {
      actif = false;
    };
  }, [mark]);

  async function seDeconnecter() {
    await deconnexion().catch(() => {});
    router.push("/");
  }

  if (erreur) return <Erreur>{erreur}</Erreur>;
  if (!session) {
    return (
      <p role="status" className="m-0 py-10 text-center text-subtle">
        Chargement de votre espace…
      </p>
    );
  }

  const u = session.utilisateur;
  return (
    <div className="flex flex-col gap-6 sm:gap-8">
      <div className="pop flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="m-0 text-[26px] text-navy">
            Bonjour {u.prenom ?? u.nom}{" "}
            <span aria-hidden="true" className="ec-coucou">
              👋
            </span>
          </h2>
          <p className="m-0 mt-1 text-sm text-subtle">
            {[u.societe, u.email, u.telephone_whatsapp].filter(Boolean).join(" · ")}
          </p>
        </div>
        <button type="button" className="btn btn-sm btn-l" onClick={seDeconnecter}>
          Se déconnecter
        </button>
      </div>

      {!u.shipping_mark ? (
        <section className="pop flex flex-col items-center gap-4 rounded-3xl bg-page px-5 py-7 text-center" style={delai(80)}>
          <h3 className="m-0 text-lg text-navy">Votre shipping mark</h3>
          <p className="m-0 max-w-[520px] text-sm text-subtle">
            Vous êtes connecté avec Google. Pour obtenir votre shipping mark et suivre vos colis, créez votre compte client
            avec la même adresse e-mail.
          </p>
          <Link href="/espace-client/inscription" className="btn btn-n btn-sm">
            Créer mon compte client
          </Link>
        </section>
      ) : erreurColis ? (
        <Erreur>{erreurColis}</Erreur>
      ) : !colis ? (
        <div role="status" aria-label="Chargement de vos colis…" className="flex flex-col gap-4">
          <div className="squelette h-14 rounded-2xl" />
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="squelette h-[76px] rounded-2xl" />
            <div className="squelette h-[76px] rounded-2xl" />
            <div className="squelette h-[76px] rounded-2xl" />
          </div>
          <div className="squelette h-48 rounded-3xl" />
        </div>
      ) : colis.length === 0 ? (
        <AccueilSansColis valeur={u.shipping_mark} />
      ) : (
        <>
          <BarreShippingMark valeur={u.shipping_mark} />
          <ResumeColis colis={colis} />
          <MesColis colis={colis} />
        </>
      )}
    </div>
  );
}
