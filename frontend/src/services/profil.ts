import type { Administrateur } from "@/types";
import { api } from "./api";
import { signalerChangement } from "./evenements";

/* « Mon profil » du back-office : ouvert à tous les rôles, chacun ne modifie que son propre compte. */

/** API : PATCH /api/admin/profil  { nom } */
export async function modifierMonNom(nom: string): Promise<Administrateur> {
  const a = await api.patch<Administrateur>("/admin/profil", { nom: nom.trim() });
  // Le menu latéral relit la session et affiche le nouveau nom
  signalerChangement();
  return a;
}

/**
 * Les autres sessions du compte sont fermées ; celle-ci reste ouverte.
 * API : POST /api/admin/profil/mot-de-passe  { mot_de_passe_actuel, nouveau_mot_de_passe }
 */
export async function changerMonMotDePasse(actuel: string, nouveau: string): Promise<void> {
  await api.post("/admin/profil/mot-de-passe", { mot_de_passe_actuel: actuel, nouveau_mot_de_passe: nouveau });
}
