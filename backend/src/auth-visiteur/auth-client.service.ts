import { createHash, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';
import {
  BadRequestException,
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { Mailer } from '@nestjs/mail';
import * as argon2 from 'argon2';
import type { ObjetCodeOtp } from '../generated/prisma/client.js';
import { hacherMotDePasse } from '../auth-admin/auth-admin.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { ActivationDto, ConnexionClientDto, ReinitialisationDto } from './auth-client.dto.js';
import { mailCode } from './auth-client.mails.js';
import { AuthVisiteurService, SessionVisiteur } from './auth-visiteur.service.js';
import { jetonValide } from './invitation.js';

/** Code OTP : 8 chiffres */
export const LONGUEUR_CODE = 8;
export const DUREE_CODE_MIN = 10;
const DUREE_CODE_MS = DUREE_CODE_MIN * 60_000;
/** Délai minimal entre deux envois de code à la même adresse */
const DELAI_RENVOI_MS = 60_000;
/** Codes faux acceptés avant d'invalider le code */
export const MAX_TENTATIVES = 5;

const MESSAGE_IDENTIFIANTS = 'E-mail ou mot de passe incorrect.';
const MESSAGE_CODE_EXPIRE = 'Ce code a expiré ou n’est plus valable : demandez-en un nouveau.';
const MESSAGE_LIEN_EXPIRE =
  'Ce lien a expiré ou a déjà été utilisé. Utilisez « Mot de passe oublié » pour recevoir un code et choisir votre mot de passe.';

/** Seul objet d'un code à 8 chiffres : le mot de passe oublié (l'invitation est un lien, pas un code) */
type ObjetCode = 'mot_de_passe';

type SessionOuverte = { jeton: string; expire_le: Date } & SessionVisiteur;

const normaliser = (email: string) => email.trim().toLowerCase();
const nouveauCode = () => randomInt(0, 10 ** LONGUEUR_CODE).toString().padStart(LONGUEUR_CODE, '0');
const empreinteCode = (email: string, objet: ObjetCodeOtp, code: string) =>
  createHash('sha256').update(`${objet}:${email}:${code}`).digest('hex');

/**
 * Espace client : pas d'inscription libre. Le compte est ouvert par le commercial avec le premier dossier ;
 * le client choisit son mot de passe depuis le lien d'invitation. Connexion par mot de passe et mot de passe
 * oublié (code à 8 chiffres). La session ouverte est la même que celle des visiteurs connectés avec Google.
 */
@Injectable()
export class AuthClientService {
  private readonly logger = new Logger(AuthClientService.name);
  /** Hash factice : vérifié quand l'e-mail n'existe pas, pour que le temps de réponse soit identique. */
  private readonly hashFactice = hacherMotDePasse(randomBytes(16).toString('hex'));

  constructor(
    private readonly prisma: PrismaService,
    private readonly mailer: Mailer,
    private readonly sessions: AuthVisiteurService,
  ) {}

  /* ---------- Connexion ---------- */

  async connexion(dto: ConnexionClientDto): Promise<SessionOuverte> {
    const email = normaliser(dto.email);
    const compte = await this.compteEmail(email);
    const hash = compte?.mot_de_passe_hash ?? (await this.hashFactice);
    const valide = await argon2.verify(hash, dto.mot_de_passe).catch(() => false);
    if (!compte || !valide) throw new UnauthorizedException(MESSAGE_IDENTIFIANTS);
    return {
      ...(await this.sessions.ouvrirSession(compte.utilisateur.id, 'email')),
      utilisateur: compte.utilisateur,
      methode: 'email',
    };
  }

  /* ---------- Mot de passe oublié ---------- */

  /** Envoie un code si un compte existe. Réponse identique dans tous les cas (ne révèle pas qui est inscrit). */
  async motDePasseOublie(saisie: string): Promise<void> {
    const email = normaliser(saisie);
    if (!(await this.compteEmail(email))) return;
    await this.envoyerCode(email, 'mot_de_passe').catch((e: unknown) => {
      // Renvoi trop rapproché : on ne le signale pas, pour la même raison
      if (e instanceof HttpException && e.getStatus() === HttpStatus.TOO_MANY_REQUESTS) return;
      throw e;
    });
  }

  /** Nouveau mot de passe : ferme toutes les autres sessions du compte, puis connecte le client. */
  async reinitialiser(dto: ReinitialisationDto): Promise<SessionOuverte> {
    const email = normaliser(dto.email);
    const ligne = await this.verifierCode(email, 'mot_de_passe', dto.code);
    const compte = await this.compteEmail(email);
    if (!compte) throw new BadRequestException(MESSAGE_CODE_EXPIRE);

    await this.prisma.$transaction([
      this.prisma.compteSocial.update({
        where: { id: compte.id },
        data: { mot_de_passe_hash: await hacherMotDePasse(dto.mot_de_passe) },
      }),
      this.prisma.sessionUtilisateur.deleteMany({ where: { utilisateur_id: compte.utilisateur.id } }),
      this.prisma.codeOtp.delete({ where: { id: ligne.id } }),
      // Client invité qui passe par « Mot de passe oublié » : le lien d'invitation n'a plus lieu d'être
      this.prisma.codeOtp.deleteMany({ where: { email, objet: 'invitation' } }),
    ]);
    return {
      ...(await this.sessions.ouvrirSession(compte.utilisateur.id, 'email')),
      utilisateur: compte.utilisateur,
      methode: 'email',
    };
  }

  /* ---------- Invitation (compte ouvert par le commercial) ---------- */

  /**
   * Lien « Créez votre mot de passe » : vérifie le jeton, enregistre le mot de passe, supprime
   * l'invitation (le lien ne sert qu'une fois) et connecte le client.
   */
  async activerInvitation(dto: ActivationDto): Promise<SessionOuverte> {
    const email = normaliser(dto.email);
    const ligne = await this.prisma.codeOtp.findUnique({ where: { email_objet: { email, objet: 'invitation' } } });
    if (!ligne || ligne.expire_le.getTime() < Date.now() || !jetonValide(email, dto.jeton, ligne.code_hash)) {
      throw new BadRequestException(MESSAGE_LIEN_EXPIRE);
    }
    const compte = await this.compteEmail(email);
    if (!compte) throw new BadRequestException(MESSAGE_LIEN_EXPIRE);

    await this.prisma.$transaction([
      this.prisma.compteSocial.update({
        where: { id: compte.id },
        data: { mot_de_passe_hash: await hacherMotDePasse(dto.mot_de_passe) },
      }),
      this.prisma.codeOtp.delete({ where: { id: ligne.id } }),
    ]);
    return {
      ...(await this.sessions.ouvrirSession(compte.utilisateur.id, 'email')),
      utilisateur: compte.utilisateur,
      methode: 'email',
    };
  }

  /* ---------- Codes ---------- */

  /** « Renvoyer le code » : même délai d'une minute entre deux envois. */
  async renvoyerCode(saisie: string, objet: ObjetCode): Promise<{ expire_le: Date | null }> {
    const email = normaliser(saisie);
    const ligne = await this.prisma.codeOtp.findUnique({ where: { email_objet: { email, objet } } });
    // Pas de code en cours : même réponse, sans e-mail (ne révèle pas qui a un compte)
    if (!ligne) return { expire_le: null };
    return { expire_le: await this.envoyerCode(email, objet) };
  }

  /** Crée (ou remplace) le code de cette adresse et l'envoie par e-mail. */
  private async envoyerCode(email: string, objet: ObjetCode): Promise<Date> {
    const maintenant = Date.now();
    const precedent = await this.prisma.codeOtp.findUnique({ where: { email_objet: { email, objet } } });
    if (precedent && maintenant - precedent.envoye_le.getTime() < DELAI_RENVOI_MS) {
      const secondes = Math.ceil((DELAI_RENVOI_MS - (maintenant - precedent.envoye_le.getTime())) / 1000);
      throw new HttpException(
        `Un code vient d’être envoyé. Patientez ${secondes} seconde(s) avant d’en demander un nouveau.`,
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    const code = nouveauCode();
    const expire_le = new Date(maintenant + DUREE_CODE_MS);
    const donnees = {
      code_hash: empreinteCode(email, objet, code),
      tentatives: 0,
      expire_le,
      envoye_le: new Date(maintenant),
    };
    await this.prisma.$transaction([
      this.prisma.codeOtp.deleteMany({ where: { expire_le: { lt: new Date(maintenant) } } }),
      this.prisma.codeOtp.upsert({
        where: { email_objet: { email, objet } },
        create: { email, objet, ...donnees },
        update: donnees,
      }),
    ]);

    try {
      await this.mailer.send(mailCode(email, code, DUREE_CODE_MIN));
    } catch (e) {
      this.logger.error(`Code ${objet} non remis à l’adresse demandée`, e instanceof Error ? e.stack : String(e));
      // Permet de redemander un code tout de suite
      await this.prisma.codeOtp.deleteMany({ where: { email, objet } });
      throw new HttpException(
        'L’e-mail contenant le code n’a pas pu être envoyé. Réessayez dans un instant.',
        HttpStatus.SERVICE_UNAVAILABLE,
      );
    }
    return expire_le;
  }

  /** Vérifie le code ; chaque erreur est comptée et le code est invalidé après MAX_TENTATIVES. */
  private async verifierCode(email: string, objet: ObjetCodeOtp, code: string) {
    const ligne = await this.prisma.codeOtp.findUnique({ where: { email_objet: { email, objet } } });
    if (!ligne || ligne.expire_le.getTime() < Date.now() || ligne.tentatives >= MAX_TENTATIVES) {
      throw new BadRequestException(MESSAGE_CODE_EXPIRE);
    }
    const attendu = Buffer.from(ligne.code_hash, 'hex');
    const recu = Buffer.from(empreinteCode(email, objet, code), 'hex');
    if (!timingSafeEqual(attendu, recu)) {
      const { tentatives } = await this.prisma.codeOtp.update({
        where: { id: ligne.id },
        data: { tentatives: { increment: 1 } },
      });
      const restant = MAX_TENTATIVES - tentatives;
      throw new BadRequestException(
        restant > 0
          ? `Code incorrect. Il vous reste ${restant} essai${restant > 1 ? 's' : ''}.`
          : 'Code incorrect. Trop d’essais : demandez un nouveau code.',
      );
    }
    return ligne;
  }

  private compteEmail(email: string) {
    return this.prisma.compteSocial.findUnique({
      where: { fournisseur_identifiant_externe: { fournisseur: 'email', identifiant_externe: email } },
      include: { utilisateur: true },
    });
  }
}
