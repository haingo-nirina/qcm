import { notFound } from "next/navigation";
import { lang } from "next/root-params";
import { estLangue, type Langue } from "./config";
import type { Dictionnaire } from "./types";
import en from "./dictionnaires/en.json";
import fr from "./dictionnaires/fr.json";

/** Un dictionnaire par langue. Le typage signale toute clé manquante dans en.json. */
const dictionnaires: Record<Langue, Dictionnaire> = { fr, en };

/** Langue de la page en cours (composants serveur uniquement). */
export async function getLangue(): Promise<Langue> {
  const l = await lang();
  if (!l || !estLangue(l)) notFound();
  return l;
}

/** Textes d'interface de la page en cours (composants serveur uniquement). */
export async function getDictionnaire(): Promise<Dictionnaire> {
  return dictionnaires[await getLangue()];
}

/** Langue + dictionnaire en un seul appel. */
export async function getTraductions(): Promise<{ lang: Langue; t: Dictionnaire }> {
  const l = await getLangue();
  return { lang: l, t: dictionnaires[l] };
}

export function dictionnaire(l: Langue): Dictionnaire {
  return dictionnaires[l];
}
