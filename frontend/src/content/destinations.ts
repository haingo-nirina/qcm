import { images } from "@/lib/images";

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

export const destinations: Destination[] = [
  {
    slug: "chine",
    drapeau: images.drapeauChine,
    code: "CN",
    nom: "Chine",
    villes: "Yiwu · Guangzhou",
    description:
      "À Yiwu et à Guangzhou, deux grands centres du commerce de gros chinois, nous trouvons vos fournisseurs, les payons et regroupons vos marchandises en groupage maritime jusqu’à Madagascar.",
    services: "Sourcing · Paiement · Fret · Douane",
    image: images.destinationChine,
  },
  {
    slug: "dubai",
    drapeau: images.drapeauEmirats,
    code: "AE",
    nom: "Dubaï",
    villes: "Deira · Jebel Ali",
    description:
      "Depuis Deira, quartier commerçant historique de Dubaï, et le port de Jebel Ali, nous sécurisons vos achats à Dubaï (électronique, matériaux, biens de consommation) et organisons l’acheminement vers Madagascar.",
    services: "Sourcing · Paiement · Fret · Douane",
    image: images.destinationDubai,
  },
  {
    slug: "inde",
    drapeau: images.drapeauInde,
    code: "IN",
    nom: "Inde",
    villes: "Ahmedabad",
    description:
      "Depuis Ahmedabad, nous trouvons vos fournisseurs indiens (textile, pièces, équipements, produits manufacturés), les payons et expédions vos marchandises jusqu’à Madagascar.",
    services: "Sourcing · Paiement · Fret · Douane",
    image: images.destinationInde,
  },
  {
    slug: "indonesie",
    drapeau: images.drapeauIndonesie,
    code: "ID",
    nom: "Indonésie",
    villes: "Jakarta",
    description:
      "Depuis Jakarta, nous vous mettons en relation avec des fournisseurs indonésiens fiables (mobilier, matières premières, produits alimentaires) et gérons tout le transport.",
    services: "Sourcing · Paiement · Fret · Douane",
    image: images.destinationIndonesie,
  },
];
