"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { deconnexion, getSession } from "@/services/auth";
import { getMesDossiers } from "@/services/dossiers";
import type { Dossier, Session } from "@/types";
import { AccueilSansColis, BarreShippingMark, delai } from "./BlocsShippingMark";
import { MesDossiers, ResumeDossiers } from "./MesDossiers";
import { Erreur } from "./ui";

/**
 * Accueil de l'espace client. Avec des dossiers : en-tête avec l'encart shipping mark, résumé chiffré, tableau des dossiers.
 * Sans dossier : grand shipping mark et les 3 étapes pour démarrer.
 * Les blocs apparaissent l'un après l'autre pour un accueil en douceur.
 */
export function TableauDeBord() {
  const router = useRouter();
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [dossiers, setDossiers] = useState<Dossier[] | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [erreurDossiers, setErreurDossiers] = useState<string | null>(null);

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
    // Tous les dossiers d'un coup : le résumé et les filtres (affichés à partir de 4 dossiers) portent sur l'ensemble.
    getMesDossiers()
      .then((c) => actif && setDossiers(c))
      .catch((e: unknown) => actif && setErreurDossiers(e instanceof Error ? e.message : "Impossible de charger vos dossiers."));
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
  const enTete = (
    <div>
      <h2 className="m-0 text-[26px] text-navy">Bonjour {u.prenom ?? u.nom}</h2>
      <p className="m-0 mt-1 text-sm text-subtle">{[u.societe, u.email, u.telephone_whatsapp].filter(Boolean).join(" · ")}</p>
      <button type="button" className="mt-3 cursor-pointer border-0 bg-transparent p-0 text-[13px] text-subtle underline hover:text-navy" onClick={seDeconnecter}>
        Se déconnecter
      </button>
    </div>
  );

  return (
    <div className="flex flex-col gap-6">
      {u.shipping_mark && dossiers && dossiers.length > 0 ? (
        <div className="pop flex flex-wrap items-start justify-between gap-4">
          {enTete}
          <BarreShippingMark valeur={u.shipping_mark} />
        </div>
      ) : (
        <div className="pop">{enTete}</div>
      )}

      {!u.shipping_mark ? (
        session.compte_client ? (
          <section className="pop flex flex-col items-center gap-4 rounded-3xl bg-white px-5 py-7 text-center" style={delai(80)}>
            <h3 className="m-0 text-lg text-navy">Votre shipping mark arrive bientôt</h3>
            <p className="m-0 max-w-[520px] text-sm text-subtle">
              Notre équipe commerciale va vous attribuer votre shipping mark : vous le recevrez par e-mail et il
              s’affichera ici. N’envoyez pas de cartons à notre entrepôt avant de l’avoir reçu.
            </p>
          </section>
        ) : (
          <section className="pop flex flex-col items-center gap-4 rounded-3xl bg-white px-5 py-7 text-center" style={delai(80)}>
            <h3 className="m-0 text-lg text-navy">Votre shipping mark</h3>
            <p className="m-0 max-w-[520px] text-sm text-subtle">
              Vous êtes connecté avec Google. Votre compte client (shipping mark et suivi de vos dossiers) est créé par
              notre équipe commerciale à l’ouverture de votre premier dossier : vous recevrez alors un e-mail pour créer
              votre mot de passe.
            </p>
            <Link href="/contact" className="btn btn-n btn-sm">
              Contacter notre équipe
            </Link>
          </section>
        )
      ) : erreurDossiers ? (
        <Erreur>{erreurDossiers}</Erreur>
      ) : !dossiers ? (
        <div role="status" aria-label="Chargement de vos dossiers…" className="flex flex-col gap-4">
          <div className="squelette h-14 rounded-2xl" />
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <div className="squelette h-[76px] rounded-2xl" />
            <div className="squelette h-[76px] rounded-2xl" />
            <div className="squelette h-[76px] rounded-2xl" />
            <div className="squelette h-[76px] rounded-2xl" />
          </div>
          <div className="squelette h-48 rounded-3xl" />
        </div>
      ) : dossiers.length === 0 ? (
        <AccueilSansColis valeur={u.shipping_mark} />
      ) : (
        <>
          <ResumeDossiers dossiers={dossiers} />
          <MesDossiers dossiers={dossiers} />
        </>
      )}
    </div>
  );
}
