import { html, type MailContent } from '@nestjs/mail';
import { bouton, miseEnPage, NAVY, ORANGE, urlSite } from '../abonnes/abonnes.mails.js';

const pied = html`Quick Cargo Madagascar · Antananarivo<br>
  Cet e-mail concerne votre espace client : il n’est pas publicitaire.`;

/** Code à 8 chiffres (inscription ou mot de passe oublié). */
export function mailCode(
  email: string,
  code: string,
  objet: 'inscription' | 'mot_de_passe',
  minutes: number,
): MailContent & { to: string } {
  const titre = objet === 'inscription' ? 'Confirmez votre inscription' : 'Réinitialisez votre mot de passe';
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

/** Bienvenue : rappelle le shipping mark à inscrire sur les cartons. */
export function mailBienvenueClient(c: { email: string; prenom: string; shipping_mark: string }): MailContent & {
  to: string;
} {
  return {
    to: c.email,
    subject: `Bienvenue ${c.prenom} : votre shipping mark est ${c.shipping_mark}`,
    html: miseEnPage(
      html`
        <h1 style="margin:0 0 12px;font-size:22px;color:${NAVY}">Bienvenue ${c.prenom} !</h1>
        <p style="margin:0 0 12px">Votre espace client Quick Cargo Madagascar est prêt. Voici votre shipping mark :</p>
        <p style="margin:0 0 16px;display:inline-block;padding:12px 20px;border:2px dashed ${ORANGE};border-radius:12px;font-size:26px;font-weight:700;letter-spacing:.06em;color:${NAVY}">
          ${c.shipping_mark}
        </p>
        <p style="margin:0 0 12px">
          <strong>Inscrivez-le sur chacun de vos cartons</strong> avant de les envoyer à notre entrepôt :
          c’est ainsi que nous reconnaissons vos marchandises et que vous pourrez suivre vos colis depuis votre espace client.
        </p>
        <p style="margin:0 0 12px">
          Il est valable pour toutes nos origines : Chine, Dubaï, Indonésie et Inde. Dans votre espace client,
          téléchargez l’étiquette PDF en français et en anglais à envoyer à vos fournisseurs.
        </p>
        ${bouton(`${urlSite()}/espace-client`, 'Ouvrir mon espace client')}
      `,
      pied,
    ),
  };
}
