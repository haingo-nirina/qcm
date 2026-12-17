import type { Traduit } from "@/i18n/config";

interface SiteConfig {
  nom: string;
  slogan: string;
  url: string;
  whatsapp: string;
  /** Numéros pour les appels : texte affiché + numéro du lien « tel: » (format international) + contact (facultatif). */
  telephones: { affiche: string; lien: string; nom?: string }[];
  email: string;
  adresseBureaux: string;
  adresseDepot: string;
  ville: string;
  /** Horaires d'ouverture, dans chaque langue du site. */
  horaires: Traduit;
  carteGoogleMapsEmbed: string;
  itineraireUrl: string;
}

/** Adresse de QCM affichée sur le site. */
const ADRESSE_QCM = "Lot III U 1 H Anosizato Est (route vers Ankadimbahoka)";
/**
 * Repère de QCM dans Google Maps : nom de la fiche Google « Quick Cargo Madagascar (QCM) » (Entrepôt)
 * + son Plus Code 3G34+XM, pour que l'épingle tombe exactement sur l'entrepôt (RN4, Anosizato Est).
 */
const RECHERCHE_MAPS = encodeURIComponent("Quick Cargo Madagascar (QCM), 3G34+XM Antananarivo");

/**
 * Réglages du site Quick Cargo Madagascar : SEUL fichier à modifier pour les coordonnées.
 * Les valeurs entre crochets sont des placeholders repris de la maquette.
 */
export const siteConfig: SiteConfig = {
  nom: "Quick Cargo Madagascar",
  slogan: "La clé de votre réussite",

  /** URL publique du site (balises SEO, sitemap). À définir dans .env : NEXT_PUBLIC_SITE_URL */
  url: process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000",

  /**
   * Numéro WhatsApp Business de l'entreprise, au format international sans « + ».
   * Tous les boutons WhatsApp du site ouvrent une conversation avec ce numéro.
   * L'équipe le partage sur plusieurs téléphones via « Appareils connectés » de WhatsApp Business.
   */
  whatsapp: "261321124240",

  telephones: [
    { affiche: "+261 38 16 242 16", lien: "+261381624216", nom: "M. Bourhan" },
    { affiche: "+261 32 11 242 20", lien: "+261321124220", nom: "Mme Anicha" },
    { affiche: "+261 32 11 242 40", lien: "+261321124240", nom: "M. Toavina" },
  ],

  email: "commercial@quickcargomadagascar.mg",

  adresseBureaux: `${ADRESSE_QCM}, Antananarivo`,
  adresseDepot: ADRESSE_QCM,
  ville: "Antananarivo, Madagascar",
  horaires: {
    fr: "Ouvert du lundi au vendredi de 8h à 17h et le samedi de 8h30 à 13h",
    en: "Open Monday to Friday from 8 am to 5 pm and Saturday from 8:30 am to 1 pm",
  },

  /** Carte Google Maps intégrée (src de l'iframe), centrée sur ADRESSE_QCM. Vide = emplacement réservé. */
  carteGoogleMapsEmbed: `https://maps.google.com/maps?q=${RECHERCHE_MAPS}&z=16&hl=fr&output=embed`,
  /** Lien « Itinéraire » : ouvre Google Maps avec l'itinéraire jusqu'à ADRESSE_QCM. Vide = bouton masqué. */
  itineraireUrl: `https://www.google.com/maps/dir/?api=1&destination=${RECHERCHE_MAPS}`,
};

/** Messages WhatsApp pré-remplis. */
export const messagesWhatsApp = {
  devis: "Bonjour Quick Cargo Madagascar, je souhaite recevoir un devis.",
  reservation: (pointDepart: string, dateCloture: string) =>
    `Bonjour Quick Cargo Madagascar, je souhaite réserver une place sur le départ groupage ${pointDepart} (clôture ${dateCloture}).`,
  partage: (titre: string) => `${titre} – Quick Cargo Madagascar`,
  questionDossier: (numero: string) => `Bonjour, question sur mon dossier ${numero}`,
} as const;

/**
 * Numéro WhatsApp de l'agence pour le bouton « Une question ? » des dossiers (espace client),
 * au format international sans « + ». Par défaut : le WhatsApp Business de l'entreprise.
 */
export const NUMERO_AGENCE = siteConfig.whatsapp;
