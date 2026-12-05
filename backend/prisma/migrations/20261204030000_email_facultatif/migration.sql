-- Connexion Facebook : un compte Facebook créé avec un numéro de téléphone n'a pas d'e-mail.
-- L'e-mail des utilisateurs devient facultatif (la contrainte d'unicité reste : plusieurs NULL sont permis).
ALTER TABLE "utilisateurs" ALTER COLUMN "email" DROP NOT NULL;
