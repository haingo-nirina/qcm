import { IsEmail, IsIn, IsString, Matches, MaxLength, MinLength } from 'class-validator';
import { Nettoyer } from '../commun/transformations.js';

const Email = () => (cible: object, cle: string) => {
  Nettoyer()(cible, cle);
  IsEmail({}, { message: 'Indiquez une adresse e-mail valide.' })(cible, cle);
  MaxLength(254)(cible, cle);
};

const Code = () => (cible: object, cle: string) => {
  Nettoyer()(cible, cle);
  Matches(/^\d{8}$/, { message: 'Le code contient 8 chiffres.' })(cible, cle);
};

const NouveauMotDePasse = () => (cible: object, cle: string) => {
  IsString({ message: 'Choisissez un mot de passe.' })(cible, cle);
  MinLength(8, { message: 'Le mot de passe doit contenir au moins 8 caractères.' })(cible, cle);
  // Limite haute : évite de faire hacher des textes énormes (déni de service)
  MaxLength(128, { message: 'Mot de passe trop long (128 caractères maximum).' })(cible, cle);
};

export class InscriptionDto {
  @Nettoyer()
  @IsString({ message: 'Indiquez votre nom.' })
  @MinLength(1, { message: 'Indiquez votre nom.' })
  @MaxLength(60)
  nom: string;

  @Nettoyer()
  @IsString({ message: 'Indiquez votre prénom.' })
  @MinLength(1, { message: 'Indiquez votre prénom.' })
  @MaxLength(60)
  prenom: string;

  @Email()
  email: string;

  @Nettoyer()
  @IsString({ message: 'Indiquez le nom de votre société.' })
  @MinLength(1, { message: 'Indiquez le nom de votre société.' })
  @MaxLength(100)
  societe: string;

  @Nettoyer()
  @IsString({ message: 'Indiquez votre numéro de téléphone.' })
  // Chiffres, espaces, +, tirets, points et parenthèses ; 8 à 20 caractères (ex. +261 34 12 345 67)
  @Matches(/^\+?[\d\s().-]{8,20}$/, { message: 'Indiquez un numéro de téléphone valide (ex. +261 34 12 345 67).' })
  telephone: string;

  @NouveauMotDePasse()
  mot_de_passe: string;
}

export class ConfirmationDto {
  @Email()
  email: string;

  @Code()
  code: string;
}

export class RenvoiCodeDto {
  @Email()
  email: string;

  @IsIn(['inscription', 'mot_de_passe'])
  objet: 'inscription' | 'mot_de_passe';
}

export class ConnexionClientDto {
  @Email()
  email: string;

  @IsString({ message: 'Indiquez votre mot de passe.' })
  @MinLength(1, { message: 'Indiquez votre mot de passe.' })
  @MaxLength(128, { message: 'Mot de passe trop long.' })
  mot_de_passe: string;
}

export class EmailDto {
  @Email()
  email: string;
}

export class ReinitialisationDto {
  @Email()
  email: string;

  @Code()
  code: string;

  @NouveauMotDePasse()
  mot_de_passe: string;
}
