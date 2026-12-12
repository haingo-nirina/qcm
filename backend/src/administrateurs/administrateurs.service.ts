import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { hacherMotDePasse, sansMotDePasse } from '../auth-admin/auth-admin.service.js';
import type { AdministrateurPublic } from '../auth-admin/auth-admin.service.js';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreerAdministrateurDto, ModifierAdministrateurDto } from './dto/administrateur.dto.js';

const AU_MOINS_UN_PAYS = 'Cochez au moins un pays pour un partenaire.';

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
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
        throw new ConflictException('Un compte existe déjà avec cet e-mail.');
      }
      throw e;
    }
  }

  /**
   * Change le rôle, l'activation ou les pays (partenaire) d'un compte.
   * Règles : on ne modifie ni son propre rôle ni sa propre activation, et il reste
   * toujours au moins un administrateur actif. La transaction « Serializable » empêche
   * deux administrateurs de se rétrograder mutuellement en même temps.
   */
  async modifier(
    id: number,
    dto: ModifierAdministrateurDto,
    moi: AdministrateurPublic,
  ): Promise<AdministrateurPublic> {
    if (dto.role === undefined && dto.actif === undefined && dto.pays_ids === undefined) {
      throw new BadRequestException('Rien à modifier.');
    }
    if (id === moi.id && (dto.role !== undefined || dto.actif !== undefined)) {
      throw new ForbiddenException(
        dto.role !== undefined
          ? 'Vous ne pouvez pas modifier votre propre rôle.'
          : 'Vous ne pouvez pas désactiver votre propre compte.',
      );
    }

    const pays_ids = await this.paysValides(dto.pays_ids);
    return this.prisma.$transaction(
      async (tx) => {
        const cible = await tx.administrateur.findUnique({ where: { id } });
        if (!cible) throw new NotFoundException('Ce compte n’existe plus.');

        const apres = { role: dto.role ?? cible.role, actif: dto.actif ?? cible.actif };
        const perdUnAdminActif =
          cible.role === 'admin' && cible.actif && !(apres.role === 'admin' && apres.actif);
        if (perdUnAdminActif) {
          const autres = await tx.administrateur.count({
            where: { role: 'admin', actif: true, id: { not: id } },
          });
          if (autres === 0) {
            throw new BadRequestException('Il doit rester au moins un administrateur actif.');
          }
        }

        // Un partenaire traite toujours au moins un pays : s'il le devient sans pays, il reçoit tous les pays
        // (cases toutes cochées, à affiner ensuite) ; une liste vide est refusée.
        let nouveauxPays = pays_ids;
        if (apres.role === 'partenaire') {
          if (pays_ids?.length === 0) throw new BadRequestException(AU_MOINS_UN_PAYS);
          if (!pays_ids && !cible.pays_ids.length) {
            nouveauxPays = (await tx.pays.findMany({ select: { id: true }, orderBy: { id: 'asc' } })).map((p) => p.id);
          }
        }

        const a = await tx.administrateur.update({ where: { id }, data: { ...apres, ...(nouveauxPays && { pays_ids: nouveauxPays }) } });
        // Un compte désactivé est déconnecté partout immédiatement
        if (!apres.actif) await tx.sessionAdmin.deleteMany({ where: { administrateur_id: id } });
        return sansMotDePasse(a);
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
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
