-- Étape Partenaire : la photo à la réception est remplacée par une pièce jointe facultative (colonne photo_url conservée en base).
ALTER TYPE "type_piece" ADD VALUE 'reception';
