/**
 * Types calqués sur le schéma PostgreSQL (noms de colonnes en snake_case, identiques à la base).
 * Les dates arrivent de l'API en chaînes ISO 8601.
 *
 * Les types « …Detail » / « …Public » sont des vues jointes renvoyées par l'API
 * pour l'affichage (ex. un départ avec son point de départ et son pays).
 */

export type Id = number;
export type DateISO = string;

/* ---------- pays / points_depart ---------- */

export interface Pays {
  id: Id;
  /** Code ISO 3166-1 alpha-2 (CN, AE, IN, ID) */
  code: string;
  nom: string;
}

export interface PointDepart {
  id: Id;
  pays_id: Id;
  nom: string;
}

/* ---------- departs_groupage ---------- */

export type StatutDepart = "ouvert" | "bientot_complet" | "ferme";

export interface DepartGroupage {
  id: Id;
  /** Clé étrangère vers points_depart.id */
  point_depart_id: Id;
  date_cloture: DateISO;
  arrivee_estimee: DateISO;
  statut: StatutDepart;
  visible: boolean;
}

export interface DepartGroupageDetail extends DepartGroupage {
  point_depart: PointDepart;
  pays: Pays;
}

/* ---------- utilisateurs ---------- */

export interface Utilisateur {
  id: Id;
  nom: string;
  /** Absent pour un compte Facebook sans e-mail (créé avec un numéro de téléphone) */
  email: string | null;
  telephone_whatsapp: string | null;
  photo_url: string | null;
  /** Espace client (inscription par e-mail) */
  prenom: string | null;
  societe: string | null;
  /** Marque à inscrire sur les cartons, valable pour toutes les origines (ex. KOTO-QCM) */
  shipping_mark: string | null;
  /** Auteur bloqué par la modération : il ne peut plus commenter. */
  bloque: boolean;
  created_at: DateISO;
}

/* ---------- comptes_sociaux ---------- */

export type FournisseurConnexion = "facebook" | "google" | "email";

/** Moyen de connexion d'un utilisateur (un utilisateur peut en avoir plusieurs). */
export interface CompteSocial {
  id: Id;
  utilisateur_id: Id;
  fournisseur: FournisseurConnexion;
  /** Identifiant chez Facebook / Google, ou l'e-mail pour une inscription classique */
  identifiant_externe: string;
  created_at: DateISO;
}

/** Informations d'un auteur visibles publiquement (jamais l'e-mail ni le numéro). */
export type AuteurPublic = Pick<Utilisateur, "id" | "nom" | "photo_url">;

/* ---------- publications ---------- */

export type CategoriePublication = "arrivage" | "depart_groupage" | "evenement" | "actualite";
export type StatutPublication = "brouillon" | "publie";

export interface Publication {
  id: Id;
  titre: string;
  slug: string;
  categorie: CategoriePublication;
  contenu: string;
  image_url: string | null;
  statut: StatutPublication;
  /** « Autoriser les commentaires » */
  commentaires_ouverts: boolean;
  /** « Valider les commentaires avant affichage » : sinon ils sont publiés directement */
  commentaires_moderes: boolean;
  publie_le: DateISO | null;
  created_at: DateISO;
  updated_at: DateISO;
}

/** Publication du site public, avec son nombre de cœurs. */
export interface PublicationPublique extends Publication {
  nb_coeurs: number;
}

/** Données saisies dans le formulaire du back-office (le slug et les dates sont calculés). */
export type PublicationSaisie = Pick<
  Publication,
  "titre" | "categorie" | "contenu" | "image_url" | "statut" | "commentaires_ouverts" | "commentaires_moderes"
>;

/** Ligne du tableau « Publications » du back-office. */
export interface PublicationAdmin extends Publication {
  nb_coeurs: number;
  /** Commentaires publiés */
  nb_commentaires: number;
  nb_commentaires_en_attente: number;
}

/* ---------- commentaires ---------- */

export type StatutCommentaire = "en_attente" | "publie" | "refuse";

export interface Commentaire {
  id: Id;
  publication_id: Id;
  /** Clé étrangère vers utilisateurs.id */
  utilisateur_id: Id;
  contenu: string;
  statut: StatutCommentaire;
  /** Réponse officielle de l'équipe QCM (null si aucune) */
  reponse_qcm: string | null;
  reponse_le: DateISO | null;
  created_at: DateISO;
}

export interface CommentairePublic extends Commentaire {
  utilisateur: AuteurPublic;
  nb_coeurs: number;
}

/* ---------- réactions (cœurs) ---------- */

/** Contenus aimés par ce navigateur (reconnu par un cookie, sans connexion). */
export interface MesCoeurs {
  publications: Id[];
  commentaires: Id[];
}

/** Réponse après un cœur ajouté ou retiré. */
export interface EtatCoeur {
  aime: boolean;
  nb_coeurs: number;
}

