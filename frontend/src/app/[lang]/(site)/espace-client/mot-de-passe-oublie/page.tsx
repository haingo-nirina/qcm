import type { Metadata } from "next";
import { FormMotDePasseOublie } from "@/components/espace-client/FormMotDePasseOublie";
import { PageEspaceClient } from "@/components/espace-client/PageEspaceClient";

export const metadata: Metadata = {
  title: "Mot de passe oublié",
  description: "Choisissez un nouveau mot de passe pour votre espace client Quick Cargo Madagascar.",
  robots: { index: false },
};

export default function MotDePasseOubliePage() {
  return (
    <PageEspaceClient crumb="Mot de passe oublié" title="Mot de passe oublié" intro="Recevez un code par e-mail pour choisir un nouveau mot de passe.">
      <FormMotDePasseOublie />
    </PageEspaceClient>
  );
}
