import { ConfigModule } from '@nestjs/config';
import { InMemoryMailTransport, MailModule } from '@nestjs/mail';
import { Test } from '@nestjs/testing';
import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { AuthClientModule } from '../src/auth-visiteur/auth-client.module.js';
import { AuthVisiteurModule } from '../src/auth-visiteur/auth-visiteur.module.js';
import { EspaceClientModule } from '../src/espace-client/espace-client.module.js';
import { configurerApp } from '../src/commun/configurer-app.js';
import { Prisma } from '../src/generated/prisma/client.js';
import { PrismaModule } from '../src/prisma/prisma.module.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

const ORIGINE = 'http://localhost:3000';

type U = { id: number; nom: string; prenom: string | null; societe: string | null; telephone_whatsapp: string | null; shipping_mark: string | null; email: string; photo_url: string | null; bloque: boolean };
type C = { id: number; utilisateur_id: number; fournisseur: string; identifiant_externe: string; mot_de_passe_hash: string | null };
type O = { id: number; email: string; objet: string; code_hash: string; tentatives: number; inscription: unknown; expire_le: Date; envoye_le: Date };
type S = { id: number; utilisateur_id: number; jeton_hash: string; fournisseur: string; expire_le: Date };
let users: U[] = [];
let comptes: C[] = [];
let codes: O[] = [];
let sessions: S[] = [];
let seq = 0;

const conflit = (cible: string) =>
  new Prisma.PrismaClientKnownRequestError('unique', { code: 'P2002', clientVersion: 'test', meta: { target: [cible] } });

type CleCompte = { fournisseur_identifiant_externe?: { fournisseur: string; identifiant_externe: string }; id?: number };
const trouverCompte = (w: CleCompte) =>
  comptes.find((c) =>
    w.id !== undefined
      ? c.id === w.id
      : c.fournisseur === w.fournisseur_identifiant_externe!.fournisseur &&
        c.identifiant_externe === w.fournisseur_identifiant_externe!.identifiant_externe,
  );

const prisma: Record<string, unknown> = {
  utilisateur: {
    findUnique: async ({ where }: { where: { email: string } }) => users.find((u) => u.email === where.email) ?? null,
    create: async ({ data }: { data: Partial<U> }) => {
      if (users.some((u) => u.email === data.email)) throw conflit('email');
      if (data.shipping_mark && users.some((u) => u.shipping_mark === data.shipping_mark)) throw conflit('shipping_mark');
      const u = { id: ++seq, photo_url: null, bloque: false, prenom: null, societe: null, telephone_whatsapp: null, shipping_mark: null, ...data } as U;
      users.push(u);
      return u;
    },
    update: async ({ where, data }: { where: { id: number }; data: Partial<U> }) => Object.assign(users.find((u) => u.id === where.id)!, data),
  },
  compteSocial: {
    findFirst: async ({ where }: { where: { utilisateur_id: number; fournisseur: string } }) =>
      comptes.find((c) => c.utilisateur_id === where.utilisateur_id && c.fournisseur === where.fournisseur) ?? null,
    findUnique: async ({ where }: { where: CleCompte }) => {
      const c = trouverCompte(where);
      return c ? { ...c, utilisateur: users.find((u) => u.id === c.utilisateur_id)! } : null;
    },
    create: async ({ data }: { data: Omit<C, 'id'> }) => {
      if (trouverCompte({ fournisseur_identifiant_externe: data })) throw conflit('fournisseur');
      const c: C = { id: ++seq, ...data, mot_de_passe_hash: data.mot_de_passe_hash ?? null };
      comptes.push(c);
      return c;
    },
    update: async ({ where, data }: { where: { id: number }; data: Partial<C> }) => Object.assign(trouverCompte(where)!, data),
  },
  codeOtp: {
    findUnique: async ({ where }: { where: { email_objet: { email: string; objet: string } } }) =>
      codes.find((o) => o.email === where.email_objet.email && o.objet === where.email_objet.objet) ?? null,
    upsert: async ({ where, create, update }: { where: { email_objet: { email: string; objet: string } }; create: Omit<O, 'id'>; update: Partial<O> }) => {
      const o = codes.find((x) => x.email === where.email_objet.email && x.objet === where.email_objet.objet);
      if (o) return Object.assign(o, update);
      const n = { id: ++seq, ...create };
      codes.push(n);
      return n;
    },
    update: async ({ where, data }: { where: { id: number }; data: { tentatives: { increment: number } } }) => {
      const o = codes.find((x) => x.id === where.id)!;
      o.tentatives += data.tentatives.increment;
      return o;
    },
    delete: async ({ where }: { where: { id: number } }) => {
      codes = codes.filter((o) => o.id !== where.id);
    },
    deleteMany: async ({ where }: { where: { email?: string; objet?: string; expire_le?: { lt: Date } } }) => {
      codes = codes.filter((o) =>
        where.expire_le ? o.expire_le >= where.expire_le.lt : !(o.email === where.email && o.objet === where.objet),
      );
    },
  },
  sessionUtilisateur: {
    create: async ({ data }: { data: Omit<S, 'id'> }) => sessions.push({ id: ++seq, ...data }),
    deleteMany: async ({ where }: { where: { jeton_hash?: string; utilisateur_id?: number; expire_le?: { lt: Date } } }) => {
      sessions = sessions.filter((s) =>
        where.jeton_hash ? s.jeton_hash !== where.jeton_hash : where.utilisateur_id ? s.utilisateur_id !== where.utilisateur_id : true,
      );
    },
    findUnique: async ({ where }: { where: { jeton_hash: string } }) => {
      const s = sessions.find((x) => x.jeton_hash === where.jeton_hash);
      return s ? { ...s, utilisateur: users.find((u) => u.id === s.utilisateur_id)! } : null;
    },
  },
};
prisma.$transaction = async (arg: unknown) =>
  typeof arg === 'function' ? (arg as (tx: unknown) => Promise<unknown>)(prisma) : Promise.all(arg as Promise<unknown>[]);

