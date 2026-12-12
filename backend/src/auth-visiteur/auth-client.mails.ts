import { html, type MailContent } from '@nestjs/mail';
import { bouton, miseEnPage, NAVY, ORANGE, urlSite } from '../abonnes/abonnes.mails.js';

const pied = html`Quick Cargo Madagascar · Antananarivo<br>
  Cet e-mail concerne votre espace client : il n’est pas publicitaire.`;

/** Code à 8 chiffres (mot de passe oublié). */
export function mailCode(email: string, code: string, minutes: number): MailContent & { to: string } {
  const titre = 'Réinitialisez votre mot de passe';
  return {
    to: email,
    subject: `${code} : votre code Quick Cargo Madagascar`,
    html: miseEnPage(
      html`
        <h1 style="margin:0 0 12px;font-size:22px;color:${NAVY}">${titre}</h1>
        <p style="margin:0 0 16px">Saisissez ce code sur le site pour continuer :</p>
        <p style="margin:0 0 16px;font-size:34px;font-weight:700;letter-spacing:.25em;color:${NAVY}">${code}</p>
        <p style="margin:0 0 12px">Il est valable <strong>${minutes} minutes</strong>.</p>
        <p style="margin:16px 0 0;font-size:13px;color:#5A6987">
          Vous n’êtes pas à l’origine de cette demande ? Ignorez simplement cet e-mail : rien ne sera modifié.
          Ne communiquez jamais ce code, même à quelqu’un qui se présente comme Quick Cargo Madagascar.
        </p>
      `,
      pied,
    ),
  };
}

/** Bloc « shipping mark » commun aux e-mails : la marque encadrée et la consigne de marquage. */
function blocShippingMark(mark: string) {
  return html`
    <p style="margin:0 0 16px;display:inline-block;padding:12px 20px;border:2px dashed ${ORANGE};border-radius:12px;font-size:26px;font-weight:700;letter-spacing:.06em;color:${NAVY}">
      ${mark}
    </p>
    <p style="margin:0 0 12px">
      <strong>Inscrivez-le sur chacun de vos cartons</strong> avant de les envoyer à notre entrepôt :
      c’est ainsi que nous reconnaissons vos marchandises et que vous pourrez suivre vos colis depuis votre espace client.
    </p>
    <p style="margin:0 0 12px">
      Il est valable pour toutes nos origines : Chine, Dubaï, Indonésie et Inde. Dans votre espace client,
      téléchargez l’étiquette PDF en français et en anglais à envoyer à vos fournisseurs.
    </p>
  `;
}

/**
 * Compte ouvert par le commercial à la création d'un dossier : le client termine la configuration
 * en choisissant son mot de passe depuis le lien.
 */
export function mailInvitationClient(c: {
  email: string;
  prenom: string | null;
  /** Dernier dossier du client (null : renvoi sans dossier à citer) */
  numero_dossier: string | null;
  lien: string;
  jours: number;
}): MailContent & { to: string } {
  return {
    to: c.email,
    subject: `Votre espace client Quick Cargo Madagascar : créez votre mot de passe`,
    html: miseEnPage(
      html`
        <h1 style="margin:0 0 12px;font-size:22px;color:${NAVY}">${c.prenom ? html`Bonjour ${c.prenom},` : 'Bonjour,'}</h1>
        <p style="margin:0 0 12px">
          ${c.numero_dossier
            ? html`Notre équipe commerciale a ouvert votre dossier <strong>${c.numero_dossier}</strong>.`
            : 'Notre équipe commerciale a ouvert votre espace client.'}
          Votre compte client a été initié avec cette adresse e-mail : <strong>${c.email}</strong>.
        </p>
        <p style="margin:0 0 12px">
          Veuillez terminer la configuration de votre compte en créant votre mot de passe. Vous pourrez ensuite
          suivre vos dossiers depuis votre espace client.
        </p>
        ${bouton(c.lien, 'Créer mon mot de passe')}
        <p style="margin:16px 0 0;font-size:13px;color:#5A6987">
          Ce lien est valable ${c.jours} jours et ne sert qu’une fois. Passé ce délai, utilisez « Mot de passe oublié »
          sur la page de connexion de l’espace client.
        </p>
      `,
      pied,
    ),
  };
}

/** Le commercial vient d'attribuer (ou de modifier) le shipping mark du client. */
export function mailShippingMarkAttribue(c: {
  email: string;
  prenom: string | null;
  shipping_mark: string;
  ancien: string | null;
}): MailContent & { to: string } {
  return {
    to: c.email,
    subject: `Votre shipping mark Quick Cargo Madagascar : ${c.shipping_mark}`,
    html: miseEnPage(
      html`
        <h1 style="margin:0 0 12px;font-size:22px;color:${NAVY}">${c.prenom ? html`Bonjour ${c.prenom},` : 'Bonjour,'}</h1>
        <p style="margin:0 0 12px">
          ${c.ancien
            ? html`Votre shipping mark a changé : il remplace <strong>${c.ancien}</strong>. Voici le nouveau :`
            : 'Notre équipe vous a attribué votre shipping mark :'}
        </p>
        ${blocShippingMark(c.shipping_mark)}
        ${bouton(`${urlSite()}/espace-client`, 'Ouvrir mon espace client')}
      `,
      pied,
    ),
  };
}
