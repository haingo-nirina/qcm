import type { Metadata } from "next";
import { ColisGestion } from "@/components/admin/colis/ColisGestion";

/** Page affichée après vérification de la session (voir layout.tsx). */
export const instant = false;

export const metadata: Metadata = { title: "Colis clients" };

export default function ColisAdminPage() {
  return <ColisGestion />;
}