describe('Espace client : inscription avec code OTP, shipping mark, connexion', () => {
  let app: NestExpressApplication;
  const boite = new InMemoryMailTransport();

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({ isGlobal: true }),
        PrismaModule,
        MailModule.forRoot({ transport: boite, from: 'QCM <no-reply@qcm.mg>' }),
        AuthVisiteurModule,
        AuthClientModule,
        EspaceClientModule,
      ],
    })
      .overrideProvider(PrismaService).useValue(prisma)
      .compile();
    app = module.createNestApplication<NestExpressApplication>();
    configurerApp(app);
    await app.init();
  });
  afterAll(() => app?.close());

  beforeEach(() => {
    users = [];
    comptes = [];
    codes = [];
    sessions = [];
    boite.clear();
  });

  const post = (url: string, corps: object) => request(app.getHttpServer()).post(`/api/auth/${url}`).set('Origin', ORIGINE).send(corps);
  const rakoto = { nom: 'Rakoto', prenom: 'Hery', email: 'Hery@Exemple.MG', societe: 'Socimex', telephone: '+261 34 12 345 67', mot_de_passe: 'motdepasse123' };
  /** Code à 8 chiffres du dernier e-mail reçu par cette adresse (il est en tête du sujet). */
  const dernierCode = (email: string) => {
    return /^(\d{8})/.exec(String(boite.find({ to: email })?.subject))?.[1] ?? '';
  };
  /** Simule le temps qui passe : le code a été envoyé il y a plus d'une minute. */
  const vieillir = () => codes.forEach((o) => (o.envoye_le = new Date(Date.now() - 61_000)));
  /** Inscription complète (formulaire puis code reçu par e-mail) ; renvoie la réponse de la confirmation. */
  async function inscrire(donnees = rakoto) {
    await post('inscription', donnees).expect(200);
    return post('inscription/confirmer', { email: donnees.email, code: dernierCode(donnees.email.toLowerCase()) }).expect(200);
  }

  it('envoie un code, puis crée le compte (sans shipping mark : attribué par le commercial) et connecte le client', async () => {
    const r = await post('inscription', rakoto).expect(200);
    expect(r.body.email).toBe('hery@exemple.mg');
    expect(users).toHaveLength(0); // aucun compte tant que le code n'est pas saisi
    const code = dernierCode('hery@exemple.mg');
    expect(code).toMatch(/^\d{8}$/);
    expect(codes[0].code_hash).not.toContain(code);

    const c = await post('inscription/confirmer', { email: rakoto.email, code }).expect(200);
    expect(c.body.utilisateur).toMatchObject({ nom: 'Rakoto', prenom: 'Hery', societe: 'Socimex', telephone_whatsapp: '+261 34 12 345 67', shipping_mark: null });
    expect(c.headers['set-cookie']?.[0]).toMatch(/^qcm_session=.+HttpOnly/);
    expect(comptes[0].mot_de_passe_hash).toMatch(/^\$argon2id\$/);
    expect(codes).toHaveLength(0);
    await vi.waitFor(() => expect(boite.mails.some((m) => String(m.subject).includes('votre espace client est prêt'))).toBe(true));
  });

  it('n’attribue aucun shipping mark, même à deux clients du même nom (père et fils Rakoto)', async () => {
    await inscrire();
    const r = await inscrire({ ...rakoto, email: 'fils@exemple.mg', prenom: 'Fidy' });
    expect(r.body.utilisateur.shipping_mark).toBeNull();
    expect(users.map((u) => u.shipping_mark)).toEqual([null, null]);
  });

  it('conserve le shipping mark déjà attribué', async () => {
    users.push({ id: ++seq, nom: 'Rakoto', prenom: null, societe: null, telephone_whatsapp: null, shipping_mark: 'RAKOTO-HERY-QCM', email: 'hery@exemple.mg', photo_url: null, bloque: false });
    const r = await inscrire();
    expect(r.body.utilisateur.shipping_mark).toBe('RAKOTO-HERY-QCM');
    await vi.waitFor(() => expect(boite.mails.some((m) => String(m.subject).includes('RAKOTO-HERY-QCM'))).toBe(true));
  });

  it('refuse un e-mail qui a déjà un compte', async () => {
    await inscrire();
    const r = await post('inscription', rakoto).expect(409);
    expect(r.body.message).toContain('existe déjà');
  });

  it('compte les codes faux et invalide le code après 5 essais', async () => {
    await post('inscription', rakoto).expect(200);
    const bon = dernierCode('hery@exemple.mg');
    const faux = bon === '00000000' ? '11111111' : '00000000';
    const r = await post('inscription/confirmer', { email: rakoto.email, code: faux }).expect(400);
    expect(r.body.message).toBe('Code incorrect. Il vous reste 4 essais.');
    for (let i = 0; i < 4; i++) await post('inscription/confirmer', { email: rakoto.email, code: faux }).expect(400);
    const fin = await post('inscription/confirmer', { email: rakoto.email, code: bon }).expect(400);
    expect(fin.body.message).toContain('expiré');
    expect(users).toHaveLength(0);
  });

  it('refuse un code expiré', async () => {
    await post('inscription', rakoto).expect(200);
    codes[0].expire_le = new Date(Date.now() - 1000);
    await post('inscription/confirmer', { email: rakoto.email, code: dernierCode('hery@exemple.mg') }).expect(400);
  });

  it('renvoie un nouveau code, pas plus d’une fois par minute', async () => {
    await post('inscription', rakoto).expect(200);
    const premier = dernierCode('hery@exemple.mg');
    const trop = await post('code/renvoyer', { email: rakoto.email, objet: 'inscription' }).expect(429);
    expect(trop.body.message).toContain('Patientez');
    vieillir();
    await post('code/renvoyer', { email: rakoto.email, objet: 'inscription' }).expect(200);
    expect(boite.mails).toHaveLength(2);
    const second = dernierCode('hery@exemple.mg');
    if (second !== premier) {
      await post('inscription/confirmer', { email: rakoto.email, code: premier }).expect(400);
    }
    await post('inscription/confirmer', { email: rakoto.email, code: second }).expect(200);
  });

  it('valide les champs du formulaire', async () => {
    const r = await post('inscription', { ...rakoto, societe: ' ', telephone: 'abc', mot_de_passe: 'court' }).expect(400);
    expect(JSON.stringify(r.body)).toContain('société');
    expect(JSON.stringify(r.body)).toContain('téléphone valide');
    expect(JSON.stringify(r.body)).toContain('8 caractères');
    await post('inscription/confirmer', { email: rakoto.email, code: '12ab5678' }).expect(400);
  });

  it('refuse une requête qui ne vient pas du site (CSRF)', async () => {
    await request(app.getHttpServer()).post('/api/auth/inscription').send(rakoto).expect(403);
  });

  it('connexion par e-mail et mot de passe', async () => {
    await inscrire();
    const ok = await post('connexion', { email: ' HERY@exemple.mg', mot_de_passe: rakoto.mot_de_passe }).expect(200);
    expect(ok.body.utilisateur.shipping_mark).toBeNull();
    const cookie = ok.headers['set-cookie']![0].split(';')[0];
    const s = await request(app.getHttpServer()).get('/api/auth/session').set('Cookie', cookie).expect(200);
    expect(s.body).toMatchObject({ methode: 'email', compte_client: true, utilisateur: { email: 'hery@exemple.mg' } });

    const ko = await post('connexion', { email: rakoto.email, mot_de_passe: 'mauvais-mdp' }).expect(401);
    expect(ko.body.message).toBe('E-mail ou mot de passe incorrect.');
    await post('connexion', { email: 'inconnu@exemple.mg', mot_de_passe: 'peu-importe' }).expect(401);
  });

  it('mot de passe oublié : code par e-mail, nouveau mot de passe, anciennes sessions fermées', async () => {
    await inscrire();
    expect(sessions).toHaveLength(1);
    boite.clear();

    await post('mot-de-passe-oublie', { email: 'inconnu@exemple.mg' }).expect(204);
    expect(boite.mails).toHaveLength(0); // même réponse, mais aucun e-mail

    await post('mot-de-passe-oublie', { email: rakoto.email }).expect(204);
    await post('mot-de-passe-oublie', { email: rakoto.email }).expect(204); // trop rapproché : ignoré sans erreur
    expect(boite.mails).toHaveLength(1);
    const code = dernierCode('hery@exemple.mg');

    await post('mot-de-passe/reinitialiser', { email: rakoto.email, code, mot_de_passe: 'nouveau-mdp-456' }).expect(200);
    expect(sessions).toHaveLength(1); // l'ancienne session est fermée, la nouvelle ouverte
    await post('connexion', { email: rakoto.email, mot_de_passe: rakoto.mot_de_passe }).expect(401);
    await post('connexion', { email: rakoto.email, mot_de_passe: 'nouveau-mdp-456' }).expect(200);
    // Le code ne sert qu'une fois
    await post('mot-de-passe/reinitialiser', { email: rakoto.email, code, mot_de_passe: 'encore-un-autre' }).expect(400);
  });

  it('complète le compte d’un visiteur déjà connecté avec Google (même e-mail)', async () => {
    users.push({ id: ++seq, nom: 'Hery Rakoto', prenom: null, societe: null, telephone_whatsapp: null, shipping_mark: null, email: 'hery@exemple.mg', photo_url: 'https://lh3/p', bloque: false });
    comptes.push({ id: ++seq, utilisateur_id: users[0].id, fournisseur: 'google', identifiant_externe: 'g-1', mot_de_passe_hash: null });
    const r = await inscrire();
    expect(users).toHaveLength(1);
    expect(r.body.utilisateur).toMatchObject({ id: users[0].id, shipping_mark: null, photo_url: 'https://lh3/p' });
    expect(comptes.map((c) => c.fournisseur).sort()).toEqual(['email', 'google']);
  });

  it('étiquette PDF : réservée au client connecté, une fois son shipping mark attribué', async () => {
    await request(app.getHttpServer()).get('/api/espace-client/etiquette.pdf').expect(401);
    const c = await inscrire();
    const cookie = c.headers['set-cookie']![0].split(';')[0];
    const attente = await request(app.getHttpServer()).get('/api/espace-client/etiquette.pdf').set('Cookie', cookie).expect(404);
    expect(attente.body.message).toContain('pas encore été attribué');
    users[0].shipping_mark = 'RAKOTO-QCM';
    const r = await request(app.getHttpServer())
      .get('/api/espace-client/etiquette.pdf')
      .set('Cookie', cookie)
      .buffer(true)
      .parse((res, fin) => {
        const morceaux: Buffer[] = [];
        res.on('data', (m: Buffer) => morceaux.push(m));
        res.on('end', () => fin(null, Buffer.concat(morceaux)));
      })
      .expect(200);
    expect(r.headers['content-type']).toBe('application/pdf');
    expect(r.headers['content-disposition']).toContain('etiquette-RAKOTO-QCM.pdf');
    expect((r.body as Buffer).subarray(0, 5).toString()).toBe('%PDF-');
  });
});
