import { html, type MailContent } from '@nestjs/mail';
import type { ModeExpedition, StatutDossier } from '../generated/prisma/client.js';
import { bouton, miseEnPage, NAVY, ORANGE, urlSite } from '../abonnes/abonnes.mails.js';
import { LIBELLES_STATUT, ORDRE_STATUTS } from './dossiers.statut.js';

export interface DossierPourMail {
  numero: string;
  statut: StatutDossier;
  contenu: string | null;
  mode_expedition: ModeExpedition | null;
  cbm: number | null;
  poids_kg: number | null;
  volume_m3: number | null;
  depart_estime: Date | null;
  arrivee_estimee: Date | null;
  information: string | null;
  pays: { nom: string } | null;
  utilisateur: { email: string; prenom: string | null; nom: string; shipping_mark: string | null };
}

/** Phrase d'annonce du statut (sujet et titre de l'e-mail). */
export function annonce(d: Pick<DossierPourMail, 'statut' | 'pays'>): string {
  switch (d.statut) {
    case 'creation_dossier':
      return d.pays ? `Votre dossier d’achat (${d.pays.nom}) est ouvert` : 'Votre dossier d’achat est ouvert';
    case 'attente_devis':
      return 'Votre demande est enregistrée : nous préparons votre devis';
    case 'attente_approbation':
      return 'Votre devis est prêt';
    case 'approuve_client':
      return 'Merci, votre devis est validé';
    case 'commande_client':
      return 'Votre commande est confirmée';
    case 'paiement_fournisseur':
      return 'Votre fournisseur a été payé';
    case 'reception_marchandise':
      return `Votre marchandise est arrivée à notre entrepôt${d.pays ? ` (${d.pays.nom})` : ''}`;
    case 'mise_fob':
      return 'Votre marchandise est prête à embarquer';
    case 'transit_maritime':
      return 'Votre marchandise est en mer vers Madagascar';
    case 'arrivee_port':
      return 'Le navire transportant votre marchandise est arrivé au port';
    case 'dedouanement':
      return 'Votre marchandise est en cours de dédouanement';
    case 'en_entrepot':
      return 'Votre marchandise est disponible à notre entrepôt';
    case 'livre':
      return 'Votre marchandise a été livrée / récupérée';
  }
}

const dateLongue = (d: Date) =>
  new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(d);
const nombre = (n: number) => new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 3 }).format(n);
export const LIBELLES_MODE: Record<ModeExpedition, string> = { groupage: 'Groupage', conteneur_plein: 'Conteneur plein' };
const avant = (s: StatutDossier, limite: StatutDossier) => ORDRE_STATUTS.indexOf(s) < ORDRE_STATUTS.indexOf(limite);

/** E-mail envoyé au client quand son dossier change de statut. */
export function mailEtapeDossier(d: DossierPourMail): MailContent & { to: string } {
  const ligne = (libelle: string, valeur: string | null) =>
    valeur
      ? html`<tr>
          <td style="padding:6px 12px 6px 0;color:#5A6987;white-space:nowrap">${libelle}</td>
          <td style="padding:6px 0;font-weight:700;color:${NAVY}">${valeur}</td>
        </tr>`
      : '';
  const mesures = [d.poids_kg ? `${nombre(d.poids_kg)} kg` : null, d.volume_m3 ? `${nombre(d.volume_m3)} m³` : null].filter(Boolean);
  const titre = annonce(d);
  const important = d.statut === 'arrivee_port' || d.statut === 'en_entrepot';

  return {
    to: d.utilisateur.email,
    subject: `${titre} · dossier ${d.numero}`,
    html: miseEnPage(
      html`
        <p style="margin:0 0 8px;font-size:12px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:${ORANGE}">
          Suivi de dossier · ${LIBELLES_STATUT[d.statut]}
        </p>
        <h1 style="margin:0 0 16px;font-size:22px;line-height:1.3;color:${NAVY}">${titre}</h1>
        <p style="margin:0 0 16px">Bonjour ${d.utilisateur.prenom ?? d.utilisateur.nom},</p>
        ${important
          ? html`<p style="margin:0 0 16px;padding:12px 16px;border-radius:12px;background:#FFF4E5;color:${NAVY}">
              ${d.statut === 'en_entrepot'
                ? 'Munissez-vous de votre shipping mark pour le retrait à l’agence.'
                : 'Votre marchandise va maintenant passer en dédouanement. Nous vous prévenons dès qu’elle est disponible.'}
            </p>`
          : ''}
        <table role="presentation" cellpadding="0" cellspacing="0" style="border-collapse:collapse;margin:0 0 16px">
          ${ligne('Dossier', d.numero)}
          ${ligne('Shipping mark', d.utilisateur.shipping_mark)}
          ${ligne('Destination', d.pays?.nom ?? null)}
          ${ligne('Contenu', d.contenu)}
          ${ligne('Expédition', d.mode_expedition && LIBELLES_MODE[d.mode_expedition])}
          ${ligne('Volume annoncé', d.cbm && avant(d.statut, 'reception_marchandise') ? `${nombre(d.cbm)} m³` : null)}
          ${ligne('Poids / volume', mesures.length ? mesures.join(' · ') : null)}
          ${ligne('Départ estimé', d.depart_estime && avant(d.statut, 'transit_maritime') ? dateLongue(d.depart_estime) : null)}
          ${ligne('Arrivée estimée', d.arrivee_estimee && avant(d.statut, 'arrivee_port') ? dateLongue(d.arrivee_estimee) : null)}
          ${ligne('Information', d.information)}
        </table>
        ${bouton(`${urlSite()}/espace-client`, 'Suivre mes dossiers')}
      `,
      html`Quick Cargo Madagascar · Antananarivo<br>
        Vous recevez cet e-mail car un dossier à votre shipping mark est suivi par Quick Cargo Madagascar.`,
    ),
  };
}

