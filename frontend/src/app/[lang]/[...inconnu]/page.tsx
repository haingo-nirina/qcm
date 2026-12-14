import { notFound } from "next/navigation";

/** Toute URL sans page correspondante affiche la page « introuvable » du site (avec la langue). */
export default function PageInconnue() {
  notFound();
}
