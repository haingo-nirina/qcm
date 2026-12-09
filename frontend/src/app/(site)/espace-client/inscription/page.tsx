import type { Metadata } from "next";
import { Suspense } from "react";
import { FormInscription } from "@/components/espace-client/FormInscription";
import { PageEspaceClient } from "@/components/espace-client/PageEspaceClient";

export const metadata: Metadata = {
  title: "Créer un compte client",
  description: "Inscrivez-vous pour recevoir votre shipping mark et suivre vos colis Quick Cargo Madagascar.",
  alternates: { canonical: "/espace-client/inscription" },
};

export default function InscriptionPage() {
  return (
    <PageEspaceClient
      crumb="Inscription"
      title="Créer un compte client"
      intro="Créez votre compte : notre équipe vous attribue votre shipping mark, puis suivez vos colis de l’entrepôt jusqu’à Madagascar."
    >
      {/* useSearchParams (?retour=) : rendu dans le navigateur, le reste de la page est prérendu */}
      <Suspense>
        <FormInscription />
      </Suspense>
    </PageEspaceClient>
  );
}
