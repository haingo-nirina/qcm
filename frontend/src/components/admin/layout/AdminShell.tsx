"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useEffectEvent, useMemo, useRef, useState, type ReactNode } from "react";
import { useToast } from "@/components/admin/ui/Toaster";
import { accueilPour, peutAcceder } from "@/lib/admin-rubriques";
import { useDonnees } from "@/lib/useDonnees";
import { deconnexionAdmin, getSessionAdmin } from "@/services/admin-auth";
import { abonnerChangements } from "@/services/evenements";
import { getCompteurs } from "@/services/tableau-de-bord";
import type { SessionAdmin } from "@/types";
import { AdminSessionContext, type AdminSessionValue } from "./AdminSession";
import { AdminSidebar } from "./AdminSidebar";
import { EcranChargement } from "./EcranChargement";

/**
 * Garde d'authentification + habillage du back-office (menu latéral bleu nuit et zone de contenu).
 * Sans session : redirection vers /admin/connexion (avec retour à la page demandée).
 * Rubrique non autorisée pour le rôle : retour à l'accueil du rôle (tableau de bord, ou Dossiers).
 */
export function AdminShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const toast = useToast();
  // undefined : vérification en cours ; null : non connecté ; Error : API injoignable / limite atteinte
  const [session, setSession] = useState<SessionAdmin | null | Error>();
  const [essai, setEssai] = useState(0);
  const admin = session instanceof Error ? undefined : session?.administrateur;
  const autorise = admin ? peutAcceder(admin.role, pathname) : false;
  const refusSignale = useRef<string | null>(null);

  const versConnexion = useEffectEvent(() => {
    router.replace(`/admin/connexion?suivant=${encodeURIComponent(pathname)}`);
  });

  /*
   * La session est relue à CHAQUE affichage de l'habillage, et la redirection vers la connexion
   * ne se décide que sur cette réponse fraîche. Avec cacheComponents, Next.js garde les pages
   * quittées en mémoire (<Activity>) et les réaffiche avec leur ancien état : se fier à l'état
   * mémorisé (« non connecté ») renvoyait vers la connexion juste après s'être connecté, puis
   * LoginForm renvoyait ici… boucle sans fin (et 429 de l'API).
   */
  useEffect(() => {
    let actif = true;
    const verifier = () => {
      getSessionAdmin().then(
        (s) => {
          if (!actif) return;
          setSession(s);
          if (!s) versConnexion();
        },
        // Erreur autre que 401 : on ne renvoie PAS vers la connexion (qui relirait la session)
        (e: unknown) => actif && setSession(e instanceof Error ? e : new Error(String(e))),
      );
    };
    verifier();
    const desabonner = abonnerChangements(verifier);
    return () => {
      actif = false;
      desabonner();
    };
  }, [essai]);

  useEffect(() => {
    if (!admin || autorise) return;
    const accueil = accueilPour(admin.role);
    // L'accueil « /admin » d'un rôle sans tableau de bord (commercial…) mène à sa rubrique, sans message
    if (pathname !== "/admin" && refusSignale.current !== pathname) {
      refusSignale.current = pathname;
      toast.erreur("Cette rubrique n’est pas accessible avec votre rôle.");
    }
    router.replace(accueil);
  }, [admin, autorise, pathname, router, toast]);

  if (session instanceof Error) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-[#F4F6FB] px-4 text-center" role="alert">
        <p className="m-0 max-w-[420px] font-semibold text-[#5A6987]">{session.message}</p>
        <button
          type="button"
          className="min-h-11 cursor-pointer rounded-xl border-0 bg-[#0A2463] px-5 font-semibold text-white hover:bg-[#1E56C8]"
          onClick={() => {
            setSession(undefined);
            setEssai((n) => n + 1);
          }}
        >
          Réessayer
        </button>
      </div>
    );
  }
  if (!admin || !autorise) {
    return <EcranChargement message={admin && !autorise ? "Redirection…" : undefined} />;
  }
  return <ShellConnecte admin={admin}>{children}</ShellConnecte>;
}

function ShellConnecte({ admin, children }: { admin: AdminSessionValue["admin"]; children: ReactNode }) {
  const toast = useToast();
  // Compteurs de modération : seulement pour les rôles qui ont le tableau de bord
  const avecCompteurs = peutAcceder(admin.role, "/admin");
  const { donnees: compteurs } = useDonnees(`compteurs:${avecCompteurs}`, () => (avecCompteurs ? getCompteurs() : Promise.resolve(undefined)));

  const value = useMemo<AdminSessionValue>(
    () => ({
      admin,
      compteurs,
      deconnecter: async () => {
        try {
          await deconnexionAdmin();
        } catch {
          toast.erreur("La déconnexion a échoué. Réessayez.");
          return;
        }
        /*
         * Rechargement COMPLET (et non router.replace) : avec cacheComponents, Next.js garde en mémoire
         * les pages quittées avec leur état (session, données, formulaire de connexion resté sur
         * « Connexion… »). Le compte suivant retrouvait cet état figé : chargement sans fin.
         * Le rechargement vide toute la mémoire du compte précédent.
         */
        window.location.replace("/admin/connexion?deconnecte=1");
      },
    }),
    [admin, compteurs, toast],
  );

  return (
    <AdminSessionContext.Provider value={value}>
      <div className="lg:flex">
        <AdminSidebar />
        <main id="contenu" tabIndex={-1} className="flex min-w-0 flex-1 flex-col gap-[22px] px-4 pb-12 pt-5 outline-none sm:px-8 sm:pt-7">
          {children}
        </main>
      </div>
    </AdminSessionContext.Provider>
  );
}
