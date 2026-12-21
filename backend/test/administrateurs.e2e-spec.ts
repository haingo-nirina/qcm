import { Test } from '@nestjs/testing';
import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { AdministrateursModule } from '../src/administrateurs/administrateurs.module.js';
import { AdministrateursService } from '../src/administrateurs/administrateurs.service.js';
import { AuthAdminModule } from '../src/auth-admin/auth-admin.module.js';
import { hacherMotDePasse } from '../src/auth-admin/auth-admin.service.js';
import { configurerApp } from '../src/commun/configurer-app.js';
import { PrismaModule } from '../src/prisma/prisma.module.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

const ORIGINE = 'http://localhost:3000';
const MDP = 'mot-de-passe-solide-42';

type Admin = { id: number; nom: string; email: string; role: 'admin' | 'moderateur' | 'partenaire'; pays_ids: number[]; actif: boolean; mot_de_passe_hash: string; derniere_connexion: Date | null; created_at: Date };
type Session = { id: number; administrateur_id: number; jeton_hash: string; expire_le: Date };

let admins: Admin[] = [];
let sessions: Session[] = [];
type Where = { id?: number | { not: number }; email?: string; role?: string; actif?: boolean; administrateur_id?: number; jeton_hash?: string; expire_le?: { lt: Date } };
const correspond = (a: Admin, w: Where) =>
  (w.id === undefined || (typeof w.id === 'number' ? a.id === w.id : a.id !== w.id.not)) &&
  (w.email === undefined || a.email === w.email) &&
  (w.role === undefined || a.role === w.role) &&
  (w.actif === undefined || a.actif === w.actif);

/** Base en mémoire : comptes et sessions. */
const prisma = {
  administrateur: {
    findUnique: async ({ where }: { where: Where }) => admins.find((a) => correspond(a, where)) ?? null,
    findMany: async () => [...admins].sort((a, b) => a.nom.localeCompare(b.nom)),
    count: async ({ where }: { where: Where }) => admins.filter((a) => correspond(a, where)).length,
    create: async ({ data }: { data: Omit<Admin, 'id' | 'actif' | 'derniere_connexion' | 'created_at' | 'pays_ids'> & { pays_ids?: number[] } }) => {
      if (admins.some((a) => a.email === data.email)) {
        const { Prisma } = await import('../src/generated/prisma/client.js');
        throw new Prisma.PrismaClientKnownRequestError('unique', { code: 'P2002', clientVersion: 'test' });
      }
      const a = { id: admins.length + 1, actif: true, derniere_connexion: null, created_at: new Date(), ...data, pays_ids: data.pays_ids ?? [] };
      admins.push(a);
      return a;
    },
    update: async ({ where, data }: { where: { id: number }; data: Partial<Admin> }) => {
      if (data.email && admins.some((x) => x.email === data.email && x.id !== where.id)) {
        const { Prisma } = await import('../src/generated/prisma/client.js');
        throw new Prisma.PrismaClientKnownRequestError('unique', { code: 'P2002', clientVersion: 'test' });
      }
      const a = admins.find((x) => x.id === where.id)!;
      Object.assign(a, data);
      return { ...a };
    },
    delete: async ({ where }: { where: { id: number } }) => {
      admins = admins.filter((a) => a.id !== where.id);
      sessions = sessions.filter((x) => x.administrateur_id !== where.id); // onDelete: Cascade
    },
  },
  sessionAdmin: {
    create: async ({ data }: { data: Omit<Session, 'id'> }) => {
      const s = { id: sessions.length + 1, ...data };
      sessions.push(s);
      return s;
    },
    findUnique: async ({ where }: { where: { jeton_hash: string } }) => {
      const s = sessions.find((x) => x.jeton_hash === where.jeton_hash);
      return s ? { ...s, administrateur: admins.find((a) => a.id === s.administrateur_id)! } : null;
    },
    delete: async ({ where }: { where: { id: number } }) => {
      sessions = sessions.filter((s) => s.id !== where.id);
    },
    deleteMany: async ({ where }: { where: Where }) => {
      sessions = sessions.filter((s) =>
        where.administrateur_id !== undefined
          ? s.administrateur_id !== where.administrateur_id || (typeof where.id === 'object' && s.id === where.id.not)
        : where.jeton_hash ? s.jeton_hash !== where.jeton_hash
        : !(s.expire_le < where.expire_le!.lt),
      );
    },
  },
  /** Pays connus : 1 Chine, 2 Dubaï, 3 Inde, 4 Indonésie */
  pays: {
    count: async ({ where }: { where: { id: { in: number[] } } }) => where.id.in.filter((id) => id >= 1 && id <= 4).length,
    findMany: async () => [1, 2, 3, 4].map((id) => ({ id })),
  },
  $transaction: (arg: unknown): Promise<unknown> =>
    typeof arg === 'function' ? (arg as (tx: unknown) => Promise<unknown>)(prisma) : Promise.all(arg as Promise<unknown>[]),
};