export interface DossierPourEquipe {
  id: number;
  numero: string;
  contenu: string | null;
  poids_kg: number | null;
  volume_m3: number | null;
  nombre_cartons: number | null;
  depart_estime: Date | null;
  pays: { nom: string } | null;
  utilisateur: { shipping_mark: string | null };
}

const A_FAIRE: Record<'partenaire' | 'importation', { titre: string; etapes: string }> = {
  partenaire: {
    titre: 'Commande client confirmée : à vous de jouer',
    etapes: 'paiement du fournisseur, réception de la marchandise, puis mise à FOB',
  },
  importation: {
    titre: 'Marchandise prête à embarquer',
    etapes: 'transit maritime (avec le N° de connaissement), arrivée au port, dédouanement, entrepôt et livraison',
  },
};

/** E-mail interne : un dossier arrive dans l'étape d'un membre de l'équipe (partenaire du pays ou importation). */
export function mailRelaisEquipe(
  dest: { email: string; nom: string },
  role: 'partenaire' | 'importation',
  d: DossierPourEquipe,
): MailContent & { to: string } {
  const { titre, etapes } = A_FAIRE[role];
  const mesures = [
    d.nombre_cartons ? `${d.nombre_cartons} carton${d.nombre_cartons > 1 ? 's' : ''}` : null,
    d.poids_kg ? `${nombre(d.poids_kg)} kg` : null,
    d.volume_m3 ? `${nombre(d.volume_m3)} m³` : null,
  ].filter(Boolean);
  const ligne = (libelle: string, valeur: string | null) =>
    valeur
      ? html`<tr>
          <td style="padding:6px 12px 6px 0;color:#5A6987;white-space:nowrap">${libelle}</td>
          <td style="padding:6px 0;font-weight:700;color:${NAVY}">${valeur}</td>
        </tr>`
      : '';

  return {
    to: dest.email,
    subject: `Dossier ${d.numero}${d.pays ? ` (${d.pays.nom})` : ''} à traiter · ${titre}`,
    html: miseEnPage(
      html`
        <p style="margin:0 0 8px;font-size:12px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:${ORANGE}">
          Back-office · dossier à traiter
        </p>
        <h1 style="margin:0 0 16px;font-size:22px;line-height:1.3;color:${NAVY}">${titre}</h1>
        <p style="margin:0 0 16px">Bonjour ${dest.nom},</p>
        <p style="margin:0 0 16px">Le dossier ${d.numero} attend maintenant votre étape : ${etapes}.</p>
        <table role="presentation" cellpadding="0" cellspacing="0" style="border-collapse:collapse;margin:0 0 16px">
          ${ligne('Dossier', d.numero)}
          ${ligne('Shipping mark', d.utilisateur.shipping_mark)}
          ${ligne('Pays d’achat', d.pays?.nom ?? null)}
          ${ligne('Contenu', d.contenu)}
          ${ligne('Colisage', mesures.length ? mesures.join(' · ') : null)}
          ${ligne('Départ estimé', role === 'importation' && d.depart_estime ? dateLongue(d.depart_estime) : null)}
        </table>
        ${bouton(`${urlSite()}/admin/dossiers?dossier=${d.id}`, 'Ouvrir le dossier')}
      `,
      html`Quick Cargo Madagascar · back-office<br>
        Vous recevez cet e-mail car votre compte de l’équipe QCM traite cette étape des dossiers.`,
    ),
  };
}