/** Commentaire vu par la modération : auteur complet, moyen de connexion et publication concernée. */
export interface CommentaireAdmin extends Commentaire {
  utilisateur: Pick<Utilisateur, "id" | "nom" | "photo_url" | "bloque">;
  fournisseur: FournisseurConnexion;
  publication: Pick<Publication, "id" | "titre" | "slug">;
}

export interface NouveauCommentaire {
  publication_id: Id;
  contenu: string;
}

/* ---------- experiences_clients ---------- */

/** Témoignage de la page « Expérience client » (même cycle de validation qu'un commentaire). */
export interface ExperienceClient {
  id: Id;
  utilisateur_id: Id;
  texte: string;
  /** Entreprise du client (facultative) */
  entreprise: string | null;
  statut: StatutCommentaire;
  created_at: DateISO;
}

export interface ExperienceClientPublique extends ExperienceClient {
  utilisateur: AuteurPublic;
}

/** Expérience vue par la modération : auteur avec son état de blocage et son moyen de connexion. */
export interface ExperienceClientAdmin extends ExperienceClient {
  utilisateur: Pick<Utilisateur, "id" | "nom" | "photo_url" | "bloque">;
  fournisseur: FournisseurConnexion;
}

export interface NouvelleExperience {
  texte: string;
  entreprise?: string;
}

/* ---------- demandes_devis ---------- */

export type SourceDevis = "formulaire" | "whatsapp";

export interface DemandeDevis {
  nom_client: string;
  telephone: string;
  entreprise: string | null;
  message: string | null;
  depart_id: Id | null;
  source: SourceDevis;
}

export type StatutDevis = "nouvelle" | "traitee";

/** Demande de devis enregistrée (table demandes_devis). */
export interface DemandeDevisEnregistree extends DemandeDevis {
  id: Id;
  statut: StatutDevis;
  created_at: DateISO;
  traitee_le: DateISO | null;
}

/* ---------- departs_groupage (saisie back-office) ---------- */

/** Formulaire « Ajouter / modifier un départ » : la ville est créée dans points_depart si elle n'existe pas. */
export interface DepartSaisie {
  pays_id: Id;
  point_depart_nom: string;
  date_cloture: DateISO;
  arrivee_estimee: DateISO;
  statut: StatutDepart;
  visible: boolean;
}

/* ---------- administrateurs ---------- */

/** commercial, partenaire, importation : équipe des dossiers (chacun remplit sa grande étape). */
export type RoleAdmin = "admin" | "moderateur" | "commercial" | "partenaire" | "importation";

/** Compte de l'équipe QCM (le mot de passe n'est jamais renvoyé par l'API). */
export interface Administrateur {
  id: Id;
  nom: string;
  email: string;
  role: RoleAdmin;
  /** Partenaire : pays dont il traite les dossiers (au moins un) */
  pays_ids: Id[];
  actif: boolean;
  derniere_connexion: DateISO | null;
  created_at: DateISO;
}

export interface AdministrateurSaisie {
  nom: string;
  email: string;
  role: RoleAdmin;
  /** Partenaire : pays dont il traite les dossiers (au moins un) */
  pays_ids?: Id[];
  /** Mot de passe provisoire, à la création seulement */
  mot_de_passe?: string;
}

/** Session du back-office (le jeton reste dans un cookie httpOnly, jamais exposé au JavaScript). */
export interface SessionAdmin {
  administrateur: Administrateur;
  expire_le: DateISO;
}

/* ---------- tableau de bord ---------- */

export interface CompteursTableauDeBord {
  commentaires_en_attente: number;
  experiences_en_attente: number;
  devis_nouveaux: number;
  departs_ouverts: number;
  publications_en_ligne: number;
}

/* ---------- connexion (simulée pour l'instant) ---------- */

export type MethodeConnexion = FournisseurConnexion;

export interface Session {
  utilisateur: Utilisateur;
  methode: MethodeConnexion;
  /** A créé son compte client (son shipping mark peut être encore en attente d'attribution). Renvoyé par GET /api/auth/session. */
  compte_client?: boolean;
}

/* ---------- abonnes (newsletter) ---------- */

/** Adresse inscrite depuis le pied de page (le jeton de désabonnement n'est jamais renvoyé). */
export interface Abonne {
  id: Id;
  email: string;
  /** false : s'est désabonné(e) avec le lien d'un e-mail */
  actif: boolean;
  created_at: DateISO;
  desabonne_le: DateISO | null;
}

/** Ce qui peut être envoyé par e-mail aux abonnés depuis le back-office. */
export type TypeAlerteAbonnes = "publication" | "depart";

/* ---------- dossiers (suivi d'une commande, du devis à la livraison) ---------- */

/** 13 statuts, dans l'ordre, répartis en 3 grandes étapes. Calculés par l'API à partir des informations saisies. */
export type StatutDossier =
  | "creation_dossier"
  | "attente_devis"
  | "attente_approbation"
  | "approuve_client"
  | "commande_client"
  | "paiement_fournisseur"
  | "reception_marchandise"
  | "mise_fob"
  | "transit_maritime"
  | "arrivee_port"
  | "dedouanement"
  | "en_entrepot"
  | "livre";

