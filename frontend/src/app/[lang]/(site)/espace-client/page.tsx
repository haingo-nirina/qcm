import type { Metadata } from "next";
import { PageEspaceClient } from "@/components/espace-client/PageEspaceClient";
import { TableauDeBord } from "@/components/espace-client/TableauDeBord";

export const metadata: Metadata = {
  title: "Espace client",
  description: "Votre shipping mark et le suivi de vos colis Quick Cargo Madagascar.",
  robots: { index: false },
};

export default function EspaceClientPage() {
  return (
    <PageEspaceClient crumb="Espace client" title="Mon espace client" intro="Votre shipping mark et le suivi de vos colis." large>
      <TableauDeBord />
    </PageEspaceClient>
  );
}
