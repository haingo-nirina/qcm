"use client";

import { createContext, useContext, type ReactNode } from "react";
import type { Langue } from "./config";
import type { Dictionnaire } from "./types";

const LangueContext = createContext<{ lang: Langue; t: Dictionnaire } | null>(null);

/** Transmet la langue et son dictionnaire aux composants client (posé dans app/[lang]/layout.tsx). */
export function LangueProvider({
  lang,
  dictionnaire,
  children,
}: {
  lang: Langue;
  dictionnaire: Dictionnaire;
  children: ReactNode;
}) {
  return <LangueContext.Provider value={{ lang, t: dictionnaire }}>{children}</LangueContext.Provider>;
}

/** Langue et textes d'interface dans un composant client : const { lang, t } = useLangue(); */
export function useLangue() {
  const valeur = useContext(LangueContext);
  if (!valeur) throw new Error("useLangue() doit être utilisé sous <LangueProvider> (site public).");
  return valeur;
}
