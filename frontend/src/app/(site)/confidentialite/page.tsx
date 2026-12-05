import type { Metadata } from "next";
import type { ReactNode } from "react";
import { PageHero } from "@/components/layout/PageHero";
import { siteConfig } from "@/config/site";

export const metadata: Metadata = {
  title: "Politique de confidentialité",
  description:
    "Quelles données personnelles Quick Cargo Madagascar collecte sur son site, pourquoi, combien de temps, et comment les consulter ou les supprimer.",
  alternates: { canonical: "/confidentialite" },
};

/** Date de dernière mise à jour affichée en haut de la page : à changer à chaque modification du texte. */
const MISE_A_JOUR = "4 décembre 2026";

function Section({ id, titre, children }: { id: string; titre: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="flex flex-col gap-3">
      <h2 id={id} className="m-0 text-[clamp(1.35rem,2.2vw,1.6rem)] leading-[1.25] text-navy">
        {titre}
      </h2>
      {children}
    </section>
  );
}

const p = "m-0 leading-[1.75] text-muted";
const ul = "m-0 flex list-disc flex-col gap-1.5 pl-5 leading-[1.7] text-muted";

/**
 * Politique de confidentialité : exigée par Google (et Facebook) pour publier la connexion
 * des visiteurs, et par la loi malgache n° 2014-038 sur la protection des données personnelles.
 * Garder ce texte fidèle à ce que le site collecte réellement (voir backend/prisma/schema.prisma).
 */
export default function ConfidentialitePage() {
  const mail = (
    <a className="font-semibold text-navy underline" href={`mailto:${siteConfig.email}`}>
      {siteConfig.email}
    </a>
  );

  return (
    <>
      <PageHero
        crumb="Confidentialité"
        title="Politique de confidentialité"
        intro="Les données que nous collectons sur ce site, pourquoi, et comment garder la main dessus."
        image="/assets/hero.jpg"
        position="80% 15%"
        compact
      />

      <section aria-label="Politique de confidentialité" className="section-x bg-white py-[80px]">
        <div className="container-qcm flex max-w-[820px] flex-col gap-10">
          <p className="m-0 text-sm text-subtle">Dernière mise à jour : {MISE_A_JOUR}</p>

          <Section id="responsable" titre="1. Qui est responsable de vos données ?">
            <p className={p}>
              Le site {siteConfig.url.replace(/^https?:\/\//, "")} est édité par {siteConfig.nom} (QCM),{" "}
              {siteConfig.adresseBureaux}, Madagascar. Pour toute question sur vos données : {mail}.
            </p>
          </Section>

          <Section id="donnees" titre="2. Quelles données collectons-nous ?">
            <p className={p}>Uniquement ce dont nous avons besoin, selon ce que vous faites sur le site :</p>
            <ul className={ul}>
              <li>
                <strong>Connexion avec Google ou Facebook</strong> (pour commenter ou partager votre expérience) :
                votre nom, votre adresse e-mail (si votre compte en a une), votre photo de profil et l’identifiant de
                votre compte. Nous ne recevons jamais votre mot de passe Google ou Facebook, ni vos publications,
                amis ou messages.
              </li>
              <li>
                <strong>Espace client</strong> : nom, prénom, société, adresse e-mail, numéro WhatsApp, mot de
                passe (enregistré chiffré, illisible même pour nous), votre shipping mark et le suivi de vos colis.
              </li>
              <li>
                <strong>Commentaires et expériences clients</strong> : le texte que vous publiez, affiché avec
                votre nom et votre photo.
              </li>
              <li>
                <strong>Newsletter</strong> : votre adresse e-mail.
              </li>
              <li>
                <strong>Demande de devis</strong> : nom, téléphone, entreprise et votre message.
              </li>
            </ul>
          </Section>

          <Section id="utilisation" titre="3. À quoi servent-elles ?">
            <ul className={ul}>
              <li>Vous connecter et garder votre session ouverte.</li>
              <li>Afficher vos commentaires et expériences, et les modérer.</li>
              <li>Suivre vos colis et vous prévenir de leur avancement.</li>
              <li>Répondre à vos demandes de devis.</li>
              <li>Vous envoyer nos nouveautés si vous êtes abonné à la newsletter.</li>
            </ul>
            <p className={p}>
              Nous ne vendons pas vos données et ne les utilisons pas pour de la publicité.
            </p>
          </Section>

          <Section id="partage" titre="4. Qui y a accès ?">
            <p className={p}>
              Seule l’équipe de QCM. Pour faire fonctionner le site, nous faisons appel à des prestataires
              techniques (hébergement du site, envoi des e-mails) qui ne peuvent utiliser vos données que pour ce
              service. Lorsque vous choisissez « Continuer avec Google » ou « Continuer avec Facebook », Google ou
              Meta nous transmet les informations listées plus haut, selon ses propres règles de confidentialité.
            </p>
          </Section>

          <Section id="cookies" titre="5. Cookies">
            <p className={p}>Le site n’utilise que des cookies nécessaires à son fonctionnement :</p>
            <ul className={ul}>
              <li>
                <strong>qcm_session</strong> : vous garde connecté pendant 30 jours au maximum.
              </li>
              <li>
                <strong>qcm_reacteur</strong> : évite qu’un même navigateur compte plusieurs « j’aime » sur un
                contenu (1 an).
              </li>
            </ul>
            <p className={p}>Aucun cookie publicitaire ni de mesure d’audience.</p>
          </Section>

          <Section id="conservation" titre="6. Combien de temps les gardons-nous ?">
            <ul className={ul}>
              <li>Compte (Google ou espace client) : tant qu’il existe, puis supprimé à votre demande.</li>
              <li>Newsletter : jusqu’à votre désabonnement, possible à tout moment via le lien de chaque e-mail.</li>
              <li>Demandes de devis : le temps de traiter votre demande et d’assurer le suivi commercial.</li>
            </ul>
          </Section>

          <Section id="droits" titre="7. Vos droits">
            <p className={p}>
              Conformément à la loi malgache n° 2014-038 sur la protection des données à caractère personnel, vous
              pouvez à tout moment consulter, corriger ou faire supprimer vos données, ou vous opposer à leur
              utilisation.
            </p>
          </Section>

          <Section id="suppression" titre="8. Supprimer vos données">
            <p className={p}>
              Envoyez un e-mail à {mail} avec pour objet « Suppression de mes données », depuis l’adresse liée à
              votre compte. Nous supprimons votre compte, vos commentaires, vos expériences et vos sessions dans un
              délai de 30 jours, et vous le confirmons par e-mail.
            </p>
            <p className={p}>
              Vous pouvez aussi retirer l’accès de notre site à votre compte Facebook depuis{" "}
              <a
                className="font-semibold text-navy underline"
                href="https://www.facebook.com/settings?tab=applications"
                target="_blank"
                rel="noopener noreferrer"
              >
                Paramètres → Applications et sites web
              </a>
              , ou à votre compte Google depuis{" "}
              <a
                className="font-semibold text-navy underline"
                href="https://myaccount.google.com/connections"
                target="_blank"
                rel="noopener noreferrer"
              >
                myaccount.google.com/connections
              </a>
              .
            </p>
          </Section>

          <Section id="contact" titre="9. Contact">
            <p className={p}>
              Une question sur cette politique ? Écrivez-nous à {mail} ou passez nous voir : {siteConfig.adresseBureaux}.
            </p>
          </Section>
        </div>
      </section>
    </>
  );
}