describe('Gestion des administrateurs', () => {
  let app: NestExpressApplication;
  let hash: string;

  beforeAll(async () => {
    hash = await hacherMotDePasse(MDP);
    const module = await Test.createTestingModule({
      imports: [PrismaModule, AuthAdminModule, AdministrateursModule],
    })
      .overrideProvider(PrismaService)
      .useValue(prisma)
      .compile();
    app = module.createNestApplication<NestExpressApplication>();
    configurerApp(app);
    await app.init();
  });

  afterAll(() => app.close());

  beforeEach(() => {
    sessions = [];
    const base = { mot_de_passe_hash: hash, derniere_connexion: null, created_at: new Date(), actif: true, pays_ids: [] };
    admins = [
      { id: 1, nom: 'Hery', email: 'hery@qcm.mg', role: 'admin', ...base },
      { id: 2, nom: 'Mamy', email: 'mamy@qcm.mg', role: 'moderateur', ...base },
    ];
  });

  const connecter = async (email: string) => {
    const r = await request(app.getHttpServer())
      .post('/api/admin/auth/connexion').set('Origin', ORIGINE).send({ email, mot_de_passe: MDP });
    return ([] as string[]).concat(r.headers['set-cookie'] ?? [])[0];
  };
  const req = (cookie: string) => ({
    get: () => request(app.getHttpServer()).get('/api/admin/administrateurs').set('Cookie', cookie),
    post: (corps: object) => request(app.getHttpServer()).post('/api/admin/administrateurs').set('Origin', ORIGINE).set('Cookie', cookie).send(corps),
    patch: (id: number, corps: object) => request(app.getHttpServer()).patch(`/api/admin/administrateurs/${id}`).set('Origin', ORIGINE).set('Cookie', cookie).send(corps),
    supprimer: (id: number) => request(app.getHttpServer()).delete(`/api/admin/administrateurs/${id}`).set('Origin', ORIGINE).set('Cookie', cookie),
    profil: (corps: object) => request(app.getHttpServer()).patch('/api/admin/profil').set('Origin', ORIGINE).set('Cookie', cookie).send(corps),
    motDePasse: (corps: object) => request(app.getHttpServer()).post('/api/admin/profil/mot-de-passe').set('Origin', ORIGINE).set('Cookie', cookie).send(corps),
  });
  const seConnecter = (email: string, mot_de_passe: string) =>
    request(app.getHttpServer()).post('/api/admin/auth/connexion').set('Origin', ORIGINE).send({ email, mot_de_passe });

  it('liste les comptes sans jamais exposer le hash', async () => {
    const r = await req(await connecter('hery@qcm.mg')).get().expect(200);
    expect(r.body).toHaveLength(2);
    expect(JSON.stringify(r.body)).not.toMatch(/mot_de_passe|argon2/);
  });

  it('refuse l’accès à un modérateur (403)', async () => {
    const cookie = await connecter('mamy@qcm.mg');
    const r = await req(cookie).get().expect(403);
    expect(r.body.message).toBe('Accès réservé aux administrateurs.');
    await req(cookie).post({ nom: 'Pirate', email: 'p@x.mg', role: 'admin', mot_de_passe: 'x'.repeat(12) }).expect(403);
  });

  it('crée un compte (e-mail normalisé, mot de passe haché) qui peut ensuite se connecter', async () => {
    const r = await req(await connecter('hery@qcm.mg'))
      .post({ nom: ' Soa ', email: 'SOA@qcm.mg', role: 'moderateur', mot_de_passe: 'provisoire-1234' })
      .expect(201);
    expect(r.body).toMatchObject({ nom: 'Soa', email: 'soa@qcm.mg', role: 'moderateur', actif: true });
    expect(admins[2].mot_de_passe_hash).toMatch(/^\$argon2id\$/);
    const s = await request(app.getHttpServer())
      .post('/api/admin/auth/connexion').set('Origin', ORIGINE).send({ email: 'soa@qcm.mg', mot_de_passe: 'provisoire-1234' });
    expect(s.status).toBe(200);
  });

  it('refuse un mot de passe provisoire trop court et un e-mail déjà pris', async () => {
    const cookie = await connecter('hery@qcm.mg');
    const a = await req(cookie).post({ nom: 'Soa', email: 'soa@qcm.mg', role: 'admin', mot_de_passe: 'court' }).expect(400);
    expect(a.body.message).toBe('Le mot de passe provisoire doit faire au moins 12 caractères.');
    const b = await req(cookie).post({ nom: 'Doublon', email: 'mamy@qcm.mg', role: 'admin', mot_de_passe: 'x'.repeat(12) }).expect(409);
    expect(b.body.message).toBe('Un compte existe déjà avec cet e-mail.');
  });

  it('change le rôle d’un autre compte', async () => {
    await req(await connecter('hery@qcm.mg')).patch(2, { role: 'admin' }).expect(200);
    expect(admins[1].role).toBe('admin');
  });

  it('interdit de modifier son propre rôle ou de se désactiver', async () => {
    const cookie = await connecter('hery@qcm.mg');
    const a = await req(cookie).patch(1, { role: 'moderateur' }).expect(403);
    expect(a.body.message).toBe('Vous ne pouvez pas modifier votre propre rôle.');
    const b = await req(cookie).patch(1, { actif: false }).expect(403);
    expect(b.body.message).toBe('Vous ne pouvez pas désactiver votre propre compte.');
  });

  it('désactiver un compte le déconnecte immédiatement', async () => {
    admins[1].role = 'admin';
    const cookieMamy = await connecter('mamy@qcm.mg');
    const cookieHery = await connecter('hery@qcm.mg');
    // Mamy (admin) désactive Hery : autorisé, il reste Mamy
    await req(cookieMamy).patch(1, { actif: false }).expect(200);
    // Les sessions de Hery sont fermées : son cookie ne marche plus
    expect(sessions.some((s) => s.administrateur_id === 1)).toBe(false);
    await req(cookieHery).get().expect(401);
  });

  it('refuse de retirer le dernier administrateur actif (cas de deux admins agissant en même temps)', async () => {
    // Par HTTP, l'auteur de la requête est lui-même admin actif : la règle sert de filet de sécurité
    // quand deux admins se rétrogradent simultanément. On l'appelle donc directement sur le service.
    const service = app.get(AdministrateursService);
    const auteurDejaRetrograde = { ...admins[1], id: 99 };
    await expect(service.modifier(1, { role: 'moderateur' }, auteurDejaRetrograde)).rejects.toThrow(
      'Il doit rester au moins un administrateur actif.',
    );
    await expect(service.modifier(1, { actif: false }, auteurDejaRetrograde)).rejects.toThrow(
      'Il doit rester au moins un administrateur actif.',
    );
    expect(admins[0]).toMatchObject({ role: 'admin', actif: true });
  });

  it('refuse les champs non prévus (ex. le hash du mot de passe par PATCH)', async () => {
    await req(await connecter('hery@qcm.mg')).patch(2, { mot_de_passe_hash: 'x' }).expect(400);
  });

  it('modifie le nom et l’e-mail d’un compte (e-mail normalisé, doublon refusé)', async () => {
    const cookie = await connecter('hery@qcm.mg');
    const r = await req(cookie).patch(2, { nom: ' Mamy R. ', email: 'MAMY.R@qcm.mg' }).expect(200);
    expect(r.body).toMatchObject({ nom: 'Mamy R.', email: 'mamy.r@qcm.mg' });
    const d = await req(cookie).patch(2, { email: 'hery@qcm.mg' }).expect(409);
    expect(d.body.message).toBe('Un compte existe déjà avec cet e-mail.');
  });

  it('réinitialise le mot de passe d’un compte et le déconnecte, mais pas le sien', async () => {
    const cookieMamy = await connecter('mamy@qcm.mg');
    const cookie = await connecter('hery@qcm.mg');
    await req(cookie).patch(2, { mot_de_passe: 'nouveau-provisoire-1' }).expect(200);
    expect(sessions.some((s) => s.administrateur_id === 2)).toBe(false);
    await request(app.getHttpServer()).get('/api/admin/auth/session').set('Cookie', cookieMamy).expect(401);
    await seConnecter('mamy@qcm.mg', MDP).expect(401);
    await seConnecter('mamy@qcm.mg', 'nouveau-provisoire-1').expect(200);
    const moi = await req(cookie).patch(1, { mot_de_passe: 'nouveau-provisoire-1' }).expect(403);
    expect(moi.body.message).toBe('Changez votre propre mot de passe depuis « Mon profil ».');
  });

  it('supprime un compte, mais ni le sien ni le dernier administrateur actif', async () => {
    const cookie = await connecter('hery@qcm.mg');
    await req(cookie).supprimer(2).expect(204);
    expect(admins.map((a) => a.id)).toEqual([1]);
    await req(cookie).supprimer(2).expect(404);
    const moi = await req(cookie).supprimer(1).expect(403);
    expect(moi.body.message).toBe('Vous ne pouvez pas supprimer votre propre compte.');
    const service = app.get(AdministrateursService);
    await expect(service.supprimer(1, { ...admins[0], id: 99 })).rejects.toThrow('Il doit rester au moins un administrateur actif.');
  });

  it('un modérateur ne peut pas supprimer de compte', async () => {
    await req(await connecter('mamy@qcm.mg')).supprimer(1).expect(403);
    expect(admins).toHaveLength(2);
  });

  describe('Mon profil (tous les rôles)', () => {
    it('chaque rôle modifie son propre nom, et rien d’autre', async () => {
      admins[1].role = 'partenaire';
      const cookie = await connecter('mamy@qcm.mg');
      const r = await req(cookie).profil({ nom: ' Mamy Rabe ' }).expect(200);
      expect(r.body).toMatchObject({ id: 2, nom: 'Mamy Rabe', role: 'partenaire' });
      expect(JSON.stringify(r.body)).not.toMatch(/mot_de_passe/);
      await req(cookie).profil({ nom: 'X', role: 'admin' }).expect(400);
      expect(admins[1].role).toBe('partenaire');
      const court = await req(cookie).profil({ nom: 'X' }).expect(400);
      expect(court.body.message).toBe('Le nom est obligatoire.');
    });

    it('change son mot de passe avec l’actuel, et ferme ses autres sessions', async () => {
      const autreNavigateur = await connecter('mamy@qcm.mg');
      const cookie = await connecter('mamy@qcm.mg');
      await req(cookie).motDePasse({ mot_de_passe_actuel: MDP, nouveau_mot_de_passe: 'tout-nouveau-mdp-99' }).expect(204);
      await request(app.getHttpServer()).get('/api/admin/auth/session').set('Cookie', cookie).expect(200);
      await request(app.getHttpServer()).get('/api/admin/auth/session').set('Cookie', autreNavigateur).expect(401);
      await seConnecter('mamy@qcm.mg', 'tout-nouveau-mdp-99').expect(200);
    });

    it('refuse un mot de passe actuel faux, un nouveau trop court ou identique', async () => {
      const cookie = await connecter('mamy@qcm.mg');
      const faux = await req(cookie).motDePasse({ mot_de_passe_actuel: 'mauvais', nouveau_mot_de_passe: 'tout-nouveau-mdp-99' }).expect(400);
      expect(faux.body.message).toBe('Le mot de passe actuel est incorrect.');
      const court = await req(cookie).motDePasse({ mot_de_passe_actuel: MDP, nouveau_mot_de_passe: 'court' }).expect(400);
      expect(court.body.message).toBe('Le nouveau mot de passe doit faire au moins 12 caractères.');
      const pareil = await req(cookie).motDePasse({ mot_de_passe_actuel: MDP, nouveau_mot_de_passe: MDP }).expect(400);
      expect(pareil.body.message).toBe('Le nouveau mot de passe doit être différent de l’actuel.');
      await seConnecter('mamy@qcm.mg', MDP).expect(200);
    });

    it('exige d’être connecté', async () => {
      await request(app.getHttpServer()).patch('/api/admin/profil').set('Origin', ORIGINE).send({ nom: 'Pirate' }).expect(401);
    });
  });

  it('crée un partenaire limité à ses pays, puis change ses pays', async () => {
    const cookie = await connecter('hery@qcm.mg');
    const r = await req(cookie)
      .post({ nom: 'Li', email: 'li@qcm.mg', role: 'partenaire', mot_de_passe: 'provisoire-1234', pays_ids: [1] })
      .expect(201);
    expect(r.body).toMatchObject({ role: 'partenaire', pays_ids: [1] });
    await req(cookie).patch(r.body.id, { pays_ids: [4, 1] }).expect(200);
    expect(admins[2].pays_ids).toEqual([1, 4]);
    const vide = await req(cookie).patch(r.body.id, { pays_ids: [] }).expect(400);
    expect(vide.body.message).toBe('Cochez au moins un pays pour un partenaire.');
    expect(admins[2].pays_ids).toEqual([1, 4]);
  });

  it('refuse de créer un partenaire sans pays ; les autres rôles n’ont pas de pays', async () => {
    const cookie = await connecter('hery@qcm.mg');
    const r = await req(cookie)
      .post({ nom: 'Li', email: 'li@qcm.mg', role: 'partenaire', mot_de_passe: 'provisoire-1234' })
      .expect(400);
    expect(r.body.message).toBe('Cochez au moins un pays pour un partenaire.');
    const m = await req(cookie)
      .post({ nom: 'Tiana', email: 'tiana@qcm.mg', role: 'moderateur', mot_de_passe: 'provisoire-1234', pays_ids: [2] })
      .expect(201);
    expect(m.body.pays_ids).toEqual([]);
  });

  it('un compte qui devient partenaire reçoit tous les pays', async () => {
    const cookie = await connecter('hery@qcm.mg');
    await req(cookie).patch(2, { role: 'partenaire' }).expect(200);
    expect(admins[1]).toMatchObject({ role: 'partenaire', pays_ids: [1, 2, 3, 4] });
  });

  it('refuse un pays inconnu ou en double', async () => {
    const cookie = await connecter('hery@qcm.mg');
    const a = await req(cookie).patch(2, { pays_ids: [99] }).expect(400);
    expect(a.body.message).toBe('Pays inconnu.');
    const b = await req(cookie).patch(2, { pays_ids: [1, 1] }).expect(400);
    expect(b.body.message).toBe('Un pays est en double.');
  });
});
