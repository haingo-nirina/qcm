"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { deconnexion, getSession } from "@/services/auth";
import { URL_ETIQUETTE } from "@/services/compte-client";
import type { Session } from "@/types";
import { MesColis } from "./MesColis";
import { Erreur, ShippingMark } from "./ui";

/** Accueil de l'espace client : shipping mark, informations du compte et suivi des colis. */
export function TableauDeBord() {
  const router = useRouter();
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [erreur, setErreur] = useState<string | null>(null);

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
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="m-0 text-[26px] text-navy">Bonjour {u.prenom ?? u.nom}</h2>
          <p className="m-0 mt-1 text-sm text-subtle">
            {[u.societe, u.email, u.telephone_whatsapp].filter(Boolean).join(" · ")}
          </p>
        </div>
        <button type="button" className="btn btn-sm btn-l" onClick={seDeconnecter}>
          Se déconnecter
        </button>
      </div>

      <section aria-labelledby="titre-shipping-mark" className="flex flex-col items-center gap-4 rounded-3xl bg-page px-5 py-7 text-center">
        <h3 id="titre-shipping-mark" className="m-0 text-lg text-navy">
          Votre shipping mark
        </h3>
        {u.shipping_mark ? (
          <>
            <ShippingMark valeur={u.shipping_mark} />
            <p className="m-0 max-w-[560px] text-sm text-subtle">
              Inscrivez-le sur <strong className="text-navy">chacun de vos cartons</strong> avant l’envoi à notre
              entrepôt. Il est valable pour toutes les origines : Chine, Dubaï, Indonésie et Inde.
            </p>
            <a href={URL_ETIQUETTE} className="btn btn-n btn-sm">
              Télécharger l’étiquette PDF (FR / EN)
            </a>
            <p className="m-0 max-w-[560px] text-xs text-subtle">
              À envoyer à vos fournisseurs : elle explique en français et en anglais comment marquer les cartons, avec
              six étiquettes prêtes à découper.
            </p>
          </>
        ) : (
          <>
            <p className="m-0 max-w-[520px] text-sm text-subtle">
              Vous êtes connecté avec Google. Pour obtenir votre shipping mark et suivre vos colis, créez votre compte
              client avec la même adresse e-mail.
            </p>
            <Link href="/espace-client/inscription" className="btn btn-n btn-sm">
              Créer mon compte client
            </Link>
          </>
        )}
      </section>

      {u.shipping_mark && <MesColis shippingMark={u.shipping_mark} />}
    </div>
  );
}
