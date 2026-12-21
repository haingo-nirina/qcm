import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import * as argon2 from 'argon2';
import { hacherMotDePasse, sansMotDePasse } from '../auth-admin/auth-admin.service.js';
import type { AdministrateurPublic } from '../auth-admin/auth-admin.service.js';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  ChangerMotDePasseDto,
  CreerAdministrateurDto,
  ModifierAdministrateurDto,
  ModifierProfilDto,
} from './dto/administrateur.dto.js';

const AU_MOINS_UN_PAYS = 'Cochez au moins un pays pour un partenaire.';
const EMAIL_PRIS = 'Un compte existe déjà avec cet e-mail.';
const DERNIER_ADMIN = 'Il doit rester au moins un administrateur actif.';

const emailDejaPris = (e: unknown) =>
  e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002';

@Injectable()
export class AdministrateursService {
  constructor(private readonly prisma: PrismaService) {}

  async lister(): Promise<AdministrateurPublic[]> {
    const liste = await this.prisma.administrateur.findMany({ orderBy: { nom: 'asc' } });
    return liste.map(sansMotDePasse);
  }

  async creer(dto: CreerAdministrateurDto): Promise<AdministrateurPublic> {
    const email = dto.email.toLowerCase();
    try {
      const a = await this.prisma.administrateur.create({
        data: {
          nom: dto.nom,
          email,
          role: dto.role,
          pays_ids: dto.role === 'partenaire' ? await this.paysPartenaire(dto.pays_ids) : [],
          mot_de_passe_hash: await hacherMotDePasse(dto.mot_de_passe),
        },
      });
      return sansMotDePasse(a);
    } catch (e) {
      if (emailDejaPris(e)) throw new ConflictException(EMAIL_PRIS);
      throw e;
    }
  }

