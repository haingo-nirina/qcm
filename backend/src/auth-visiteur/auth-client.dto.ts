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

export class RenvoiCodeDto {
  @Email()
  email: string;

  @IsIn(['mot_de_passe'])
  objet: 'mot_de_passe';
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

/** Lien d'invitation : jeton reçu par e-mail + mot de passe choisi. */
export class ActivationDto {
  @Email()
  email: string;

  @IsString()
  @Matches(/^[A-Za-z0-9_-]{43}$/, { message: 'Lien invalide : ouvrez-le à nouveau depuis l’e-mail reçu.' })
  jeton: string;

  @NouveauMotDePasse()
  mot_de_passe: string;
}
