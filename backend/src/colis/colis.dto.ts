import { Type } from 'class-transformer';
import {
  IsBoolean,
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
import { LieuArrivee, ModeTransport, StatutColis } from '../generated/prisma/client.js';

const DATE_JOUR = /^\d{4}-\d{2}-\d{2}$/;

/** Détails d'un colis (création et modification). */
export class ColisDetailsDto {
  @Type(() => Number)
  @IsInt({ message: 'Choisissez l’origine du colis.' })
  @Min(1, { message: 'Choisissez l’origine du colis.' })
  pays_id: number;

  @Type(() => Number)
  @IsInt({ message: 'Indiquez le nombre de cartons.' })
  @Min(1, { message: 'Le colis contient au moins 1 carton.' })
  @Max(100_000)
  nombre_cartons: number;

  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @Type(() => Number)
  @IsNumber({}, { message: 'Poids invalide.' })
  @IsPositive({ message: 'Le poids doit être supérieur à 0.' })
  poids_kg: number | null = null;

  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @Type(() => Number)
  @IsNumber({}, { message: 'Volume invalide.' })
  @IsPositive({ message: 'Le volume doit être supérieur à 0.' })
  volume_m3: number | null = null;

  @NettoyerOuNull()
  @IsOptional()
  @IsString()
  @MaxLength(300, { message: 'Description trop longue (300 caractères maximum).' })
  description: string | null = null;

  @NettoyerOuNull()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  photo_url: string | null = null;

  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @IsIn(Object.values(ModeTransport), { message: 'Mode de transport inconnu.' })
  mode_transport: ModeTransport | null = null;

  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @IsIn(Object.values(LieuArrivee), { message: 'Lieu d’arrivée inconnu.' })
  lieu_arrivee: LieuArrivee | null = null;

  @NettoyerOuNull()
  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @Matches(DATE_JOUR, { message: 'Date d’arrivée estimée invalide.' })
  arrivee_estimee: string | null = null;
}

/** POST /api/admin/colis : le client est retrouvé par son shipping mark. */
export class CreationColisDto extends ColisDetailsDto {
  @Nettoyer()
  @IsString({ message: 'Indiquez le shipping mark du client.' })
  @MinLength(1, { message: 'Indiquez le shipping mark du client.' })
  @MaxLength(40)
  shipping_mark: string;

  /** Envoyer l'e-mail « reçu à l'entrepôt » au client (oui par défaut). */
  @IsOptional()
  @IsBoolean()
  notifier = true;
}

/** POST /api/admin/colis/:id/etapes : passe le colis à l'étape suivante (ou corrige). */
export class ChangerEtapeDto {
  @IsIn(Object.values(StatutColis), { message: 'Étape inconnue.' })
  statut: StatutColis;

  @NettoyerOuNull()
  @IsOptional()
  @IsString()
  @MaxLength(300, { message: 'Commentaire trop long (300 caractères maximum).' })
  commentaire: string | null = null;

  @IsOptional()
  @IsBoolean()
  notifier = true;
}

/** Filtres des listes (back-office et espace client). */
export class FiltresColisDto {
  @IsOptional()
  @IsIn(Object.values(StatutColis), { message: 'Étape inconnue.' })
  statut?: StatutColis;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  pays_id?: number;

  /** Back-office : shipping mark, nom ou société du client */
  @IsOptional()
  @Nettoyer()
  @IsString()
  @MaxLength(80)
  recherche?: string;
}
