import { BadRequestException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { Mailer } from '@nestjs/mail';
import { Prisma } from '../generated/prisma/client.js';
import { ImagesService } from '../images/images.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { ChangerEtapeDto, ColisDetailsDto, CreationColisDto, FiltresColisDto } from './colis.dto.js';
import { LIBELLES_STATUT } from './colis.libelles.js';
import { mailEtapeColis } from './colis.mails.js';

/** Ce que le client voit de son colis : jamais l'identifiant d'un autre client. */
const VUE_CLIENT = {
  id: true,
  pays: { select: { id: true, code: true, nom: true } },
  description: true,
  nombre_cartons: true,
  poids_kg: true,
  volume_m3: true,
  photo_url: true,
  arrivee_estimee: true,
  statut: true,
  created_at: true,
  updated_at: true,
  etapes: { select: { statut: true, commentaire: true, date: true }, orderBy: { date: 'asc' } },
} satisfies Prisma.ColisSelect;

const CLIENT = {
  select: { id: true, nom: true, prenom: true, societe: true, email: true, telephone_whatsapp: true, shipping_mark: true },
} as const;

const VUE_ADMIN = {
  pays: true,
  utilisateur: CLIENT,
  etapes: { orderBy: { date: 'asc' } },
} satisfies Prisma.ColisInclude;

const normaliserMark = (m: string) => m.trim().toUpperCase();

@Injectable()
export class ColisService {
  private readonly logger = new Logger(ColisService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly mailer: Mailer,
    private readonly images: ImagesService,
  ) {}

  /* ---------- Espace client ---------- */

  /** Les colis du client connecté, et seulement les siens. */
  listerPourClient(utilisateur_id: number, f: FiltresColisDto) {
    return this.prisma.colis.findMany({
      where: { utilisateur_id, statut: f.statut, pays_id: f.pays_id },
      select: VUE_CLIENT,
      orderBy: [{ updated_at: 'desc' }],
    });
  }

  /* ---------- Back-office ---------- */

  listerAdmin(f: FiltresColisDto) {
    const r = f.recherche;
    return this.prisma.colis.findMany({
      where: {
        statut: f.statut,
        pays_id: f.pays_id,
        ...(r
          ? {
              OR: [
                { utilisateur: { shipping_mark: { contains: r, mode: 'insensitive' } } },
                { utilisateur: { nom: { contains: r, mode: 'insensitive' } } },
                { utilisateur: { prenom: { contains: r, mode: 'insensitive' } } },
                { utilisateur: { societe: { contains: r, mode: 'insensitive' } } },
                { description: { contains: r, mode: 'insensitive' } },
              ],
            }
          : {}),
      },
      include: VUE_ADMIN,
      orderBy: [{ updated_at: 'desc' }],
      take: 300,
    });
  }

  /** Client correspondant à un shipping mark (formulaire « Enregistrer un colis »). */
  async clientParShippingMark(saisie: string) {
    const client = await this.prisma.utilisateur.findUnique({
      where: { shipping_mark: normaliserMark(saisie) },
      ...CLIENT,
    });
    if (!client) throw new NotFoundException('Aucun client avec ce shipping mark. Vérifiez l’orthographe (ex. KOTO-QCM).');
    return client;
  }

  /** Enregistre un colis reçu à l'entrepôt d'origine et prévient le client. */
  async creer(dto: CreationColisDto) {
    const client = await this.clientParShippingMark(dto.shipping_mark);
    this.verifierPhoto(dto.photo_url);
    const colis = await this.prisma.colis.create({
      data: {
        ...this.donnees(dto),
        utilisateur_id: client.id,
        etapes: { create: { statut: 'recu_entrepot' } },
      },
      include: VUE_ADMIN,
    });
    if (dto.notifier) await this.notifier(colis.id, colis.etapes[0].id, null);
    return this.lire(colis.id);
  }

  async modifier(id: number, dto: ColisDetailsDto) {
    const avant = await this.lire(id);
    this.verifierPhoto(dto.photo_url);
    await this.prisma.colis.update({ where: { id }, data: this.donnees(dto) });
    if (avant.photo_url !== dto.photo_url) await this.images.supprimer(avant.photo_url);
    return this.lire(id);
  }

  /** Nouvelle étape : historique daté et, si demandé, e-mail au client. */
  async changerEtape(id: number, dto: ChangerEtapeDto) {
    const colis = await this.lire(id);
    if (colis.statut === dto.statut) {
      throw new BadRequestException(`Ce colis est déjà à l’étape « ${LIBELLES_STATUT[dto.statut]} ».`);
    }
    const [, etape] = await this.prisma.$transaction([
      this.prisma.colis.update({ where: { id }, data: { statut: dto.statut } }),
      this.prisma.etapeColis.create({ data: { colis_id: id, statut: dto.statut, commentaire: dto.commentaire } }),
    ]);
    if (dto.notifier) await this.notifier(id, etape.id, dto.commentaire);
    return this.lire(id);
  }

  async supprimer(id: number) {
    const colis = await this.lire(id);
    await this.prisma.colis.delete({ where: { id } });
    await this.images.supprimer(colis.photo_url);
  }

  /* ---------- utilitaires ---------- */

  private async lire(id: number) {
    const colis = await this.prisma.colis.findUnique({ where: { id }, include: VUE_ADMIN });
    if (!colis) throw new NotFoundException('Ce colis n’existe plus.');
    return colis;
  }

  private donnees(d: ColisDetailsDto) {
    return {
      pays_id: d.pays_id,
      nombre_cartons: d.nombre_cartons,
      poids_kg: d.poids_kg,
      volume_m3: d.volume_m3,
      description: d.description,
      photo_url: d.photo_url,
      arrivee_estimee: d.arrivee_estimee ? new Date(`${d.arrivee_estimee}T00:00:00Z`) : null,
    };
  }

  /** Seules nos photos (compte Cloudinary de QCM) sont acceptées. */
  private verifierPhoto(url: string | null) {
    if (url && !url.startsWith(this.images.prefixeUrl)) {
      throw new BadRequestException('Photo non acceptée : envoyez-la depuis le formulaire.');
    }
  }

  /**
   * E-mail de l'étape au client ; la date d'envoi est enregistrée sur l'étape. Un échec d'envoi
   * n'annule pas l'étape : il est signalé dans le journal et l'étape reste « non notifiée ».
   */
  private async notifier(colis_id: number, etape_id: number, commentaire: string | null) {
    const c = await this.prisma.colis.findUnique({
      where: { id: colis_id },
      include: { pays: true, utilisateur: true },
    });
    if (!c) return;
    // Les colis appartiennent à des comptes de l'espace client (e-mail obligatoire) : garde-fou
    const email = c.utilisateur.email;
    if (!email) return;
    try {
      await this.mailer.send(mailEtapeColis({ ...c, utilisateur: { ...c.utilisateur, email } }, commentaire));
      await this.prisma.etapeColis.update({ where: { id: etape_id }, data: { notifie_le: new Date() } });
    } catch (e) {
      this.logger.warn(`E-mail de suivi du colis ${colis_id} non remis : ${e instanceof Error ? e.message : String(e)}`);
    }
  }
}

