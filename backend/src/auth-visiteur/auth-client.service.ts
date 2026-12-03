import { createHash, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { Mailer } from '@nestjs/mail';
import * as argon2 from 'argon2';
import { ObjetCodeOtp, Prisma, Utilisateur } from '../generated/prisma/client.js';
import { hacherMotDePasse } from '../auth-admin/auth-admin.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { ConnexionClientDto, InscriptionDto, ReinitialisationDto } from './auth-client.dto.js';
import { mailBienvenueClient, mailCode } from './auth-client.mails.js';
import { AuthVisiteurService, SessionVisiteur } from './auth-visiteur.service.js';
import { nomShippingMark, premierLibre } from './shipping-mark.js';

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

/** Inscription en attente du code, conservée dans codes_otp.inscription */
interface InscriptionEnAttente {
  nom: string;
  prenom: string;
  societe: string;
  telephone: string;
  mot_de_passe_hash: string;
}

type SessionOuverte = { jeton: string; expire_le: Date } & SessionVisiteur;

const normaliser = (email: string) => email.trim().toLowerCase();
const nouveauCode = () => randomInt(0, 10 ** LONGUEUR_CODE).toString().padStart(LONGUEUR_CODE, '0');
const empreinteCode = (email: string, objet: ObjetCodeOtp, code: string) =>
  createHash('sha256').update(`${objet}:${email}:${code}`).digest('hex');

/**
 * Espace client : inscription par e-mail validée par un code à 8 chiffres (OTP), attribution
 * du shipping mark, connexion par mot de passe et mot de passe oublié (également par code).
 * La session ouverte est la même que celle des visiteurs connectés avec Google.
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

  /* ---------- Inscription ---------- */

  /** Enregistre l'inscription en attente et envoie le code. Le compte n'existe qu'après confirmation. */
  async inscrire(dto: InscriptionDto): Promise<{ email: string; expire_le: Date }> {
    const email = normaliser(dto.email);
    if (await this.compteEmail(email)) {
      throw new ConflictException(
        'Un compte existe déjà avec cet e-mail : connectez-vous, ou utilisez « Mot de passe oublié ».',
      );
    }
    const inscription: InscriptionEnAttente = {
      nom: dto.nom,
      prenom: dto.prenom,
      societe: dto.societe,
      telephone: dto.telephone,
      mot_de_passe_hash: await hacherMotDePasse(dto.mot_de_passe),
    };
    const expire_le = await this.envoyerCode(email, 'inscription', inscription);
    return { email, expire_le };
  }

  /** Vérifie le code, crée le compte, attribue le shipping mark et ouvre la session. */
  async confirmerInscription(saisie: string, code: string): Promise<SessionOuverte> {
    const email = normaliser(saisie);
    const ligne = await this.verifierCode(email, 'inscription', code);
    const i = ligne.inscription as unknown as InscriptionEnAttente | null;
    if (!i) throw new BadRequestException(MESSAGE_CODE_EXPIRE);

    const utilisateur = await this.creerCompte(email, i);
    await this.prisma.codeOtp.delete({ where: { id: ligne.id } }).catch(() => {});

    void this.mailer
      .send(mailBienvenueClient({ email, prenom: i.prenom, shipping_mark: utilisateur.shipping_mark ?? '' }))
      .catch((e: unknown) => this.logger.warn(`E-mail de bienvenue non remis : ${String(e)}`));

    return { ...(await this.sessions.ouvrirSession(utilisateur.id, 'email')), utilisateur, methode: 'email' };
  }

  /**
   * Crée l'utilisateur (ou complète celui qui s'était déjà connecté avec Google pour commenter)
   * avec son compte « email » et son shipping mark (KOTO-QCM, KOTO2-QCM si déjà pris…).
   * Si deux activations simultanées obtiennent le même shipping mark, la seconde réessaie.
   */
  private async creerCompte(email: string, i: InscriptionEnAttente): Promise<Utilisateur> {
    for (let essai = 0; ; essai++) {
      try {
        return await this.prisma.$transaction(async (tx) => {
          const existant = await tx.utilisateur.findUnique({ where: { email } });
          const donnees = {
            nom: i.nom,
            prenom: i.prenom,
            societe: i.societe,
            telephone_whatsapp: i.telephone,
            shipping_mark: existant?.shipping_mark ?? (await this.shippingMarkLibre(tx, i.nom)),
          };
          const utilisateur = existant
            ? await tx.utilisateur.update({ where: { id: existant.id }, data: donnees })
            : await tx.utilisateur.create({ data: { ...donnees, email } });
          await tx.compteSocial.create({
            data: {
              utilisateur_id: utilisateur.id,
              fournisseur: 'email',
              identifiant_externe: email,
              mot_de_passe_hash: i.mot_de_passe_hash,
            },
          });
          return utilisateur;
        });
      } catch (e) {
        if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
          if (JSON.stringify(e.meta ?? {}).includes('shipping_mark') && essai < 5) continue;
          throw new ConflictException('Un compte existe déjà avec cet e-mail : connectez-vous.');
        }
        throw e;
      }
    }
  }

  private async shippingMarkLibre(tx: Prisma.TransactionClient, nom: string): Promise<string> {
    const pris = await tx.utilisateur.findMany({
      where: { shipping_mark: { startsWith: nomShippingMark(nom) } },
      select: { shipping_mark: true },
    });
    return premierLibre(
      nom,
      pris.map((u) => u.shipping_mark ?? ''),
    );
  }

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
    ]);
    return {
      ...(await this.sessions.ouvrirSession(compte.utilisateur.id, 'email')),
      utilisateur: compte.utilisateur,
      methode: 'email',
    };
  }

  /* ---------- Codes ---------- */

  /** « Renvoyer le code » : même délai d'une minute entre deux envois. */
  async renvoyerCode(saisie: string, objet: ObjetCodeOtp): Promise<{ expire_le: Date | null }> {
    const email = normaliser(saisie);
    const ligne = await this.prisma.codeOtp.findUnique({ where: { email_objet: { email, objet } } });
    if (!ligne) {
      if (objet === 'mot_de_passe') return { expire_le: null };
      throw new BadRequestException('Aucune inscription en cours pour cet e-mail : remplissez à nouveau le formulaire.');
    }
    const inscription = (ligne.inscription ?? undefined) as InscriptionEnAttente | undefined;
    return { expire_le: await this.envoyerCode(email, objet, inscription) };
  }

  /** Crée (ou remplace) le code de cette adresse et l'envoie par e-mail. */
  private async envoyerCode(email: string, objet: ObjetCodeOtp, inscription?: InscriptionEnAttente): Promise<Date> {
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
      inscription: inscription ? (inscription as unknown as Prisma.InputJsonObject) : Prisma.DbNull,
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
      await this.mailer.send(mailCode(email, code, objet, DUREE_CODE_MIN));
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
