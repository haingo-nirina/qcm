import type { Metadata } from "next";
import { MonProfil } from "@/components/admin/profil/MonProfil";

/** Page affichée après vérification de la session (voir layout.tsx). */
export const instant = false;

export const metadata: Metadata = { title: "Mon profil" };

export default function ProfilPage() {
  return <MonProfil />;
}
