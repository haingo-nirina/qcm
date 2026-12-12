import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import type { Mailer } from '@nestjs/mail';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ImagesService } from '../images/images.service.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import { DossiersService } from './dossiers.service.js';

type Client = { id: number; nom: string; prenom: string | null; email: string | null; shipping_mark: string | null; client: boolean };

let clients: Client[];
const envoyes: { to: string; subject: string }[] = [];

const prisma = {
  utilisateur: {
    findFirst: async ({ where }: { where: { id: number } }) => clients.find((c) => c.id === where.id && c.client) ?? null,
    findUnique: async ({ where }: { where: { shipping_mark: string } }) =>
      clients.find((c) => c.shipping_mark === where.shipping_mark) ?? null,
    findUniqueOrThrow: async ({ where }: { where: { id: number } }) => {
      const { client: _, ...c } = clients.find((x) => x.id === where.id)!;
      return { ...c, _count: { dossiers: 0 }, comptes_sociaux: [{ mot_de_passe_hash: 'h' }] };
    },
    update: async ({ where, data }: { where: { id: number }; data: Partial<Client> }) =>
      Object.assign(clients.find((c) => c.id === where.id)!, data),
  },
} as unknown as PrismaService;
const mailer = { send: vi.fn(async (m: { to: string; subject: string }) => void envoyes.push(m)) } as unknown as Mailer;
const service = new DossiersService(prisma, mailer, {} as ImagesService);

describe('attribution du shipping mark par le commercial', () => {
  beforeEach(() => {
    envoyes.length = 0;
    clients = [
      { id: 1, nom: 'Rakoto', prenom: 'Hery', email: 'pere@exemple.mg', shipping_mark: 'RAKOTO-QCM', client: true },
      { id: 2, nom: 'Rakoto', prenom: 'Fidy', email: 'fils@exemple.mg', shipping_mark: null, client: true },
      { id: 3, nom: 'Visiteur', prenom: null, email: 'g@exemple.mg', shipping_mark: null, client: false },
    ];
  });

  it('attribue la marque normalisée et prévient le client', async () => {
    const r = await service.attribuerShippingMark(2, { shipping_mark: ' rakoto fidy qcm ', notifier: true });
    expect(r).toMatchObject({ id: 2, shipping_mark: 'RAKOTO-FIDY-QCM', nombre_dossiers: 0 });
    expect(envoyes).toEqual([expect.objectContaining({ to: 'fils@exemple.mg', subject: expect.stringContaining('RAKOTO-FIDY-QCM') })]);
  });

  it('refuse la marque déjà attribuée à un autre client (le père)', async () => {
    const e = await service.attribuerShippingMark(2, { shipping_mark: 'rakoto-qcm', notifier: true }).catch((x: unknown) => x);
    expect(e).toBeInstanceOf(ConflictException);
    expect((e as Error).message).toContain('déjà attribué à Hery Rakoto');
    expect(clients[1].shipping_mark).toBeNull();
    expect(envoyes).toHaveLength(0);
  });

  it('modifie une marque existante, sans e-mail si on ne le demande pas', async () => {
    await service.attribuerShippingMark(1, { shipping_mark: 'RAKOTO-HERY-QCM', notifier: false });
    expect(clients[0].shipping_mark).toBe('RAKOTO-HERY-QCM');
    expect(envoyes).toHaveLength(0);
  });

  it('refuse une marque invalide et un utilisateur qui n’a pas de compte client', async () => {
    await expect(service.attribuerShippingMark(2, { shipping_mark: 'RAKOTO&FILS', notifier: true })).rejects.toBeInstanceOf(BadRequestException);
    await expect(service.attribuerShippingMark(3, { shipping_mark: 'VISITEUR-QCM', notifier: true })).rejects.toBeInstanceOf(NotFoundException);
  });
});
