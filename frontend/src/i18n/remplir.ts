/** Remplace les {variables} d'un texte traduit : remplir("Devis pour {pays}", { pays: "Chine" }) → "Devis pour Chine". */
export function remplir(modele: string, valeurs: Record<string, string>): string {
  return modele.replace(/\{(\w+)\}/g, (tout, cle: string) => valeurs[cle] ?? tout);
}
