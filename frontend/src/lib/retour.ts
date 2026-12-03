/**
 * Page où revenir après connexion (paramètre ?retour=). Seuls les chemins internes sont acceptés,
 * pour qu'un lien piégé ne puisse pas renvoyer le client vers un autre site.
 */
export function cheminRetour(valeur: string | null | undefined, defaut = "/espace-client"): string {
  if (!valeur || !valeur.startsWith("/") || valeur.startsWith("//") || valeur.includes("\\")) return defaut;
  return valeur;
}

/** Ajoute ?retour=… à un lien de l'espace client, s'il y a une page où revenir. */
export function avecRetour(chemin: string, retour: string | null | undefined): string {
  const r = cheminRetour(retour, "");
  return r ? `${chemin}?retour=${encodeURIComponent(r)}` : chemin;
}
