/**
 * Chargement du SDK JavaScript de Facebook (bouton « Continuer avec Facebook »).
 * https://developers.facebook.com/docs/facebook-login/web
 */

export const FACEBOOK_APP_ID = process.env.NEXT_PUBLIC_FACEBOOK_APP_ID ?? "";
/** Même version de l'API Graph que le backend (verificateur-facebook.ts). */
const VERSION = "v27.0";

interface ReponseConnexion {
  status: "connected" | "not_authorized" | "unknown";
  authResponse?: { accessToken: string } | null;
}

interface SdkFacebook {
  init(options: { appId: string; version: string; cookie?: boolean; xfbml?: boolean }): void;
  login(rappel: (r: ReponseConnexion) => void, options: { scope: string }): void;
}

declare global {
  interface Window {
    FB?: SdkFacebook;
    fbAsyncInit?: () => void;
  }
}

let chargement: Promise<SdkFacebook> | null = null;

/** Charge et initialise le SDK une seule fois (à l'ouverture de la fenêtre de connexion). */
export function chargerFacebook(): Promise<SdkFacebook> {
  if (window.FB) return Promise.resolve(window.FB);
  chargement ??= new Promise((resolve, reject) => {
    window.fbAsyncInit = () => {
      if (!window.FB) return reject(new Error("Facebook indisponible"));
      window.FB.init({ appId: FACEBOOK_APP_ID, version: VERSION, cookie: false, xfbml: false });
      resolve(window.FB);
    };
    const script = document.createElement("script");
    script.src = "https://connect.facebook.net/fr_FR/sdk.js";
    script.async = true;
    script.crossOrigin = "anonymous";
    script.onerror = () => {
      chargement = null;
      reject(new Error("Impossible de charger la connexion Facebook. Vérifiez votre connexion."));
    };
    document.head.appendChild(script);
  });
  return chargement;
}

/**
 * Ouvre la fenêtre Facebook et renvoie le jeton d'accès, ou null si la personne annule.
 * À appeler directement dans le clic (SDK déjà chargé) : sinon le navigateur bloque la fenêtre.
 */
export function connecterFacebook(fb: SdkFacebook): Promise<string | null> {
  return new Promise((resolve) => {
    fb.login((r) => resolve(r.status === "connected" && r.authResponse ? r.authResponse.accessToken : null), {
      scope: "public_profile,email",
    });
  });
}
