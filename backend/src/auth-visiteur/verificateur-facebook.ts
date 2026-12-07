import { createHmac } from 'node:crypto';
import { Injectable, Logger, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

/** Version de l'API Graph de Meta (chaque version est maintenue environ deux ans). */
const GRAPH = 'https://graph.facebook.com/v27.0';
const DELAI_MS = 8_000;

export interface IdentiteFacebook {
  /** Identifiant Facebook de la personne, propre à NOTRE application (app-scoped ID) */
  id: string;
  /** Absent pour les comptes Facebook créés avec un numéro de téléphone, ou si la personne refuse de le partager */
  email: string | null;
  nom: string;
  photo_url: string | null;
}

interface DebugToken {
  data?: { is_valid?: boolean; app_id?: string; user_id?: string };
}

interface ProfilFacebook {
  id?: string;
  name?: string;
  email?: string;
  picture?: { data?: { url?: string; is_silhouette?: boolean } };
}

const ECHEC = 'La connexion Facebook a échoué. Réessayez.';

/**
 * Vérifie le jeton d'accès renvoyé par « Continuer avec Facebook » :
 * 1. auprès de Meta (debug_token), qu'il est valide ET émis pour NOTRE application
 *    (un jeton obtenu par un autre site est refusé) ;
 * 2. lit le profil (nom, e-mail, photo) avec appsecret_proof, qui prouve que l'appel vient
 *    bien de notre serveur.
 */
@Injectable()
export class VerificateurFacebook {
  private readonly logger = new Logger(VerificateurFacebook.name);
  private readonly appId: string | undefined;
  private readonly secret: string | undefined;

  constructor(config: ConfigService) {
    this.appId = config.get<string>('FACEBOOK_APP_ID');
    this.secret = config.get<string>('FACEBOOK_APP_SECRET');
  }

  async verifier(jeton: string): Promise<IdentiteFacebook> {
    if (!this.appId || !this.secret) {
      throw new UnauthorizedException('La connexion Facebook n’est pas configurée.');
    }

    const controle = await this.appel<DebugToken>('/debug_token', {
      input_token: jeton,
      access_token: `${this.appId}|${this.secret}`,
    });
    const d = controle.data;
    if (!d?.is_valid || d.app_id !== this.appId || !d.user_id) throw new UnauthorizedException(ECHEC);

    const p = await this.appel<ProfilFacebook>('/me', {
      fields: 'id,name,email,picture.width(200).height(200)',
      access_token: jeton,
      appsecret_proof: createHmac('sha256', this.secret).update(jeton).digest('hex'),
    });
    if (!p.id || p.id !== d.user_id) throw new UnauthorizedException(ECHEC);

    const photo = p.picture?.data;
    return {
      id: p.id,
      email: p.email ? p.email.trim().toLowerCase() : null,
      nom: (p.name?.trim() || 'Utilisateur Facebook').slice(0, 120),
      photo_url: photo?.url && !photo.is_silhouette ? photo.url : null,
    };
  }

  private async appel<T>(chemin: string, params: Record<string, string>): Promise<T> {
    try {
      const r = await fetch(`${GRAPH}${chemin}?${new URLSearchParams(params).toString()}`, {
        signal: AbortSignal.timeout(DELAI_MS),
      });
      if (!r.ok) {
        this.logger.warn(`API Graph ${chemin} : HTTP ${r.status}`);
        throw new UnauthorizedException(ECHEC);
      }
      return (await r.json()) as T;
    } catch (e) {
      if (e instanceof UnauthorizedException) throw e;
      this.logger.warn(`API Graph ${chemin} injoignable : ${String(e)}`);
      throw new UnauthorizedException('Facebook ne répond pas. Réessayez dans un instant.');
    }
  }
}