/** Demande client : envoi en groupage ou en conteneur plein. */
export type ModeExpedition = "groupage" | "conteneur_plein";

/** Pièces justificatives (privées, back-office seulement) : devis envoyé, preuve de validation par le client. */
export type TypePiece = "devis" | "validation_client" | "importation";

export interface PieceDossier {
  type: TypePiece;
  nom_fichier: string;
  type_mime: string;
  taille: number;
  created_at: DateISO;
}

/** Les 3 grandes étapes, chacune remplie par une partie prenante. */
export type SectionDossier = "commercial" | "partenaire" | "importation";

export interface EtapeDossier {
  statut: StatutDossier;
  date: DateISO;
}

/** Dossier tel que le client le voit dans son espace (sans les références internes). */
export interface Dossier {
  id: Id;
  numero: string;
  /** Destination (pays d'achat) : vide tant que la demande client n'est pas saisie */
  pays: Pick<Pays, "id" | "code" | "nom"> | null;
  contenu: string | null;
  statut: StatutDossier;
  mode_expedition: ModeExpedition | null;
  /** Volume annoncé dans la demande (m³) */
  cbm: number | null;
  numero_devis: string | null;
  date_devis: DateISO | null;
  date_acceptation: DateISO | null;
  date_reception: DateISO | null;
  nombre_cartons: number | null;
  poids_kg: number | null;
  volume_m3: number | null;
  photo_url: string | null;
  depart_estime: DateISO | null;
  date_arrivee_port: DateISO | null;
  date_entreposage: DateISO | null;
  date_livraison: DateISO | null;
  date_recuperation: DateISO | null;
  arrivee_estimee: DateISO | null;
  /** Message de l'équipe au client */
  information: string | null;
  created_at: DateISO;
  updated_at: DateISO;
  etapes: EtapeDossier[];
}

/** Client d'un dossier (back-office), retrouvé par son shipping mark. */
export type ClientDossier = Pick<Utilisateur, "id" | "nom" | "prenom" | "societe" | "email" | "telephone_whatsapp" | "shipping_mark">;

/** Client inscrit avec le formulaire de l'espace client, vu de la rubrique « Clients » du back-office. */
export interface ClientAdmin extends ClientDossier {
  /** Bloqué par la modération (ne peut plus commenter ni partager d'expérience) */
  bloque: boolean;
  created_at: DateISO;
  nombre_dossiers: number;
  /** false : compte ouvert par le commercial, le client n'a pas encore choisi son mot de passe (invitation envoyée) */
  compte_active: boolean;
}

/** Dossier vu du back-office : toutes les informations, le client et l'envoi des e-mails. */
export interface DossierAdmin extends Omit<Dossier, "etapes" | "pays"> {
  pays: Pays | null;
  pieces: PieceDossier[];
  utilisateur: ClientDossier;
  reference_acceptation: string | null;
  /** Envoi demande : date d'envoi de la commande marchandise (interne) */
  date_envoi_commande: DateISO | null;
  reference_paiement: string | null;
  date_paiement: DateISO | null;
  numero_bon_reception: string | null;
  date_remise_marchandise: DateISO | null;
  arrivee_port_estimee: DateISO | null;
  /** N° de connaissement (B/L) : interne, jamais montré au client */
  connaissement: string | null;
  date_dedouanement: DateISO | null;
  date_acheminement: DateISO | null;
  etapes: EtapeDossierAdmin[];
}

/** Statut atteint, vu du back-office : e-mail au client et membre de l'équipe qui l'a validé. */
export interface EtapeDossierAdmin extends EtapeDossier {
  id: Id;
  notifie_le: DateISO | null;
  /** Qui a créé le dossier ou validé ce statut (null : étape enregistrée avant ce suivi) */
  administrateur: Pick<Administrateur, "id" | "nom" | "role"> | null;
}

/** Dates saisies au format « AAAA-MM-JJ ». */
export interface SaisieCommercial {
  pays_id: Id | null;
  contenu: string | null;
  mode_expedition: ModeExpedition | null;
  cbm: number | null;
  numero_devis: string | null;
  date_devis: string | null;
  reference_acceptation: string | null;
  date_acceptation: string | null;
  date_envoi_commande: string | null;
}

export interface SaisiePartenaire {
  reference_paiement: string | null;
  date_paiement: string | null;
  numero_bon_reception: string | null;
  date_reception: string | null;
  nombre_cartons: number | null;
  poids_kg: number | null;
  volume_m3: number | null;
  photo_url: string | null;
  depart_estime: string | null;
  arrivee_port_estimee: string | null;
}

export interface SaisieImportation {
  connaissement: string | null;
  date_arrivee_port: string | null;
  date_dedouanement: string | null;
  date_acheminement: string | null;
  date_entreposage: string | null;
  date_livraison: string | null;
  date_recuperation: string | null;
}

export interface SaisieSuivi {
  arrivee_estimee: string | null;
  information: string | null;
}

export interface FiltresDossiers {
  statut?: StatutDossier;
  pays_id?: Id;
  recherche?: string;
}
