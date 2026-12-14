import type { Metadata } from "next";
import { Suspense } from "react";
import { FormConnexion } from "@/components/espace-client/FormConnexion";
import { PageEspaceClient } from "@/components/espace-client/PageEspaceClient";

export const metadata: Metadata = {
  title: "Connexion à l’espace client",
  description: "Connectez-vous pour retrouver votre shipping mark et suivre vos colis.",
  alternates: { canonical: "/espace-client/connexion" },
};

export default function ConnexionPage() {
  return (
    <PageEspaceClient crumb="Connexion" title="Espace client" intro="Retrouvez votre shipping mark et le suivi de vos colis.">
      <Suspense>
        <FormConnexion />
      </Suspense>
    </PageEspaceClient>
  );
}
