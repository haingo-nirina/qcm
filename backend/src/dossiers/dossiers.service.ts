import { randomUUID } from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { Mailer } from '@nestjs/mail';
import { mailInvitationClient, mailShippingMarkAttribue } from '../auth-visiteur/auth-client.mails.js';
import { DUREE_INVITATION_JOURS, lienInvitation, nouvelleInvitation } from '../auth-visiteur/invitation.js';
import { erreurShippingMark, normaliserShippingMark } from '../auth-visiteur/shipping-mark.js';
import type { AdministrateurPublic } from '../auth-admin/auth-admin.service.js';
import { Prisma, type StatutDossier, type TypePiece } from '../generated/prisma/client.js';
import { ImagesService } from '../images/images.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type {
  CommercialDto,
  CreationDossierDto,
  EmailClientDto,
  FiltresDossiersDto,
  ImportationDto,
  PartenaireDto,
  ShippingMarkDto,
  SuiviDto,
} from './dossiers.dto.js';
import { mailEtapeDossier, mailRelaisEquipe } from './dossiers.mails.js';
import {
  calculerStatut,
  type ChampsStatut,
  LIBELLES_STATUT,
  ORDRE_STATUTS,
  perimetrePays,
  rang,
  RELAIS,
  ROLES_SECTION,
  type Section,
  SECTION_PIECE,
  sectionOuverte,
} from './dossiers.statut.js';

/**
 * Ce que le client voit de son dossier : jamais l'identifiant d'un autre client, ni les références
 * internes (paiement fournisseur, bon de réception, remise de la marchandise, acceptation).
 */
const VUE_CLIENT = {
  id: true,
  numero: true,
  pays: { select: { id: true, code: true, nom: true } },
  contenu: true,
  statut: true,
  mode_expedition: true,
  cbm: true,
  numero_devis: true,
  date_devis: true,
  date_acceptation: true,
  date_reception: true,
  nombre_cartons: true,
  poids_kg: true,
  volume_m3: true,
  photo_url: true,
  depart_estime: true,
  connaissement: true,
  date_arrivee_port: true,
  date_entreposage: true,
  date_livraison: true,
  date_recuperation: true,
  arrivee_estimee: true,
  information: true,
  created_at: true,
  updated_at: true,
  etapes: { select: { statut: true, date: true }, orderBy: { date: 'asc' } },
} satisfies Prisma.DossierSelect;

const CLIENT = {
  select: { id: true, nom: true, prenom: true, societe: true, email: true, telephone_whatsapp: true, shipping_mark: true },
} as const;

/** Liste « Clients » : compte_active = le client a choisi son mot de passe (sinon invitation en attente). Jamais le hash. */
const CLIENT_ADMIN = {
  ...CLIENT.select,
  bloque: true,
  created_at: true,
  _count: { select: { dossiers: true } },
  comptes_sociaux: { where: { fournisseur: 'email' }, select: { mot_de_passe_hash: true } },
} satisfies Prisma.UtilisateurSelect;

const versClientAdmin = ({ _count, comptes_sociaux, ...c }: Prisma.UtilisateurGetPayload<{ select: typeof CLIENT_ADMIN }>) => ({
  ...c,
  nombre_dossiers: _count.dossiers,
  compte_active: comptes_sociaux.some((x) => x.mot_de_passe_hash !== null),
});

const VUE_ADMIN = {
  pays: true,
  utilisateur: CLIENT,
  // Avec le membre de l'équipe qui a créé le dossier ou validé chaque statut
  etapes: { include: { administrateur: { select: { id: true, nom: true, role: true } } }, orderBy: { date: 'asc' } },
  // Jamais le contenu du fichier dans les listes : il se télécharge à part
  pieces: { select: { type: true, nom_fichier: true, type_mime: true, taille: true, created_at: true }, orderBy: { type: 'asc' } },
} satisfies Prisma.DossierInclude;

type DossierLu = Prisma.DossierGetPayload<{ include: typeof VUE_ADMIN }>;

