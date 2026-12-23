import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsEmail,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateIf,
} from 'class-validator';
import { Nettoyer, NettoyerOuNull } from '../commun/transformations.js';
import { ModeExpedition, StatutDossier, TypePiece } from '../generated/prisma/client.js';

const DATE_JOUR = /^\d{4}-\d{2}-\d{2}$/;

/** Texte facultatif (chaîne vide → null). */
const Texte = (max = 120) => (cible: object, cle: string) => {
  NettoyerOuNull()(cible, cle);
  IsOptional()(cible, cle);
  IsString()(cible, cle);
  MaxLength(max, { message: `Texte trop long (${max} caractères maximum).` })(cible, cle);
};

/** Date « AAAA-MM-JJ » facultative. */
const Jour = (libelle: string) => (cible: object, cle: string) => {
  NettoyerOuNull()(cible, cle);
  IsOptional()(cible, cle);
  ValidateIf((_, v) => v !== null)(cible, cle);
  Matches(DATE_JOUR, { message: `${libelle} invalide.` })(cible, cle);
};

/** Nombre positif facultatif. */
const Mesure = (libelle: string) => (cible: object, cle: string) => {
  IsOptional()(cible, cle);
  ValidateIf((_, v) => v !== null)(cible, cle);
  Type(() => Number)(cible, cle);
  IsNumber({}, { message: `${libelle} invalide.` })(cible, cle);
  IsPositive({ message: `${libelle} : la valeur doit être supérieure à 0.` })(cible, cle);
};

/** Envoyer l'e-mail de suivi au client si le statut avance (oui par défaut). */
class AvecNotification {
  @IsOptional()
  @IsBoolean()
  notifier = true;
}

/**
 * 1. Commercial : PUT /api/admin/dossiers/:id/commercial
 * Demande client (destination, contenu, groupage / conteneur plein, CBM), quotation (n° et date du devis),
 * commande client (référence et date d'acceptation), envoi demande (date d'envoi de la commande marchandise). Les pièces justificatives sont envoyées à part (multipart).
 */
export class CommercialDto extends AvecNotification {
  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @Type(() => Number)
  @IsInt({ message: 'Destination invalide.' })
  @Min(1, { message: 'Destination invalide.' })
  pays_id: number | null = null;

  @Texte(300) contenu: string | null = null;

  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @IsIn(Object.values(ModeExpedition), { message: 'Choisissez « Groupage » ou « Conteneur plein ».' })
  mode_expedition: ModeExpedition | null = null;

  @Mesure('CBM') cbm: number | null = null;
  @Texte(60) numero_devis: string | null = null;
  @Jour('Date du devis') date_devis: string | null = null;
  @Texte(60) reference_acceptation: string | null = null;
  @Jour('Date d’acceptation') date_acceptation: string | null = null;
  @Jour('Date d’envoi de la commande') date_envoi_commande: string | null = null;
}

/** Envoi d'une pièce justificative : POST /api/admin/dossiers/:id/pieces/:type (multipart, champ « fichier »). */
export const TYPES_PIECE = Object.values(TypePiece);

/**
 * POST /api/admin/dossiers : e-mail du client et n° de dossier (statut « Dossier créé ») ; la demande client est saisie
 * ensuite sur la fiche. Le client est retrouvé par son e-mail. S'il n'existe pas, son compte est créé dans la même
 * transaction que le dossier (nom obligatoire) et il reçoit le lien pour choisir son mot de passe.
 */
export class CreationDossierDto extends AvecNotification {
  @Nettoyer()
  @IsEmail({}, { message: 'Indiquez l’e-mail du client.' })
  @MaxLength(254)
  email: string;

  /** Vide : numéro généré (QCM-26-0012) */
  @NettoyerOuNull()
  @IsOptional()
  @IsString()
  @MaxLength(40, { message: 'Numéro de dossier trop long (40 caractères maximum).' })
  numero: string | null = null;

  // --- Nouveau client uniquement (ignorés si l'e-mail correspond à un client existant)
  @Texte(60) nom: string | null = null;
  @Texte(60) prenom: string | null = null;
  @Texte(100) societe: string | null = null;

  @NettoyerOuNull()
  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @Matches(/^\+?[\d\s().-]{8,20}$/, { message: 'Indiquez un numéro de téléphone valide (ex. +261 34 12 345 67).' })
  telephone: string | null = null;

  /** Facultatif : peut aussi être attribué plus tard depuis la rubrique « Clients » */
  @Texte(60) shipping_mark: string | null = null;
}

/** PUT /api/admin/clients/:id/shipping-mark : le commercial attribue (ou modifie) le shipping mark du client. */
export class ShippingMarkDto {
  @Nettoyer()
  @IsString({ message: 'Indiquez le shipping mark du client.' })
  @MinLength(1, { message: 'Indiquez le shipping mark du client.' })
  @MaxLength(60)
  shipping_mark: string;

  /** Prévenir le client par e-mail (activé par défaut) */
  @IsOptional()
  @IsBoolean()
  notifier = true;
}

/** PUT /api/admin/clients/:id/email : correction de l'e-mail d'un client qui n'a pas encore créé son mot de passe. */
export class EmailClientDto {
  @Nettoyer()
  @IsEmail({}, { message: 'Indiquez une adresse e-mail valide.' })
  @MaxLength(254)
  email: string;
}

/** 2. Partenaire : PUT /api/admin/dossiers/:id/partenaire */
export class PartenaireDto extends AvecNotification {
  @Texte(60) reference_paiement: string | null = null;
  @Jour('Date de paiement') date_paiement: string | null = null;
  @Texte(60) numero_bon_reception: string | null = null;
  @Jour('Date de réception') date_reception: string | null = null;

  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @Type(() => Number)
  @IsInt({ message: 'Nombre de cartons invalide.' })
  @Min(1, { message: 'Au moins 1 carton.' })
  @Max(100_000)
  nombre_cartons: number | null = null;

  @Mesure('Poids') poids_kg: number | null = null;
  @Mesure('Volume') volume_m3: number | null = null;
  @Texte(500) photo_url: string | null = null;
  @Jour('Date de départ estimée') depart_estime: string | null = null;
  @Jour('Date d’arrivée estimée à Tamatave') arrivee_port_estimee: string | null = null;
}

/** 3. Importation : PUT /api/admin/dossiers/:id/importation */
export class ImportationDto extends AvecNotification {
  @Texte(60) connaissement: string | null = null;
  @Jour('Date d’arrivée réelle à Tamatave') date_arrivee_port: string | null = null;
  @Jour('Date de dédouanement') date_dedouanement: string | null = null;
  @Jour('Date d’acheminement') date_acheminement: string | null = null;
  @Jour('Date de disponibilité de la marchandise') date_entreposage: string | null = null;
  @Jour('Date de livraison') date_livraison: string | null = null;
  @Jour('Date de récupération') date_recuperation: string | null = null;
}

/** Suivi client (toute l'équipe, à tout moment) : PUT /api/admin/dossiers/:id/suivi */
export class SuiviDto {
  @Jour('Date d’arrivée estimée') arrivee_estimee: string | null = null;
  @Texte(300) information: string | null = null;
}

/** Filtres des listes (back-office et espace client). */
export class FiltresDossiersDto {
  @IsOptional()
  @IsIn(Object.values(StatutDossier), { message: 'Statut inconnu.' })
  statut?: StatutDossier;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  pays_id?: number;

  /** Back-office : numéro de dossier, shipping mark, nom ou société du client, contenu */
  @IsOptional()
  @Nettoyer()
  @IsString()
  @MaxLength(80)
  recherche?: string;
}
