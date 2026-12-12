import { ConflictException, HttpException } from '@nestjs/common';
import type { Mailer } from '@nestjs/mail';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { empreinteInvitation } from '../auth-visiteur/invitation.js';
import type { ImagesService } from '../images/images.service.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import { DossiersService } from './dossiers.service.js';

type U = { id: number; nom: string; prenom: string | null; email: string; compte: { id: number; identifiant_externe: string; mot_de_passe_hash: string | null } };
type Code = { email: string; objet: string; code_hash: string; envoye_le: Date };

let users: U[];
let codes: Code[];
const envoyes: { to: string; subject: string; html: unknown }[] = [];

const prisma = {
  utilisateur: {
    findFirst: async ({ where }: { where: { id: number } }) => {
      const u = users.find((x) => x.id === where.id);
      return u && { email: u.email, prenom: u.prenom, comptes_sociaux: [u.compte], dossiers: [{ numero: 'QCM-26-0007' }] };
    },
    findUnique: async ({ where }: { where: { email: string } }) => users.find((u) => u.email === where.email) ?? null,
    findUniqueOrThrow: async ({ where }: { where: { id: number } }) => {
      const u = users.find((x) => x.id === where.id)!;
      return { id: u.id, nom: u.nom, prenom: u.prenom, email: u.email, _count: { dossiers: 1 }, comptes_sociaux: [u.compte] };
    },
    update: async ({ where, data }: { where: { id: number }; data: { email: string } }) => Object.assign(users.find((u) => u.id === where.id)!, data),
  },
  compteSocial: {
    update: async ({ where, data }: { where: { id: number }; data: { identifiant_externe: string } }) =>
      Object.assign(users.find((u) => u.compte.id === where.id)!.compte, data),
  },
  codeOtp: {
    findUnique: async ({ where }: { where: { email_objet: { email: string; objet: string } } }) =>
      codes.find((c) => c.email === where.email_objet.email && c.objet === where.email_objet.objet) ?? null,
    upsert: async ({ create }: { create: Code }) => {
      codes = [...codes.filter((c) => !(c.email === create.email && c.objet === create.objet)), create];
    },
    deleteMany: async ({ where }: { where: { email: string } }) => {
      codes = codes.filter((c) => c.email !== where.email);
    },
  },
  $transaction: async (fn: (tx: unknown) => Promise<unknown>) => fn(prisma),
} as unknown as PrismaService;
const mailer = { send: vi.fn(async (m: { to: string; subject: string; html: unknown }) => void envoyes.push(m)) } as unknown as Mailer;
const service = new DossiersService(prisma, mailer, {} as ImagesService);

/** Jeton du lien reçu par cette adresse */
const jetonRecu = (to: string) => decodeURIComponent(/jeton=([^"&]+)/.exec(String(envoyes.find((m) => m.to === to)!.html))![1]);

describe('invitation : renvoi du lien et correction de l’e-mail par le commercial', () => {
  beforeEach(() => {
    envoyes.length = 0;
    users = [
      { id: 1, nom: 'Rabe', prenom: 'Fidy', email: 'fidy@exemple.mh', compte: { id: 11, identifiant_externe: 'fidy@exemple.mh', mot_de_passe_hash: null } },
      { id: 2, nom: 'Rakoto', prenom: 'Hery', email: 'hery@exemple.mg', compte: { id: 12, identifiant_externe: 'hery@exemple.mg', mot_de_passe_hash: '$argon2id$...' } },
    ];
    codes = [{ email: 'fidy@exemple.mh', objet: 'invitation', code_hash: 'ancien', envoye_le: new Date(Date.now() - 3_600_000) }];
  });

  it('renvoie un nouveau lien qui remplace l’ancien, pas deux fois dans la minute', async () => {
    const r = await service.renvoyerInvitation(1);
    expect(r).toMatchObject({ id: 1, compte_active: false });
    expect(envoyes).toEqual([expect.objectContaining({ to: 'fidy@exemple.mh' })]);
    expect(String(envoyes[0].html)).toContain('QCM-26-0007');
    expect(codes).toEqual([expect.objectContaining({ email: 'fidy@exemple.mh', code_hash: empreinteInvitation('fidy@exemple.mh', jetonRecu('fidy@exemple.mh')) })]);

    await expect(service.renvoyerInvitation(1)).rejects.toBeInstanceOf(HttpException);
    expect(envoyes).toHaveLength(1);
  });

  it('corrige l’e-mail : compte et lien déplacés vers la nouvelle adresse, qui reçoit l’invitation', async () => {
    const r = await service.modifierEmail(1, { email: ' Fidy@Exemple.MG ' });
    expect(r).toMatchObject({ email: 'fidy@exemple.mg', invitation: 'envoyee' });
    expect(users[0].compte.identifiant_externe).toBe('fidy@exemple.mg');
    expect(codes.map((c) => c.email)).toEqual(['fidy@exemple.mg']); // l'ancien lien ne marche plus
    expect(codes[0].code_hash).toBe(empreinteInvitation('fidy@exemple.mg', jetonRecu('fidy@exemple.mg')));
    expect(envoyes.map((m) => m.to)).toEqual(['fidy@exemple.mg']);
  });

  it('refuse un e-mail déjà utilisé, et un client qui a déjà créé son mot de passe', async () => {
    const e = await service.modifierEmail(1, { email: 'hery@exemple.mg' }).catch((x: unknown) => x);
    expect(e).toBeInstanceOf(ConflictException);
    expect((e as Error).message).toContain('Hery Rakoto');
    expect(users[0].email).toBe('fidy@exemple.mh');

    await expect(service.renvoyerInvitation(2)).rejects.toBeInstanceOf(ConflictException);
    await expect(service.modifierEmail(2, { email: 'nouveau@exemple.mg' })).rejects.toBeInstanceOf(ConflictException);
    expect(envoyes).toHaveLength(0);
  });
});
