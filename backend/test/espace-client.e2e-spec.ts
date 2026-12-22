import { ConfigModule } from '@nestjs/config';
import { InMemoryMailTransport, MailModule } from '@nestjs/mail';
import { Test } from '@nestjs/testing';
import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { AuthClientModule } from '../src/auth-visiteur/auth-client.module.js';
import { AuthVisiteurModule } from '../src/auth-visiteur/auth-visiteur.module.js';
import { nouvelleInvitation } from '../src/auth-visiteur/invitation.js';
import { DossiersModule } from '../src/dossiers/dossiers.module.js';
import { EspaceClientModule } from '../src/espace-client/espace-client.module.js';
import { ImagesService } from '../src/images/images.service.js';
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
/** Dossier tel qu'en base, champs internes compris (référence de paiement, bon de réception…). */
type D = { id: number; numero: string; utilisateur_id: number; statut: string; pays_id: number | null; updated_at: Date; reference_paiement: string | null; numero_bon_reception: string | null; date_dedouanement: Date | null };
let dossiers: D[] = [];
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
  dossier: {
    /** Applique le filtre (une clé à undefined ne filtre pas, comme Prisma) puis ne renvoie que les champs du select. */
    findMany: async ({ where, select }: { where: Record<string, unknown>; select: Record<string, unknown> }) =>
      dossiers
        .filter((d) => Object.entries(where).every(([k, v]) => v === undefined || d[k as keyof D] === v))
        .sort((a, b) => b.updated_at.getTime() - a.updated_at.getTime())
        .map((d) => Object.fromEntries(Object.keys(select).filter((k) => k in d).map((k) => [k, d[k as keyof D]]))),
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

describe('Espace client : invitation du commercial, connexion, mot de passe oublié', () => {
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
        DossiersModule,
      ],
    })
      .overrideProvider(PrismaService).useValue(prisma)
      .overrideProvider(ImagesService).useValue({})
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
    dossiers = [];
    boite.clear();
  });

  const post = (url: string, corps: object) => request(app.getHttpServer()).post(`/api/auth/${url}`).set('Origin', ORIGINE).send(corps);
  const MDP = 'motdepasse123';
  /** Code à 8 chiffres du dernier e-mail reçu par cette adresse (il est en tête du sujet). */
  const dernierCode = (email: string) => {
    return /^(\d{8})/.exec(String(boite.find({ to: email })?.subject))?.[1] ?? '';
  };
  /** Simule le temps qui passe : le code a été envoyé il y a plus d'une minute. */
  const vieillir = () => codes.forEach((o) => (o.envoye_le = new Date(Date.now() - 61_000)));

  /** Compte ouvert par le commercial avec un dossier : utilisateur, compte « email » sans mot de passe, lien d'invitation. */
  function compteInvite(email = 'hery@exemple.mg') {
    const u: U = { id: ++seq, nom: 'Rakoto', prenom: 'Hery', societe: null, telephone_whatsapp: null, shipping_mark: null, email, photo_url: null, bloque: false };
    users.push(u);
    comptes.push({ id: ++seq, utilisateur_id: u.id, fournisseur: 'email', identifiant_externe: email, mot_de_passe_hash: null });
    const { jeton, ligne } = nouvelleInvitation(email);
    codes.push({ id: ++seq, email, objet: 'invitation', inscription: null, ...ligne });
    return { u, jeton };
  }
  /** Le client invité choisit son mot de passe depuis le lien ; renvoie la réponse (session ouverte). */
  async function activer(email = 'hery@exemple.mg') {
    const { jeton } = compteInvite(email);
    return post('invitation/activer', { email, jeton, mot_de_passe: MDP }).expect(200);
  }

  it('l’inscription libre n’existe plus : le compte est ouvert par le commercial', async () => {
    await post('inscription', { email: 'hery@exemple.mg' }).expect(404);
    await post('inscription/confirmer', { email: 'hery@exemple.mg', code: '12345678' }).expect(404);
    await post('code/renvoyer', { email: 'hery@exemple.mg', objet: 'inscription' }).expect(400);
  });

  it('lien d’invitation : le client choisit son mot de passe et il est connecté ; le lien ne sert qu’une fois', async () => {
    const { u, jeton } = compteInvite();
    // Sans mot de passe, la connexion échoue (message générique)
    await post('connexion', { email: 'hery@exemple.mg', mot_de_passe: MDP }).expect(401);

    const r = await post('invitation/activer', { email: ' Hery@Exemple.MG', jeton, mot_de_passe: MDP }).expect(200);
    expect(r.body.utilisateur).toMatchObject({ id: u.id, email: 'hery@exemple.mg' });
    expect(r.headers['set-cookie']?.[0]).toMatch(/^qcm_session=.+HttpOnly/);
    expect(comptes[0].mot_de_passe_hash).toMatch(/^\$argon2id\$/);
    expect(codes).toHaveLength(0);

    const encore = await post('invitation/activer', { email: 'hery@exemple.mg', jeton, mot_de_passe: 'autre-mdp-789' }).expect(400);
    expect(encore.body.message).toContain('Mot de passe oublié');
    await post('connexion', { email: 'hery@exemple.mg', mot_de_passe: MDP }).expect(200);
  });

  it('lien d’invitation refusé : jeton faux, lien expiré, mot de passe trop court, requête hors du site', async () => {
    const { jeton } = compteInvite();
    const faux = jeton.startsWith('A') ? `B${jeton.slice(1)}` : `A${jeton.slice(1)}`;
    await post('invitation/activer', { email: 'hery@exemple.mg', jeton: faux, mot_de_passe: MDP }).expect(400);
    await post('invitation/activer', { email: 'autre@exemple.mg', jeton, mot_de_passe: MDP }).expect(400);
    const court = await post('invitation/activer', { email: 'hery@exemple.mg', jeton, mot_de_passe: 'court' }).expect(400);
    expect(JSON.stringify(court.body)).toContain('8 caractères');
    await request(app.getHttpServer()).post('/api/auth/invitation/activer').send({ email: 'hery@exemple.mg', jeton, mot_de_passe: MDP }).expect(403);

    codes[0].expire_le = new Date(Date.now() - 1000);
    await post('invitation/activer', { email: 'hery@exemple.mg', jeton, mot_de_passe: MDP }).expect(400);
    expect(comptes[0].mot_de_passe_hash).toBeNull();
  });

  it('connexion par e-mail et mot de passe', async () => {
    await activer();
    const ok = await post('connexion', { email: ' HERY@exemple.mg', mot_de_passe: MDP }).expect(200);
    expect(ok.body.utilisateur.shipping_mark).toBeNull();
    const cookie = ok.headers['set-cookie']![0].split(';')[0];
    const s = await request(app.getHttpServer()).get('/api/auth/session').set('Cookie', cookie).expect(200);
    expect(s.body).toMatchObject({ methode: 'email', compte_client: true, utilisateur: { email: 'hery@exemple.mg' } });

    const ko = await post('connexion', { email: 'hery@exemple.mg', mot_de_passe: 'mauvais-mdp' }).expect(401);
    expect(ko.body.message).toBe('E-mail ou mot de passe incorrect.');
    await post('connexion', { email: 'inconnu@exemple.mg', mot_de_passe: 'peu-importe' }).expect(401);
    await request(app.getHttpServer()).post('/api/auth/connexion').send({ email: 'hery@exemple.mg', mot_de_passe: MDP }).expect(403);
  });

  it('mot de passe oublié : code par e-mail, nouveau mot de passe, anciennes sessions fermées', async () => {
    await activer();
    expect(sessions).toHaveLength(1);
    boite.clear();

    await post('mot-de-passe-oublie', { email: 'inconnu@exemple.mg' }).expect(204);
    expect(boite.mails).toHaveLength(0); // même réponse, mais aucun e-mail

    await post('mot-de-passe-oublie', { email: 'hery@exemple.mg' }).expect(204);
    await post('mot-de-passe-oublie', { email: 'hery@exemple.mg' }).expect(204); // trop rapproché : ignoré sans erreur
    expect(boite.mails).toHaveLength(1);
    const code = dernierCode('hery@exemple.mg');

    await post('mot-de-passe/reinitialiser', { email: 'hery@exemple.mg', code, mot_de_passe: 'nouveau-mdp-456' }).expect(200);
    expect(sessions).toHaveLength(1); // l'ancienne session est fermée, la nouvelle ouverte
    await post('connexion', { email: 'hery@exemple.mg', mot_de_passe: MDP }).expect(401);
    await post('connexion', { email: 'hery@exemple.mg', mot_de_passe: 'nouveau-mdp-456' }).expect(200);
    // Le code ne sert qu'une fois
    await post('mot-de-passe/reinitialiser', { email: 'hery@exemple.mg', code, mot_de_passe: 'encore-un-autre' }).expect(400);
  });

  it('mot de passe oublié avant d’avoir ouvert le lien d’invitation : le compte est activé, le lien supprimé', async () => {
    compteInvite();
    await post('mot-de-passe-oublie', { email: 'hery@exemple.mg' }).expect(204);
    await post('mot-de-passe/reinitialiser', { email: 'hery@exemple.mg', code: dernierCode('hery@exemple.mg'), mot_de_passe: MDP }).expect(200);
    expect(comptes[0].mot_de_passe_hash).toMatch(/^\$argon2id\$/);
    expect(codes).toHaveLength(0);
  });

  it('compte les codes faux et invalide le code après 5 essais', async () => {
    await activer();
    await post('mot-de-passe-oublie', { email: 'hery@exemple.mg' }).expect(204);
    const bon = dernierCode('hery@exemple.mg');
    const faux = bon === '00000000' ? '11111111' : '00000000';
    const corps = (code: string) => ({ email: 'hery@exemple.mg', code, mot_de_passe: 'nouveau-mdp-456' });
    const r = await post('mot-de-passe/reinitialiser', corps(faux)).expect(400);
    expect(r.body.message).toBe('Code incorrect. Il vous reste 4 essais.');
    for (let i = 0; i < 4; i++) await post('mot-de-passe/reinitialiser', corps(faux)).expect(400);
    const fin = await post('mot-de-passe/reinitialiser', corps(bon)).expect(400);
    expect(fin.body.message).toContain('expiré');
    await post('mot-de-passe/reinitialiser', corps('12ab5678')).expect(400);
  });

  it('renvoie un nouveau code, pas plus d’une fois par minute', async () => {
    await activer();
    await post('mot-de-passe-oublie', { email: 'hery@exemple.mg' }).expect(204);
    const premier = dernierCode('hery@exemple.mg');
    const trop = await post('code/renvoyer', { email: 'hery@exemple.mg', objet: 'mot_de_passe' }).expect(429);
    expect(trop.body.message).toContain('Patientez');
    vieillir();
    await post('code/renvoyer', { email: 'hery@exemple.mg', objet: 'mot_de_passe' }).expect(200);
    const second = dernierCode('hery@exemple.mg');
    const corps = (code: string) => ({ email: 'hery@exemple.mg', code, mot_de_passe: 'nouveau-mdp-456' });
    if (second !== premier) await post('mot-de-passe/reinitialiser', corps(premier)).expect(400);
    await post('mot-de-passe/reinitialiser', corps(second)).expect(200);
  });

  it('étiquette PDF : réservée au client connecté, une fois son shipping mark attribué', async () => {
    await request(app.getHttpServer()).get('/api/espace-client/etiquette.pdf').expect(401);
    const c = await activer();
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

  it('mes dossiers : réservés au client connecté, qui ne voit que les siens, sans les informations internes', async () => {
    const liste = (cookie?: string, requete = '') => {
      const r = request(app.getHttpServer()).get(`/api/espace-client/dossiers${requete}`);
      return cookie ? r.set('Cookie', cookie) : r;
    };
    await liste().expect(401);
    await liste('qcm_session=jeton-invente').expect(401);

    const cookieDe = (r: request.Response) => r.headers['set-cookie']![0].split(';')[0];
    const hery = cookieDe(await activer('hery@exemple.mg'));
    const voisin = cookieDe(await activer('voisin@exemple.mg'));
    const [idHery, idVoisin] = [users[0].id, users[1].id];
    const dossier = (id: number, utilisateur_id: number, statut: string, jours: number): D => ({
      id, numero: `QCM-26-000${id}`, utilisateur_id, statut, pays_id: 1, updated_at: new Date(Date.now() - jours * 86_400_000),
      reference_paiement: 'PAY-SECRET', numero_bon_reception: 'BR-SECRET', date_dedouanement: new Date(),
    });
    dossiers = [dossier(1, idHery, 'attente_devis', 3), dossier(2, idVoisin, 'livre', 0), dossier(3, idHery, 'livre', 1)];

    // Chacun ne voit que ses dossiers, le plus récemment modifié en premier
    const r = await liste(hery).expect(200);
    expect(r.body.map((d: D) => d.numero)).toEqual(['QCM-26-0003', 'QCM-26-0001']);
    const v = await liste(voisin).expect(200);
    expect(v.body.map((d: D) => d.numero)).toEqual(['QCM-26-0002']);

    // Champs internes (partenaire, importation) et lien vers le compte jamais envoyés au client
    for (const champ of ['utilisateur_id', 'reference_paiement', 'numero_bon_reception', 'date_dedouanement']) {
      expect(r.body[0]).not.toHaveProperty(champ);
    }

    // Les filtres restent limités à ses propres dossiers
    const livres = await liste(hery, '?statut=livre').expect(200);
    expect(livres.body.map((d: D) => d.numero)).toEqual(['QCM-26-0003']);
    await liste(hery, '?statut=inconnu').expect(400);
    // Impossible de demander les dossiers d'un autre client par l'URL
    await liste(hery, `?utilisateur_id=${idVoisin}`).expect(400);

    // Après déconnexion, l'ancien cookie ne donne plus accès
    await request(app.getHttpServer()).post('/api/auth/deconnexion').set('Origin', ORIGINE).set('Cookie', hery).expect(204);
    await liste(hery).expect(401);
    await liste(voisin).expect(200);
  });
});
