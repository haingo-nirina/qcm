import type { Langue, Traduit } from "@/i18n/config";
import { images } from "@/lib/images";

/** Destination dans une langue (ce que reçoivent les composants). */
export interface Destination {
  /** Ancre d'URL : /destinations#chine */
  slug: string;
  code: string;
  nom: string;
  villes: string;
  description: string;
  services: string;
  /** Illustration affichée dans la fiche à la place du code pays. */
  image?: { src: string; width: number; height: number };
  /** Drapeau affiché dans le sélecteur de pays. */
  drapeau: { src: string; width: number; height: number };
}

type DestinationSource = Omit<Destination, "nom" | "description" | "services"> & {
  nom: Traduit;
  description: Traduit;
};

const servicesDestination: Traduit = {
  fr: "Sourcing · Paiement · Fret · Douane",
  en: "Sourcing · Payment · Freight · Customs",
};

const destinations: DestinationSource[] = [
  {
    slug: "chine",
    drapeau: images.drapeauChine,
    code: "CN",
    nom: { fr: "Chine", en: "China" },
    villes: "Yiwu · Guangzhou",
    description: {
      fr: "À Yiwu et à Guangzhou, deux grands centres du commerce de gros chinois, nous trouvons vos fournisseurs, les payons et regroupons vos marchandises en groupage maritime jusqu’à Madagascar.",
      en: "In Yiwu and Guangzhou, two major Chinese wholesale hubs, we find your suppliers, pay them and consolidate your goods by sea to Madagascar.",
    },
    image: images.destinationChine,
  },
  {
    slug: "dubai",
    drapeau: images.drapeauEmirats,
    code: "AE",
    nom: { fr: "Dubaï", en: "Dubai" },
    villes: "Deira · Jebel Ali",
    description: {
      fr: "Depuis Deira, quartier commerçant historique de Dubaï, et le port de Jebel Ali, nous sécurisons vos achats à Dubaï (électronique, matériaux, biens de consommation) et organisons l’acheminement vers Madagascar.",
      en: "From Deira, Dubai’s historic trading district, and the port of Jebel Ali, we secure your purchases in Dubai (electronics, materials, consumer goods) and organise shipping to Madagascar.",
    },
    image: images.destinationDubai,
  },
  {
    slug: "inde",
    drapeau: images.drapeauInde,
    code: "IN",
    nom: { fr: "Inde", en: "India" },
    villes: "Ahmedabad",
    description: {
      fr: "Depuis Ahmedabad, nous trouvons vos fournisseurs indiens (textile, pièces, équipements, produits manufacturés), les payons et expédions vos marchandises jusqu’à Madagascar.",
      en: "From Ahmedabad, we find your Indian suppliers (textiles, parts, equipment, manufactured goods), pay them and ship your goods to Madagascar.",
    },
    image: images.destinationInde,
  },
  {
    slug: "indonesie",
    drapeau: images.drapeauIndonesie,
    code: "ID",
    nom: { fr: "Indonésie", en: "Indonesia" },
    villes: "Jakarta",
    description: {
      fr: "Depuis Jakarta, nous vous mettons en relation avec des fournisseurs indonésiens fiables (mobilier, matières premières, produits alimentaires) et gérons tout le transport.",
      en: "From Jakarta, we connect you with reliable Indonesian suppliers (furniture, raw materials, food products) and handle all the transport.",
    },
    image: images.destinationIndonesie,
  },
];

/** Destinations avec les textes de la langue demandée. */
export function getDestinations(lang: Langue): Destination[] {
  return destinations.map((d) => ({
    ...d,
    nom: d.nom[lang],
    description: d.description[lang],
    services: servicesDestination[lang],
  }));
}
