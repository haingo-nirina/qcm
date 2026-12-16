import { BadRequestException, ConflictException } from '@nestjs/common';
import type { Mailer } from '@nestjs/mail';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { empreinteInvitation } from '../auth-visiteur/invitation.js';
import type { AdministrateurPublic } from '../auth-admin/auth-admin.service.js';
import type { ImagesService } from '../images/images.service.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import type { CreationDossierDto } from './dossiers.dto.js';
import { DossiersService } from './dossiers.service.js';

type U = { id: number; email: string; nom: string; prenom: string | null; shipping_mark: string | null };
type Compte = { utilisateur_id: number; mot_de_passe_hash: string | null };
type Base = {
  utilisateurs: U[];
  comptes: Compte[];
  invitations: { email: string; code_hash: string }[];
  dossiers: { id: number; numero: string; utilisateur_id: number; created_at: Date; etapes: { id: number; statut: string; administrateur_id?: number }[] }[];
};

let base: Base;
let echecDossier: boolean;
const ordre: string[] = [];
const envoyes: { to: string; subject: string; html: string }[] = [];
const corps = (i: number) => String(envoyes[i].html);

/** Base en mémoire : la transaction travaille sur une copie, validée seulement si tout réussit (tout ou rien). */
function client(b: Base) {
  const avecComptes = (u: U | undefined) =>
    u && { ...u, comptes_sociaux: b.comptes.filter((c) => c.utilisateur_id === u.id).map(({ mot_de_passe_hash }) => ({ mot_de_passe_hash })) };
  return {
    utilisateur: {
      findUnique: async ({ where }: { where: { email?: string; shipping_mark?: string } }) =>
        avecComptes(b.utilisateurs.find((u) => (where.email ? u.email === where.email : u.shipping_mark === where.shipping_mark))) ?? null,
      create: async ({ data }: { data: Omit<U, 'id'> }) => {
        ordre.push('utilisateur');
        const u = { ...data, id: b.utilisateurs.length + 100 };
        b.utilisateurs.push(u);
        return avecComptes(u);
      },
    },
    compteSocial: {
      create: async ({ data }: { data: { utilisateur_id: number } }) => {
        ordre.push('compte');
        b.comptes.push({ utilisateur_id: data.utilisateur_id, mot_de_passe_hash: null });
      },
    },
    codeOtp: {
      upsert: async ({ create }: { create: { email: string; code_hash: string } }) => {
        ordre.push('invitation');
        b.invitations = [...b.invitations.filter((i) => i.email !== create.email), { email: create.email, code_hash: create.code_hash }];
      },
    },
    dossier: {
      create: async ({ data }: { data: { numero: string; utilisateur_id: number; etapes: { create: { statut: string; administrateur_id?: number }[] } } }) => {
        ordre.push('dossier');
        if (echecDossier) throw new Error('panne pendant l’insertion du dossier');
        const d = {
          id: b.dossiers.length + 1,
          numero: data.numero,
          utilisateur_id: data.utilisateur_id,
          created_at: new Date('2026-12-12T00:00:00Z'),
          etapes: data.etapes.create.map((e, i) => ({ id: i + 1, ...e })),
        };
        b.dossiers.push(d);
        return d;
      },
      update: async ({ where, data }: { where: { id: number }; data: { numero: string } }) =>
        Object.assign(b.dossiers.find((d) => d.id === where.id)!, data),
      findUnique: async ({ where }: { where: { id: number } }) => {
        const d = b.dossiers.find((x) => x.id === where.id);
        return d && { ...d, pays: { nom: 'Chine' }, utilisateur: b.utilisateurs.find((u) => u.id === d.utilisateur_id) };
      },
    },
    etapeDossier: { update: async () => ({}) },
    administrateur: { findMany: async () => [] },
  };
}

const prisma = {
  $transaction: async <T>(fn: (tx: ReturnType<typeof client>) => Promise<T>) => {
    const copie = structuredClone(base);
    const r = await fn(client(copie));
    base = copie;
    return r;
  },
  get dossier() {
    return client(base).dossier;
  },
  get etapeDossier() {
    return client(base).etapeDossier;
  },
  get administrateur() {
    return client(base).administrateur;
  },
} as unknown as PrismaService;

const mailer = { send: vi.fn(async (m: { to: string; subject: string; html: string }) => void envoyes.push(m)) } as unknown as Mailer;
const service = new DossiersService(prisma, mailer, {} as ImagesService);
/** Commercial connecté qui crée le dossier */
const moi = { id: 7, nom: 'Commerciale', role: 'commercial' } as AdministrateurPublic;