  /**
   * Modifie un compte : nom, e-mail, mot de passe provisoire, rôle, activation ou pays (partenaire).
   * Règles : on ne modifie ni son propre rôle ni sa propre activation, on change son propre mot de passe
   * depuis « Mon profil » (mot de passe actuel exigé), et il reste toujours au moins un administrateur actif.
   * La transaction « Serializable » empêche deux administrateurs de se rétrograder mutuellement en même temps.
   */
  async modifier(
    id: number,
    dto: ModifierAdministrateurDto,
    moi: AdministrateurPublic,
  ): Promise<AdministrateurPublic> {
    const champs = [dto.nom, dto.email, dto.mot_de_passe, dto.role, dto.actif, dto.pays_ids];
    if (champs.every((v) => v === undefined)) throw new BadRequestException('Rien à modifier.');
    if (id === moi.id && (dto.role !== undefined || dto.actif !== undefined)) {
      throw new ForbiddenException(
        dto.role !== undefined
          ? 'Vous ne pouvez pas modifier votre propre rôle.'
          : 'Vous ne pouvez pas désactiver votre propre compte.',
      );
    }
    if (id === moi.id && dto.mot_de_passe !== undefined) {
      throw new ForbiddenException('Changez votre propre mot de passe depuis « Mon profil ».');
    }

    const pays_ids = await this.paysValides(dto.pays_ids);
    // Hash calculé hors transaction : argon2 est lent, la transaction reste courte
    const mot_de_passe_hash = dto.mot_de_passe !== undefined ? await hacherMotDePasse(dto.mot_de_passe) : undefined;
    try {
      return await this.prisma.$transaction(
        async (tx) => {
          const cible = await tx.administrateur.findUnique({ where: { id } });
          if (!cible) throw new NotFoundException('Ce compte n’existe plus.');

          const apres = { role: dto.role ?? cible.role, actif: dto.actif ?? cible.actif };
          const perdUnAdminActif =
            cible.role === 'admin' && cible.actif && !(apres.role === 'admin' && apres.actif);
          if (perdUnAdminActif) await this.exigerUnAutreAdminActif(tx, id);

          // Un partenaire traite toujours au moins un pays : s'il le devient sans pays, il reçoit tous les pays
          // (cases toutes cochées, à affiner ensuite) ; une liste vide est refusée.
          let nouveauxPays = pays_ids;
          if (apres.role === 'partenaire') {
            if (pays_ids?.length === 0) throw new BadRequestException(AU_MOINS_UN_PAYS);
            if (!pays_ids && !cible.pays_ids.length) {
              nouveauxPays = (await tx.pays.findMany({ select: { id: true }, orderBy: { id: 'asc' } })).map((p) => p.id);
            }
          }

          const a = await tx.administrateur.update({
            where: { id },
            data: {
              ...apres,
              ...(nouveauxPays && { pays_ids: nouveauxPays }),
              ...(dto.nom !== undefined && { nom: dto.nom }),
              ...(dto.email !== undefined && { email: dto.email.toLowerCase() }),
              ...(mot_de_passe_hash && { mot_de_passe_hash }),
            },
          });
          // Compte désactivé ou mot de passe réinitialisé : déconnecté partout immédiatement
          if (!apres.actif || mot_de_passe_hash) {
            await tx.sessionAdmin.deleteMany({ where: { administrateur_id: id } });
          }
          return sansMotDePasse(a);
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
    } catch (e) {
      if (emailDejaPris(e)) throw new ConflictException(EMAIL_PRIS);
      throw e;
    }
  }

  /**
   * Supprime définitivement un compte. Ses sessions disparaissent avec lui ; l'historique des dossiers
   * est conservé (l'auteur des étapes devient « inconnu »). On ne supprime ni son propre compte
   * ni le dernier administrateur actif.
   */
  async supprimer(id: number, moi: AdministrateurPublic): Promise<void> {
    if (id === moi.id) throw new ForbiddenException('Vous ne pouvez pas supprimer votre propre compte.');
    await this.prisma.$transaction(
      async (tx) => {
        const cible = await tx.administrateur.findUnique({ where: { id } });
        if (!cible) throw new NotFoundException('Ce compte n’existe plus.');
        if (cible.role === 'admin' && cible.actif) await this.exigerUnAutreAdminActif(tx, id);
        await tx.administrateur.delete({ where: { id } });
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  }

  /** « Mon profil » : chacun modifie son propre nom, quel que soit son rôle. */
  async modifierProfil(moi: AdministrateurPublic, dto: ModifierProfilDto): Promise<AdministrateurPublic> {
    const a = await this.prisma.administrateur.update({ where: { id: moi.id }, data: { nom: dto.nom } });
    return sansMotDePasse(a);
  }

  /**
   * « Mon profil » : changement de mot de passe, avec vérification du mot de passe actuel.
   * Les autres sessions du compte sont fermées ; celle en cours reste ouverte.
   */
  async changerMotDePasse(moi: AdministrateurPublic, sessionId: number, dto: ChangerMotDePasseDto): Promise<void> {
    const compte = await this.prisma.administrateur.findUnique({ where: { id: moi.id } });
    if (!compte) throw new NotFoundException('Ce compte n’existe plus.');
    const valide = await argon2.verify(compte.mot_de_passe_hash, dto.mot_de_passe_actuel).catch(() => false);
    if (!valide) throw new BadRequestException('Le mot de passe actuel est incorrect.');
    if (dto.nouveau_mot_de_passe === dto.mot_de_passe_actuel) {
      throw new BadRequestException('Le nouveau mot de passe doit être différent de l’actuel.');
    }

    const mot_de_passe_hash = await hacherMotDePasse(dto.nouveau_mot_de_passe);
    await this.prisma.$transaction([
      this.prisma.administrateur.update({ where: { id: moi.id }, data: { mot_de_passe_hash } }),
      this.prisma.sessionAdmin.deleteMany({ where: { administrateur_id: moi.id, id: { not: sessionId } } }),
    ]);
  }

  private async exigerUnAutreAdminActif(tx: Prisma.TransactionClient, id: number) {
    const autres = await tx.administrateur.count({ where: { role: 'admin', actif: true, id: { not: id } } });
    if (autres === 0) throw new BadRequestException(DERNIER_ADMIN);
  }

  /** Pays d'un nouveau partenaire : au moins un, tous connus. */
  private async paysPartenaire(ids: number[] | undefined): Promise<number[]> {
    if (!ids?.length) throw new BadRequestException(AU_MOINS_UN_PAYS);
    return (await this.paysValides(ids))!;
  }

  /** Les pays choisis doivent exister. */
  private async paysValides(ids: number[] | undefined): Promise<number[] | undefined> {
    if (!ids?.length) return ids;
    const connus = await this.prisma.pays.count({ where: { id: { in: ids } } });
    if (connus !== ids.length) throw new BadRequestException('Pays inconnu.');
    return [...ids].sort((a, b) => a - b);
  }
}
