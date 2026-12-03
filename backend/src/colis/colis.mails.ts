import { html, type MailContent } from '@nestjs/mail';
import type { LieuArrivee, ModeTransport, StatutColis } from '../generated/prisma/client.js';
import { bouton, miseEnPage, NAVY, ORANGE, urlSite } from '../abonnes/abonnes.mails.js';
import { LIBELLES_LIEU, LIBELLES_STATUT, LIBELLES_TRANSPORT } from './colis.libelles.js';

export interface ColisPourMail {
  id: number;
  statut: StatutColis;
  nombre_cartons: number;
  poids_kg: number | null;
  volume_m3: number | null;
  description: string | null;
  mode_transport: ModeTransport | null;
  lieu_arrivee: LieuArrivee | null;
  arrivee_estimee: Date | null;
  pays: { nom: string };
  utilisateur: { email: string; prenom: string | null; nom: string; shipping_mark: string | null };
}

/** Phrase d'annonce de l'étape (sujet et titre de l'e-mail). */
export function annonce(c: Pick<ColisPourMail, 'statut' | 'mode_transport' | 'lieu_arrivee' | 'pays'>): string {
  switch (c.statut) {
    case 'recu_entrepot':
      return `Votre colis est bien arrivé à notre entrepôt (${c.pays.nom})`;
    case 'expedie':
      return `Votre colis est en route vers Madagascar${c.mode_transport ? ` (${LIBELLES_TRANSPORT[c.mode_transport]})` : ''}`;
    case 'arrive_madagascar':
      return `Votre colis est arrivé à Madagascar${c.lieu_arrivee ? ` (${LIBELLES_LIEU[c.lieu_arrivee]})` : ''}`;
    case 'en_dedouanement':
      return 'Votre colis est en cours de dédouanement';
    case 'disponible':
      return 'Votre colis est disponible : vous pouvez venir le retirer à l’agence';
    case 'livre':
      return 'Votre colis a été livré / retiré';
  }
}

const dateLongue = (d: Date) =>
  new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(d);
const nombre = (n: number) => new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 3 }).format(n);

/** E-mail envoyé au client à chaque changement d'étape de son colis. */
export function mailEtapeColis(c: ColisPourMail, commentaire: string | null): MailContent & { to: string } {
  const ligne = (libelle: string, valeur: string | null) =>
    valeur
      ? html`<tr>
          <td style="padding:6px 12px 6px 0;color:#5A6987;white-space:nowrap">${libelle}</td>
          <td style="padding:6px 0;font-weight:700;color:${NAVY}">${valeur}</td>
        </tr>`
      : '';
  const mesures = [
    c.poids_kg ? `${nombre(c.poids_kg)} kg` : null,
    c.volume_m3 ? `${nombre(c.volume_m3)} m³` : null,
  ].filter(Boolean);
  const titre = annonce(c);
  const important = c.statut === 'arrive_madagascar' || c.statut === 'disponible';

  return {
    to: c.utilisateur.email,
    subject: `${titre} · colis n° ${c.id}`,
    html: miseEnPage(
      html`
        <p style="margin:0 0 8px;font-size:12px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:${ORANGE}">
          Suivi de colis · ${LIBELLES_STATUT[c.statut]}
        </p>
        <h1 style="margin:0 0 16px;font-size:22px;line-height:1.3;color:${NAVY}">${titre}</h1>
        <p style="margin:0 0 16px">Bonjour ${c.utilisateur.prenom ?? c.utilisateur.nom},</p>
        ${important
          ? html`<p style="margin:0 0 16px;padding:12px 16px;border-radius:12px;background:#FFF4E5;color:${NAVY}">
              ${c.statut === 'disponible'
                ? 'Munissez-vous de votre shipping mark pour le retrait à l’agence.'
                : 'Votre colis va maintenant passer en dédouanement. Nous vous prévenons dès qu’il est disponible.'}
            </p>`
          : ''}
        <table role="presentation" cellpadding="0" cellspacing="0" style="border-collapse:collapse;margin:0 0 16px">
          ${ligne('Colis', `n° ${c.id}`)}
          ${ligne('Shipping mark', c.utilisateur.shipping_mark)}
          ${ligne('Origine', c.pays.nom)}
          ${ligne('Cartons', String(c.nombre_cartons))}
          ${ligne('Poids / volume', mesures.length ? mesures.join(' · ') : null)}
          ${ligne('Contenu', c.description)}
          ${ligne('Arrivée estimée', c.arrivee_estimee && c.statut !== 'livre' ? dateLongue(c.arrivee_estimee) : null)}
          ${ligne('Précision', commentaire)}
        </table>
        ${bouton(`${urlSite()}/espace-client`, 'Suivre mes colis')}
      `,
      html`Quick Cargo Madagascar · Antananarivo<br>
        Vous recevez cet e-mail car un colis à votre shipping mark est suivi par Quick Cargo Madagascar.`,
    ),
  };
}