/** Pièces justificatives : PDF, JPG ou PNG de 5 Mo maximum, reconnus à leurs premiers octets (pas à l'extension). */
export const PIECE_TAILLE_MAX = 5 * 1024 * 1024;
function typePiece(b: Buffer): 'application/pdf' | 'image/jpeg' | 'image/png' | null {
  if (b.length >= 5 && b.toString('ascii', 0, 5) === '%PDF-') return 'application/pdf';
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
  if (b.length >= 8 && b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  return null;
}

/** Nom du fichier tel que choisi par le commercial (multer le lit en latin1), sans chemin ni caractères de contrôle. */
function nomFichier(brut: string): string {
  const utf8 = Buffer.from(brut, 'latin1').toString('utf8');
  // oxlint-disable-next-line no-control-regex -- retire volontairement les caractères de contrôle
  const nom = (utf8.includes('\uFFFD') ? brut : utf8).split(/[\\/]/).pop()!.replace(/[\u0000-\u001f\u007f"]/g, '').trim();
  return nom.slice(-120) || 'piece';
}

const jour = (s: string | null) => (s ? new Date(`${s}T00:00:00Z`) : null);

@Injectable()
export class DossiersService {
  private readonly logger = new Logger(DossiersService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly mailer: Mailer,
    private readonly images: ImagesService,
  ) {}

  /* ---------- Espace client ---------- */

  /** Les dossiers du client connecté, et seulement les siens. */
  listerPourClient(utilisateur_id: number, f: FiltresDossiersDto) {
    return this.prisma.dossier.findMany({
      where: { utilisateur_id, statut: f.statut, pays_id: f.pays_id },
      select: VUE_CLIENT,
      orderBy: [{ updated_at: 'desc' }],
    });
  }

  /* ---------- Back-office ---------- */

  /** Liste du back-office : un partenaire limité à certains pays ne voit que leurs dossiers. */
  listerAdmin(f: FiltresDossiersDto, moi: AdministrateurPublic) {
    const r = f.recherche;
    const contient = { contains: r, mode: 'insensitive' } as const;
    const perimetre = perimetrePays(moi);
    return this.prisma.dossier.findMany({
      where: {
        statut: f.statut,
        AND: [{ pays_id: f.pays_id }, perimetre ? { pays_id: { in: perimetre } } : {}],
        ...(r
          ? {
              OR: [
                { numero: contient },
                { contenu: contient },
                { utilisateur: { shipping_mark: contient } },
                { utilisateur: { nom: contient } },
                { utilisateur: { prenom: contient } },
                { utilisateur: { societe: contient } },
              ],
            }
          : {}),
      },
      include: VUE_ADMIN,
      orderBy: [{ updated_at: 'desc' }],
      take: 300,
    });
  }

  /**
   * Clients de l'espace client (compte « email », ouvert par le commercial ; pas les simples connexions Google ou Facebook),
   * avec leur nombre de dossiers : d'abord ceux qui attendent leur shipping mark, puis les plus récents.
   * Jamais de mot de passe.
   */
  async listerClients() {
    const clients = await this.prisma.utilisateur.findMany({
      where: { comptes_sociaux: { some: { fournisseur: 'email' } } },
      orderBy: { created_at: 'desc' },
      select: CLIENT_ADMIN,
    });
    return clients
      .map(versClientAdmin)
      .sort((a, b) => Number(a.shipping_mark !== null) - Number(b.shipping_mark !== null));
  }

  /**
   * Client correspondant à un e-mail (création d'un dossier). 404 : nouveau client, son compte sera créé avec le dossier.
   * compte_active = false : il n'a pas encore choisi son mot de passe (il recevra à nouveau le lien d'invitation).
   */
  async clientParEmail(saisie: string) {
    const client = await this.prisma.utilisateur.findUnique({ where: { email: saisie.trim().toLowerCase() }, select: CLIENT_ADMIN });
    if (!client) throw new NotFoundException('Aucun client avec cet e-mail : son compte sera créé avec le dossier.');
    return versClientAdmin(client);
  }

  /** Client correspondant à un shipping mark. */
  async clientParShippingMark(saisie: string) {
    const client = await this.prisma.utilisateur.findUnique({ where: { shipping_mark: normaliserShippingMark(saisie) }, ...CLIENT });
    if (!client) throw new NotFoundException('Aucun client avec ce shipping mark. Vérifiez l’orthographe (ex. KOTO-QCM).');
    return client;
  }

  /**
   * Attribue (ou modifie) le shipping mark d'un client inscrit. Unique : refusé s'il appartient
   * déjà à un autre client. Les dossiers suivent le client, pas la marque : ils ne changent pas.
   */
  async attribuerShippingMark(id: number, dto: ShippingMarkDto) {
    const mark = normaliserShippingMark(dto.shipping_mark);
    const invalide = erreurShippingMark(mark);
    if (invalide) throw new BadRequestException(invalide);

    const client = await this.prisma.utilisateur.findFirst({
      where: { id, comptes_sociaux: { some: { fournisseur: 'email' } } },
      select: { id: true, email: true, prenom: true, shipping_mark: true },
    });
    if (!client) throw new NotFoundException('Ce client n’existe plus.');
    if (client.shipping_mark === mark) return this.clientAdmin(id);

    const titulaire = await this.prisma.utilisateur.findUnique({
      where: { shipping_mark: mark },
      select: { id: true, nom: true, prenom: true },
    });
    if (titulaire) throw this.markPris(mark, titulaire);
    try {
      await this.prisma.utilisateur.update({ where: { id }, data: { shipping_mark: mark } });
    } catch (e) {
      // Deux attributions simultanées de la même marque : la contrainte unique tranche.
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') throw this.markPris(mark);
      throw e;
    }

    if (dto.notifier && client.email) {
      try {
        await this.mailer.send(
          mailShippingMarkAttribue({ email: client.email, prenom: client.prenom, shipping_mark: mark, ancien: client.shipping_mark }),
        );
      } catch (e) {
        this.logger.warn(`E-mail de shipping mark non remis au client ${id} : ${e instanceof Error ? e.message : String(e)}`);
      }
    }
    return this.clientAdmin(id);
  }

  /* ---------- Invitation : clients qui n'ont pas encore créé leur mot de passe ---------- */

  /**
   * Renvoie le lien « Créez votre mot de passe » (lien perdu ou expiré). Le nouveau lien remplace l'ancien.
   * Pas plus d'un envoi par minute, pour éviter les doubles clics.
   */
  async renvoyerInvitation(id: number) {
    const c = await this.clientInvite(id);
    const precedente = await this.prisma.codeOtp.findUnique({ where: { email_objet: { email: c.email, objet: 'invitation' } } });
    if (precedente && Date.now() - precedente.envoye_le.getTime() < 60_000) {
      throw new HttpException('L’invitation vient d’être envoyée. Patientez une minute avant de la renvoyer.', HttpStatus.TOO_MANY_REQUESTS);
    }
    const invitation = nouvelleInvitation(c.email);
    await this.prisma.codeOtp.upsert({
      where: { email_objet: { email: c.email, objet: 'invitation' } },
      create: { email: c.email, objet: 'invitation', ...invitation.ligne },
      update: invitation.ligne,
    });
    if ((await this.inviter(c.email, c.prenom, c.dossiers[0]?.numero ?? null, invitation.jeton)) === 'echec') {
      throw new ServiceUnavailableException('L’e-mail n’a pas pu être envoyé. Réessayez dans un instant.');
    }
    return this.clientAdmin(id);
  }

  /**
   * Corrige l'e-mail (faute de frappe à la création du dossier), dans une transaction : e-mail du client,
   * identifiant de son compte, ancien lien supprimé, nouveau lien enregistré. Le lien part ensuite à la nouvelle
   * adresse. Refusé si le client a déjà créé son mot de passe (l'e-mail est alors son identifiant de connexion).
   */
  async modifierEmail(id: number, dto: EmailClientDto) {
    const c = await this.clientInvite(id);
    const email = dto.email.trim().toLowerCase();
    if (email === c.email) return { ...(await this.clientAdmin(id)), invitation: null };

    const titulaire = await this.prisma.utilisateur.findUnique({ where: { email }, select: { nom: true, prenom: true } });
    if (titulaire) throw this.emailPris(email, titulaire);
    const invitation = nouvelleInvitation(email);
    try {
      await this.prisma.$transaction(async (tx) => {
        await tx.utilisateur.update({ where: { id }, data: { email } });
        await tx.compteSocial.update({ where: { id: c.compte.id }, data: { identifiant_externe: email } });
        await tx.codeOtp.deleteMany({ where: { email: c.email } });
        await tx.codeOtp.upsert({
          where: { email_objet: { email, objet: 'invitation' } },
          create: { email, objet: 'invitation', ...invitation.ligne },
          update: invitation.ligne,
        });
      });
    } catch (e) {
      // Même adresse enregistrée au même moment pour un autre client : la contrainte unique tranche
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') throw this.emailPris(email);
      throw e;
    }
    const envoi = await this.inviter(email, c.prenom, c.dossiers[0]?.numero ?? null, invitation.jeton);
    return { ...(await this.clientAdmin(id)), invitation: envoi };
  }

  /** Client dont le compte « email » attend encore son mot de passe (sinon 404 ou 409). */
  private async clientInvite(id: number) {
    const c = await this.prisma.utilisateur.findFirst({
      where: { id, comptes_sociaux: { some: { fournisseur: 'email' } } },
      select: {
        email: true,
        prenom: true,
        comptes_sociaux: { where: { fournisseur: 'email' }, select: { id: true, mot_de_passe_hash: true } },
        dossiers: { select: { numero: true }, orderBy: { created_at: 'desc' }, take: 1 },
      },
    });
    const compte = c?.comptes_sociaux[0];
    if (!c?.email || !compte) throw new NotFoundException('Ce client n’existe plus.');
    if (compte.mot_de_passe_hash) {
      throw new ConflictException('Ce client a déjà créé son mot de passe : il se connecte avec son e-mail (ou « Mot de passe oublié »).');
    }
    return { email: c.email, prenom: c.prenom, dossiers: c.dossiers, compte };
  }

  private emailPris(email: string, titulaire?: { nom: string; prenom: string | null }) {
    const qui = titulaire ? ` par ${[titulaire.prenom, titulaire.nom].filter(Boolean).join(' ')}` : '';
    return new ConflictException(`L’e-mail ${email} est déjà utilisé${qui}.`);
  }

  private markPris(mark: string, titulaire?: { nom: string; prenom: string | null }) {
    const qui = titulaire ? ` à ${[titulaire.prenom, titulaire.nom].filter(Boolean).join(' ')}` : '';
    return new ConflictException(`Le shipping mark ${mark} est déjà attribué${qui}. Choisissez-en un autre (ex. avec le prénom).`);
  }

  private async clientAdmin(id: number) {
    return versClientAdmin(await this.prisma.utilisateur.findUniqueOrThrow({ where: { id }, select: CLIENT_ADMIN }));
  }

  /**
   * Ouvre un dossier (commercial), en une seule transaction (tout ou rien) :
   * 1. le client : retrouvé par son e-mail, sinon inséré, et on récupère son id ;
   * 2. s'il n'a pas encore de mot de passe : son compte « email » (sans mot de passe) et le jeton d'invitation ;
   * 3. le dossier, rattaché à l'id du client, avec son historique. Le numéro est généré s'il n'est pas saisi.
   * Si une étape échoue, rien n'est enregistré. Les e-mails partent après la validation : lien « Créez votre
   * mot de passe » pour un client qui n'en a pas encore, sinon l'e-mail de suivi habituel.
   */
  async creer(dto: CreationDossierDto, moi: AdministrateurPublic) {
    const email = dto.email.trim().toLowerCase();
    const mark = dto.shipping_mark ? normaliserShippingMark(dto.shipping_mark) : null;
    const invalide = mark && erreurShippingMark(mark);
    if (invalide) throw new BadRequestException(invalide);
    // La demande client (destination, contenu…) est saisie ensuite sur la fiche du dossier
    const statut: StatutDossier = 'creation_dossier';

    let cree;
    try {
      cree = await this.prisma.$transaction(async (tx) => {
        // 1. Le client : existant, ou inséré (son id sert au rattachement du dossier)
        const choix = { id: true, prenom: true, comptes_sociaux: { where: { fournisseur: 'email' }, select: { mot_de_passe_hash: true } } } as const;
        let client = await tx.utilisateur.findUnique({ where: { email }, select: choix });
        if (!client) {
          if (!dto.nom) throw new BadRequestException('Nouveau client : indiquez au moins son nom.');
          if (mark) {
            const titulaire = await tx.utilisateur.findUnique({ where: { shipping_mark: mark }, select: { nom: true, prenom: true } });
            if (titulaire) throw this.markPris(mark, titulaire);
          }
          client = await tx.utilisateur.create({
            data: { email, nom: dto.nom, prenom: dto.prenom, societe: dto.societe, telephone_whatsapp: dto.telephone, shipping_mark: mark },
            select: choix,
          });
        }

        // 2. Compte « email » sans mot de passe + jeton d'invitation (remplace un lien précédent)
        let jeton: string | null = null;
        const compte = client.comptes_sociaux[0];
        if (!compte) {
          await tx.compteSocial.create({ data: { utilisateur_id: client.id, fournisseur: 'email', identifiant_externe: email } });
        }
        if (!compte?.mot_de_passe_hash) {
          const invitation = nouvelleInvitation(email);
          await tx.codeOtp.upsert({
            where: { email_objet: { email, objet: 'invitation' } },
            create: { email, objet: 'invitation', ...invitation.ligne },
            update: invitation.ligne,
          });
          jeton = invitation.jeton;
        }

        // 3. Le dossier, rattaché au client
        let d = await tx.dossier.create({
          data: {
            numero: dto.numero ?? `tmp-${randomUUID()}`,
            utilisateur_id: client.id,
            statut,
            etapes: { create: [{ statut, administrateur_id: moi.id }] },
          },
          include: { etapes: true },
        });
        if (!dto.numero) {
          const numero = `QCM-${String(d.created_at.getUTCFullYear()).slice(2)}-${String(d.id).padStart(4, '0')}`;
          d = await tx.dossier.update({ where: { id: d.id }, data: { numero }, include: { etapes: true } });
        }
        return { dossier: d, jeton, prenom: client.prenom };
      });
    } catch (e) {
      throw this.doublon(e, mark);
    }

    const { dossier, jeton } = cree;
    let invitation: 'envoyee' | 'echec' | null = null;
    if (jeton) {
      invitation = await this.inviter(email, cree.prenom, dossier.numero, jeton);
    } else if (dto.notifier) {
      await this.notifier(dossier.id, dossier.etapes.find((e) => e.statut === statut)?.id);
    }
    await this.prevenirEquipe(dossier.id, dossier.etapes.map((e) => e.statut));
    return { ...(await this.lire(dossier.id)), invitation };
  }

  /**
   * Lien « Créez votre mot de passe ». Un échec d'envoi n'annule pas le dossier : il est signalé au commercial,
   * et le client peut toujours passer par « Mot de passe oublié » (son compte existe).
   */
  private async inviter(email: string, prenom: string | null, numero_dossier: string | null, jeton: string) {
    try {
      await this.mailer.send(
        mailInvitationClient({ email, prenom, numero_dossier, lien: lienInvitation(email, jeton), jours: DUREE_INVITATION_JOURS }),
      );
      return 'envoyee' as const;
    } catch (e) {
      this.logger.warn(`E-mail d’invitation${numero_dossier ? ` du dossier ${numero_dossier}` : ''} non remis : ${e instanceof Error ? e.message : String(e)}`);
      return 'echec' as const;
    }
  }

  enregistrerCommercial(id: number, dto: CommercialDto, moi: AdministrateurPublic) {
    return this.enregistrer(id, 'commercial', this.donneesCommercial(dto), dto.notifier, moi);
  }

  /* ---------- Pièces justificatives (devis, validation du client) ---------- */

  /**
   * Dépose (ou remplace) une pièce. Le statut n'est pas recalculé ici : il l'est à l'enregistrement de l'étape
   * « Commercial » qui suit (le formulaire envoie les pièces puis les champs), avec l'e-mail au client.
   */
  async deposerPiece(id: number, type: TypePiece, fichier: Express.Multer.File | undefined, moi: AdministrateurPublic) {
    if (!fichier) throw new BadRequestException('Aucun fichier reçu.');
    if (fichier.size > PIECE_TAILLE_MAX) throw new BadRequestException('Fichier trop lourd : 5 Mo maximum.');
    const type_mime = typePiece(fichier.buffer);
    if (!type_mime) throw new BadRequestException('Format non accepté : choisissez un PDF, un JPG ou un PNG.');
    this.verifierEquipePiece(await this.lire(id), type, moi);
    const ligne = { nom_fichier: nomFichier(fichier.originalname), type_mime, taille: fichier.size, contenu: new Uint8Array(fichier.buffer) };
    await this.prisma.pieceDossier.upsert({
      where: { dossier_id_type: { dossier_id: id, type } },
      create: { dossier_id: id, type, ...ligne },
      update: { ...ligne, created_at: new Date() },
    });
    return this.lire(id);
  }

  /** Retire une pièce : le statut recule si elle était nécessaire (ex. plus de pièce du devis → « Attente devis »). */
  async retirerPiece(id: number, type: TypePiece, moi: AdministrateurPublic) {
    const section = this.verifierEquipePiece(await this.lire(id), type, moi);
    if (section === 'commercial') return this.enregistrer(id, 'commercial', {}, false, moi, type);
    // Pièce jointe de l'importation : facultative, sans effet sur le statut
    await this.prisma.pieceDossier.deleteMany({ where: { dossier_id: id, type } });
    return this.lire(id);
  }

  /** Seule l'équipe de la grande étape (ou l'administrateur) dépose ou retire sa pièce, une fois l'étape ouverte. */
  private verifierEquipePiece(d: DossierLu, type: TypePiece, moi: AdministrateurPublic): Section {
    const section = SECTION_PIECE[type];
    if (!ROLES_SECTION[section].includes(moi.role)) throw new ForbiddenException('Cette pièce est déposée par une autre équipe.');
    this.verifierPerimetre(d, moi);
    if (!sectionOuverte(section, d.statut)) throw new BadRequestException('Étape « Partenaire » à terminer d’abord.');
    return section;
  }

  /** Contenu d'une pièce, pour le back-office seulement (jamais exposé à l'espace client). */
  async lirePiece(id: number, type: TypePiece, moi: AdministrateurPublic) {
    this.verifierPerimetre(await this.lire(id), moi);
    const p = await this.prisma.pieceDossier.findUnique({ where: { dossier_id_type: { dossier_id: id, type } } });
    if (!p) throw new NotFoundException('Cette pièce n’existe plus.');
    return p;
  }

  async enregistrerPartenaire(id: number, dto: PartenaireDto, moi: AdministrateurPublic) {
    const avant = await this.lire(id);
    this.verifierPerimetre(avant, moi);
    this.verifierPhoto(dto.photo_url);
    const r = await this.enregistrer(id, 'partenaire', {
      reference_paiement: dto.reference_paiement,
      date_paiement: jour(dto.date_paiement),
      numero_bon_reception: dto.numero_bon_reception,
      date_reception: jour(dto.date_reception),
      nombre_cartons: dto.nombre_cartons,
      poids_kg: dto.poids_kg,
      volume_m3: dto.volume_m3,
      photo_url: dto.photo_url,
      depart_estime: jour(dto.depart_estime),
      arrivee_port_estimee: jour(dto.arrivee_port_estimee),
      // Pas de N° de connaissement en groupage (champ masqué) : celui déjà enregistré est conservé, jamais effacé
      connaissement: avant.mode_expedition === 'groupage' ? undefined : dto.connaissement,
    }, dto.notifier, moi);
    if (avant.photo_url !== dto.photo_url) await this.images.supprimer(avant.photo_url);
    return r;
  }

  /** Le N° de connaissement est saisi par le partenaire : l'importation le voit sans le modifier. */
  enregistrerImportation(id: number, dto: ImportationDto, moi: AdministrateurPublic) {
    return this.enregistrer(id, 'importation', {
      date_arrivee_port: jour(dto.date_arrivee_port),
      date_dedouanement: jour(dto.date_dedouanement),
      date_acheminement: jour(dto.date_acheminement),
      date_entreposage: jour(dto.date_entreposage),
      date_livraison: jour(dto.date_livraison),
      date_recuperation: jour(dto.date_recuperation),
    }, dto.notifier, moi);
  }

  /** Arrivée estimée et message au client : sans effet sur le statut. */
  async enregistrerSuivi(id: number, dto: SuiviDto, moi: AdministrateurPublic) {
    this.verifierPerimetre(await this.lire(id), moi);
    await this.prisma.dossier.update({
      where: { id },
      data: { arrivee_estimee: jour(dto.arrivee_estimee), information: dto.information },
    });
    return this.lire(id);
  }

  async supprimer(id: number) {
    const d = await this.lire(id);
    await this.prisma.dossier.delete({ where: { id } });
    await this.images.supprimer(d.photo_url);
  }

  /* ---------- utilitaires ---------- */

  /**
   * Enregistre une grande étape et recalcule le statut. Chaque statut nouvellement atteint est daté dans l'historique ;
   * avec le membre de l'équipe qui l'a validé ; le client reçoit un e-mail pour le dernier. Si une information est effacée, le statut recule et l'historique suit.
   */
  private async enregistrer(
    id: number,
    section: Section,
    data: Prisma.DossierUncheckedUpdateInput,
    notifier: boolean,
    moi: AdministrateurPublic,
    /** Pièce retirée dans la même transaction */
    retiree?: TypePiece,
  ) {
    const d = await this.lire(id);
    if (!sectionOuverte(section, d.statut)) {
      const precedente = section === 'partenaire' ? 'Commercial' : 'Partenaire';
      throw new BadRequestException(`Étape « ${precedente} » à terminer d’abord : ce dossier est à « ${LIBELLES_STATUT[d.statut]} ».`);
    }
    const statut = calculerStatut(section, d.statut, this.champsStatut(d, data, retiree), this.champsStatut(d));
    const [ra, rn] = [rang(d.statut), rang(statut)];
    const nouveaux = ORDRE_STATUTS.slice(ra + 1, rn + 1);
    const effaces = ORDRE_STATUTS.slice(rn + 1, ra + 1);

    let derniere: number | undefined;
    try {
      await this.prisma.$transaction(async (tx) => {
        await tx.dossier.update({ where: { id }, data: { ...data, statut } });
        if (retiree) await tx.pieceDossier.deleteMany({ where: { dossier_id: id, type: retiree } });
        if (effaces.length) await tx.etapeDossier.deleteMany({ where: { dossier_id: id, statut: { in: effaces } } });
        for (const s of nouveaux) derniere = (await tx.etapeDossier.create({ data: { dossier_id: id, statut: s, administrateur_id: moi.id } })).id;
      });
    } catch (e) {
      throw this.doublon(e);
    }
    if (notifier && derniere) await this.notifier(id, derniere);
    await this.prevenirEquipe(id, nouveaux);
    return this.lire(id);
  }

  /** Valeurs qui décident du statut : champs du dossier (après saisie) et pièces déposées. */
  private champsStatut(d: DossierLu, data: Prisma.DossierUncheckedUpdateInput = {}, retiree?: TypePiece): ChampsStatut {
    const deposee = (t: TypePiece) => t !== retiree && d.pieces.some((p) => p.type === t);
    return { ...d, ...(data as object), piece_devis: deposee('devis'), piece_validation_client: deposee('validation_client') };
  }

  private donneesCommercial(d: CommercialDto) {
    return {
      pays_id: d.pays_id,
      contenu: d.contenu,
      mode_expedition: d.mode_expedition,
      // Le CBM n'est demandé qu'en groupage
      cbm: d.mode_expedition === 'groupage' ? d.cbm : null,
      numero_devis: d.numero_devis,
      date_devis: jour(d.date_devis),
      reference_acceptation: d.reference_acceptation,
      date_acceptation: jour(d.date_acceptation),
      date_envoi_commande: jour(d.date_envoi_commande),
    };
  }

  private async lire(id: number): Promise<DossierLu> {
    const d = await this.prisma.dossier.findUnique({ where: { id }, include: VUE_ADMIN });
    if (!d) throw new NotFoundException('Ce dossier n’existe plus.');
    return d;
  }

  /** Un partenaire limité à certains pays ne touche pas aux dossiers des autres pays. */
  private verifierPerimetre(d: { pays_id: number | null; pays: { nom: string } | null }, moi: AdministrateurPublic) {
    const perimetre = perimetrePays(moi);
    if (perimetre && (d.pays_id === null || !perimetre.includes(d.pays_id))) {
      throw new ForbiddenException(`Ce dossier${d.pays ? ` (${d.pays.nom})` : ''} ne fait pas partie des pays de votre compte.`);
    }
  }

  /** Contrainte unique violée (y compris par deux enregistrements simultanés) : message selon le champ. */
  private doublon(e: unknown, mark?: string | null) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2003') {
      return new BadRequestException('Destination inconnue : rechargez la page et choisissez-la à nouveau.');
    }
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
      const champ = JSON.stringify(e.meta ?? {});
      if (mark && champ.includes('shipping_mark')) return this.markPris(mark);
      if (champ.includes('email') || champ.includes('identifiant_externe')) {
        return new ConflictException('Ce client vient d’être créé par ailleurs : vérifiez son e-mail et réessayez.');
      }
      return new ConflictException('Ce numéro de dossier est déjà utilisé.');
    }
    return e;
  }

  /** Seules nos photos (compte Cloudinary de QCM) sont acceptées. */
  private verifierPhoto(url: string | null) {
    if (url && !url.startsWith(this.images.prefixeUrl)) {
      throw new BadRequestException('Photo non acceptée : envoyez-la depuis le formulaire.');
    }
  }

  /**
   * E-mail du statut au client ; la date d'envoi est enregistrée sur l'étape. Un échec d'envoi
   * n'annule pas l'enregistrement : il est signalé dans le journal et l'étape reste « non notifiée ».
   */
  private async notifier(dossier_id: number, etape_id: number | undefined) {
    if (!etape_id) return;
    const d = await this.prisma.dossier.findUnique({ where: { id: dossier_id }, include: { pays: true, utilisateur: true } });
    const email = d?.utilisateur.email;
    if (!d || !email) return;
    try {
      await this.mailer.send(mailEtapeDossier({ ...d, utilisateur: { ...d.utilisateur, email } }));
      await this.prisma.etapeDossier.update({ where: { id: etape_id }, data: { notifie_le: new Date() } });
    } catch (e) {
      this.logger.warn(`E-mail de suivi du dossier ${dossier_id} non remis : ${e instanceof Error ? e.message : String(e)}`);
    }
  }

  /**
   * Passage de relais : quand un dossier atteint « Commande client », les partenaires de son pays
   * sont prévenus ; à « Mise à FOB », l'équipe importation. Un échec d'envoi
   * n'annule pas l'enregistrement : il est signalé dans le journal.
   */
  private async prevenirEquipe(dossier_id: number, atteints: StatutDossier[]) {
    for (const statut of atteints) {
      const role = RELAIS[statut];
      if (!role) continue;
      const d = await this.prisma.dossier.findUnique({ where: { id: dossier_id }, include: { pays: true, utilisateur: true } });
      if (!d) return;
      if (role === 'partenaire' && d.pays_id === null) {
        this.logger.warn(`Dossier ${d.numero} à « ${LIBELLES_STATUT[statut]} » sans destination : aucun partenaire à prévenir.`);
        continue;
      }
      const destinataires = await this.prisma.administrateur.findMany({
        where: {
          role,
          actif: true,
          ...(role === 'partenaire' && d.pays_id !== null && { pays_ids: { has: d.pays_id } }),
        },
        select: { email: true, nom: true },
      });
      if (!destinataires.length) {
        this.logger.warn(`Dossier ${d.numero}${d.pays ? ` (${d.pays.nom})` : ''} à « ${LIBELLES_STATUT[statut]} » : aucun compte ${role} actif à prévenir.`);
      }
      for (const dest of destinataires) {
        try {
          await this.mailer.send(mailRelaisEquipe(dest, role, d));
        } catch (e) {
          this.logger.warn(`E-mail de relais du dossier ${d.numero} non remis à ${dest.email} : ${e instanceof Error ? e.message : String(e)}`);
        }
      }
    }
  }
}
