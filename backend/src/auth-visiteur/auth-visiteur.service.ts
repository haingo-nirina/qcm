import { createHash, randomBytes } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { FournisseurConnexion, Prisma, Utilisateur } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { IdentiteFacebook } from './verificateur-facebook.js';
import { IdentiteGoogle } from './verificateur-google.js';

export const DUREE_SESSION_VISITEUR_MS = 30 * 24 * 3600 * 1000; // 30 jours

const empreinte = (jeton: string) => createHash('sha256').update(jeton).digest('hex');

/** Ce que le visiteur connecté voit de son propre compte (type Session du frontend). */
export interface SessionVisiteur {
  utilisateur: Utilisateur;
  methode: FournisseurConnexion;
}

@Injectable()
export class AuthVisiteurService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Retrouve le visiteur par son compte Google, sinon par son e-mail (vérifié par Google),
   * sinon le crée. Ouvre une session de 30 jours.
   */
  async connexionGoogle(g: IdentiteGoogle): Promise<{ jeton: string; expire_le: Date } & SessionVisiteur> {
    const compte = await this.prisma.compteSocial.findUnique({
      where: { fournisseur_identifiant_externe: { fournisseur: 'google', identifiant_externe: g.sub } },
      include: { utilisateur: true },
    });

    let utilisateur: Utilisateur;
    if (compte) {
      // La photo suit celle du compte Google ; le nom choisi sur le site est conservé
      utilisateur = await this.prisma.utilisateur.update({
        where: { id: compte.utilisateur_id },
        data: { photo_url: g.photo_url },
      });
    } else {
      utilisateur = await this.prisma.utilisateur.upsert({
        where: { email: g.email },
        create: { nom: g.nom, email: g.email, photo_url: g.photo_url },
        update: {},
      });
      await this.prisma.compteSocial.create({
        data: { utilisateur_id: utilisateur.id, fournisseur: 'google', identifiant_externe: g.sub },
      });
    }
    return { ...(await this.ouvrirSession(utilisateur.id, 'google')), utilisateur, methode: 'google' };
  }

  /**
   * Retrouve le visiteur par son compte Facebook, sinon le crée. Ouvre une session de 30 jours.
   *
   * Contrairement à Google, un compte Facebook n'est JAMAIS rattaché à un utilisateur existant
   * par l'e-mail : cet utilisateur peut avoir un espace client (colis), et Meta ne garantit pas
   * que l'e-mail transmis a été vérifié. L'e-mail n'est donc enregistré que s'il est libre ;
   * il est absent pour les comptes Facebook créés avec un numéro de téléphone.
   */
  async connexionFacebook(f: IdentiteFacebook): Promise<{ jeton: string; expire_le: Date } & SessionVisiteur> {
    const compte = await this.prisma.compteSocial.findUnique({
      where: { fournisseur_identifiant_externe: { fournisseur: 'facebook', identifiant_externe: f.id } },
    });

    let utilisateur: Utilisateur;
    if (compte) {
      // La photo suit celle du compte Facebook (ses liens expirent) ; le nom choisi sur le site est conservé
      utilisateur = await this.prisma.utilisateur.update({
        where: { id: compte.utilisateur_id },
        data: { photo_url: f.photo_url },
      });
    } else {
      const emailLibre =
        f.email && !(await this.prisma.utilisateur.findUnique({ where: { email: f.email }, select: { id: true } }));
      const creer = (email: string | null) =>
        this.prisma.utilisateur.create({
          data: {
            nom: f.nom,
            email,
            photo_url: f.photo_url,
            comptes_sociaux: { create: { fournisseur: 'facebook', identifiant_externe: f.id } },
          },
        });
      try {
        utilisateur = await creer(emailLibre ? f.email : null);
      } catch (e) {
        // E-mail pris entre-temps par une autre inscription : on crée le compte sans e-mail
        if (!(e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002' && emailLibre)) throw e;
        utilisateur = await creer(null);
      }
    }
    return { ...(await this.ouvrirSession(utilisateur.id, 'facebook')), utilisateur, methode: 'facebook' };
  }

  async ouvrirSession(utilisateur_id: number, fournisseur: FournisseurConnexion) {
    const jeton = randomBytes(32).toString('base64url');
    const expire_le = new Date(Date.now() + DUREE_SESSION_VISITEUR_MS);
    await this.prisma.$transaction([
      this.prisma.sessionUtilisateur.create({
        data: { utilisateur_id, fournisseur, jeton_hash: empreinte(jeton), expire_le },
      }),
      this.prisma.sessionUtilisateur.deleteMany({ where: { expire_le: { lt: new Date() } } }),
    ]);
    return { jeton, expire_le };
  }

  async session(jeton: string | undefined): Promise<SessionVisiteur | null> {
    if (!jeton) return null;
    const s = await this.prisma.sessionUtilisateur.findUnique({
      where: { jeton_hash: empreinte(jeton) },
      include: { utilisateur: true },
    });
    if (!s) return null;
    if (s.expire_le.getTime() < Date.now()) {
      await this.prisma.sessionUtilisateur.delete({ where: { id: s.id } }).catch(() => {});
      return null;
    }
    return { utilisateur: s.utilisateur, methode: s.fournisseur };
  }

  /** Le visiteur a-t-il créé son compte client (formulaire de l'espace client) ? */
  async aUnCompteClient(utilisateur_id: number): Promise<boolean> {
    const compte = await this.prisma.compteSocial.findFirst({
      where: { utilisateur_id, fournisseur: 'email' },
      select: { id: true },
    });
    return compte !== null;
  }

  async deconnexion(jeton: string | undefined) {
    if (!jeton) return;
    await this.prisma.sessionUtilisateur.deleteMany({ where: { jeton_hash: empreinte(jeton) } });
  }
}
