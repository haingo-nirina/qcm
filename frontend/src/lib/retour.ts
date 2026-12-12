/**
 * Page où revenir après connexion (paramètre ?retour=). Seuls les chemins internes sont acceptés,
 * pour qu'un lien piégé ne puisse pas renvoyer le client vers un autre site.
 */
export function cheminRetour(valeur: string | null | undefined, defaut = "/espace-client"): string {
  if (!valeur || !valeur.startsWith("/") || valeur.startsWith("//") || valeur.includes("\\")) return defaut;
  return valeur;
}
