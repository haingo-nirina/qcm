import type { Metadata } from "next";
import { DossiersGestion } from "@/components/admin/dossiers/DossiersGestion";

/** Page affichée après vérification de la session (voir layout.tsx). */
export const instant = false;

export const metadata: Metadata = { title: "Dossiers clients" };

export default function DossiersAdminPage() {
  return <DossiersGestion />;
}
