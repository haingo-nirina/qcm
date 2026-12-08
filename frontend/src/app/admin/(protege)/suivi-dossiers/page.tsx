import type { Metadata } from "next";
import { SuiviDossiers } from "@/components/admin/dossiers/SuiviDossiers";

/** Page affichée après vérification de la session (voir layout.tsx). */
export const instant = false;

export const metadata: Metadata = { title: "Suivi des dossiers" };

export default function SuiviDossiersPage() {
  return <SuiviDossiers />;
}
