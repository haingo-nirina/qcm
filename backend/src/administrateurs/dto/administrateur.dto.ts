import { ArrayMaxSize, ArrayUnique, IsArray, IsBoolean, IsEmail, IsIn, IsInt, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { Nettoyer } from '../../commun/transformations.js';
import { RoleAdmin } from '../../generated/prisma/client.js';

export const LONGUEUR_MIN_MOT_DE_PASSE = 12;

/** Corps de POST /api/admin/administrateurs */
export class CreerAdministrateurDto {
  @Nettoyer()
  @IsString({ message: 'Le nom est obligatoire.' })
  @MinLength(2, { message: 'Le nom est obligatoire.' })
  @MaxLength(120, { message: 'Le nom est trop long (120 caractères maximum).' })
  nom: string;

  @Nettoyer()
  @IsEmail({}, { message: 'L’adresse e-mail n’est pas valide.' })
  @MaxLength(254)
  email: string;

  @IsIn(Object.values(RoleAdmin), { message: 'Rôle inconnu.' })
  role: RoleAdmin;

  @IsString({ message: 'Le mot de passe provisoire est obligatoire.' })
  @MinLength(LONGUEUR_MIN_MOT_DE_PASSE, {
    message: `Le mot de passe provisoire doit faire au moins ${LONGUEUR_MIN_MOT_DE_PASSE} caractères.`,
  })
  @MaxLength(256, { message: 'Mot de passe trop long.' })
  mot_de_passe: string;

  /** Partenaire : pays dont il traite les dossiers (au moins un). Ignoré pour les autres rôles. */
  @IsOptional()
  @IsArray({ message: 'Liste de pays invalide.' })
  @ArrayMaxSize(50)
  @ArrayUnique({ message: 'Un pays est en double.' })
  @IsInt({ each: true, message: 'Pays inconnu.' })
  pays_ids?: number[];
}

/** Corps de PATCH /api/admin/administrateurs/:id  ({ nom, email }, { mot_de_passe }, { role }, { actif } ou { pays_ids }) */
export class ModifierAdministrateurDto {
  @IsOptional()
  @Nettoyer()
  @IsString({ message: 'Le nom est obligatoire.' })
  @MinLength(2, { message: 'Le nom est obligatoire.' })
  @MaxLength(120, { message: 'Le nom est trop long (120 caractères maximum).' })
  nom?: string;

  @IsOptional()
  @Nettoyer()
  @IsEmail({}, { message: 'L’adresse e-mail n’est pas valide.' })
  @MaxLength(254)
  email?: string;

  /** Nouveau mot de passe provisoire (réinitialisation par un administrateur) */
  @IsOptional()
  @IsString({ message: 'Le mot de passe provisoire est obligatoire.' })
  @MinLength(LONGUEUR_MIN_MOT_DE_PASSE, {
    message: `Le mot de passe provisoire doit faire au moins ${LONGUEUR_MIN_MOT_DE_PASSE} caractères.`,
  })
  @MaxLength(256, { message: 'Mot de passe trop long.' })
  mot_de_passe?: string;

  @IsOptional()
  @IsIn(Object.values(RoleAdmin), { message: 'Rôle inconnu.' })
  role?: RoleAdmin;

  @IsOptional()
  @IsBoolean({ message: 'Valeur « actif » invalide.' })
  actif?: boolean;

  /** Partenaire : pays dont il traite les dossiers (au moins un). */
  @IsOptional()
  @IsArray({ message: 'Liste de pays invalide.' })
  @ArrayMaxSize(50)
  @ArrayUnique({ message: 'Un pays est en double.' })
  @IsInt({ each: true, message: 'Pays inconnu.' })
  pays_ids?: number[];
}

/** Corps de PATCH /api/admin/profil : chacun modifie son propre nom. */
export class ModifierProfilDto {
  @Nettoyer()
  @IsString({ message: 'Le nom est obligatoire.' })
  @MinLength(2, { message: 'Le nom est obligatoire.' })
  @MaxLength(120, { message: 'Le nom est trop long (120 caractères maximum).' })
  nom: string;
}

/** Corps de POST /api/admin/profil/mot-de-passe */
export class ChangerMotDePasseDto {
  @IsString({ message: 'Indiquez votre mot de passe actuel.' })
  @MinLength(1, { message: 'Indiquez votre mot de passe actuel.' })
  @MaxLength(256, { message: 'Mot de passe trop long.' })
  mot_de_passe_actuel: string;

  @IsString({ message: 'Indiquez le nouveau mot de passe.' })
  @MinLength(LONGUEUR_MIN_MOT_DE_PASSE, {
    message: `Le nouveau mot de passe doit faire au moins ${LONGUEUR_MIN_MOT_DE_PASSE} caractères.`,
  })
  @MaxLength(256, { message: 'Mot de passe trop long.' })
  nouveau_mot_de_passe: string;
}
