import type { Metadata } from "next";
import { Suspense } from "react";
import { FormActivation } from "@/components/espace-client/FormActivation";
import { PageEspaceClient } from "@/components/espace-client/PageEspaceClient";

export const metadata: Metadata = {
  title: "Créez votre mot de passe",
  description: "Terminez la configuration de votre espace client Quick Cargo Madagascar.",
  robots: { index: false },
};

/** Lien de l'e-mail d'invitation : compte ouvert par notre équipe commerciale avec le premier dossier. */
export default function ActiverPage() {
  return (
    <PageEspaceClient crumb="Créez votre mot de passe" title="Espace client" intro="Terminez la configuration de votre compte.">
      <Suspense>
        <FormActivation />
      </Suspense>
    </PageEspaceClient>
  );
}