const saisie = (d: Partial<CreationDossierDto>) =>
  ({
    numero: null,
    nom: null,
    prenom: null,
    societe: null,
    telephone: null,
    shipping_mark: null,
    notifier: true,
    email: '',
    ...d,
  }) as CreationDossierDto;

describe('création d’un dossier avec l’e-mail du client', () => {
  beforeEach(() => {
    echecDossier = false;
    ordre.length = 0;
    envoyes.length = 0;
    base = {
      utilisateurs: [{ id: 1, email: 'hery@exemple.mg', nom: 'Rakoto', prenom: 'Hery', shipping_mark: 'RAKOTO-QCM' }],
      comptes: [{ utilisateur_id: 1, mot_de_passe_hash: '$argon2id$...' }],
      invitations: [],
      dossiers: [],
    };
  });

  it('nouveau client : insère l’utilisateur puis le dossier rattaché à son id, et envoie le lien d’invitation', async () => {
    const r = await service.creer(saisie({ email: ' Fidy@Exemple.mg ', nom: 'Rabe', prenom: 'Fidy', shipping_mark: 'rabe fidy qcm' }), moi);

    expect(ordre).toEqual(['utilisateur', 'compte', 'invitation', 'dossier']);
    const u = base.utilisateurs.find((x) => x.email === 'fidy@exemple.mg')!;
    expect(u).toMatchObject({ nom: 'Rabe', shipping_mark: 'RABE-FIDY-QCM' });
    expect(base.dossiers[0]).toMatchObject({ utilisateur_id: u.id, numero: 'QCM-26-0001' });
    // L'historique garde qui a créé le dossier
    expect(base.dossiers[0].etapes).toEqual([{ id: 1, statut: 'creation_dossier', administrateur_id: 7 }]);
    expect(base.comptes).toContainEqual({ utilisateur_id: u.id, mot_de_passe_hash: null });
    expect(r.invitation).toBe('envoyee');

    // Un seul e-mail (l'invitation, pas l'e-mail de suivi), dont le lien correspond au jeton enregistré
    expect(envoyes).toHaveLength(1);
    expect(envoyes[0]).toMatchObject({ to: 'fidy@exemple.mg', subject: expect.stringContaining('créez votre mot de passe') });
    expect(corps(0)).toContain('QCM-26-0001');
    const jeton = decodeURIComponent(/jeton=([^"&]+)/.exec(corps(0))![1]);
    expect(base.invitations).toEqual([{ email: 'fidy@exemple.mg', code_hash: empreinteInvitation('fidy@exemple.mg', jeton) }]);
  });

  it('client existant avec mot de passe : dossier rattaché, pas de nouveau compte ni d’invitation', async () => {
    const r = await service.creer(saisie({ email: 'hery@exemple.mg', nom: 'Ignoré' }), moi);
    expect(ordre).toEqual(['dossier']);
    expect(base.dossiers[0].utilisateur_id).toBe(1);
    expect(base.utilisateurs).toHaveLength(1);
    expect(r.invitation).toBeNull();
    expect(envoyes.map((m) => m.subject)).not.toContainEqual(expect.stringContaining('mot de passe'));
  });

  it('tout ou rien : si l’insertion du dossier échoue, le client n’est pas créé', async () => {
    echecDossier = true;
    await expect(service.creer(saisie({ email: 'nouveau@exemple.mg', nom: 'Rabe' }), moi)).rejects.toThrow('panne');
    expect(ordre).toEqual(['utilisateur', 'compte', 'invitation', 'dossier']);
    expect(base.utilisateurs).toHaveLength(1);
    expect(base.comptes).toHaveLength(1);
    expect(base.invitations).toHaveLength(0);
    expect(envoyes).toHaveLength(0);
  });

  it('nouveau client sans nom, ou avec un shipping mark déjà pris : rien n’est enregistré', async () => {
    await expect(service.creer(saisie({ email: 'nouveau@exemple.mg' }), moi)).rejects.toBeInstanceOf(BadRequestException);
    await expect(service.creer(saisie({ email: 'nouveau@exemple.mg', nom: 'Rabe', shipping_mark: 'rakoto-qcm' }), moi)).rejects.toBeInstanceOf(
      ConflictException,
    );
    expect(base.utilisateurs).toHaveLength(1);
    expect(base.dossiers).toHaveLength(0);
  });
});
