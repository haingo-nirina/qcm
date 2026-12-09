import type { Metadata } from "next";
import { ClientsListe } from "@/components/admin/clients/ClientsListe";

/** Page affichée après vérification de la session (voir layout.tsx). */
export const instant = false;

export const metadata: Metadata = { title: "Clients" };

export default function ClientsPage() {
  return <ClientsListe />;
}
