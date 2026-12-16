import type { NomIcone } from "@/components/ui/Icon";
import type { Langue, Traduit } from "@/i18n/config";
import { images } from "@/lib/images";

/** Service dans une langue (ce que reçoivent les composants). */
export interface Service {
  numero: string;
  titre: string;
  /** Phrase d'accroche (sous le titre sur la page Services, et cartes de l'accueil) */
  resume: string;
  description: string;
  points: string[];
  /** Phrase de conclusion facultative, sous les points */
  conclusion?: string;
  icone: NomIcone;
  /** Illustration facultative de la vignette (page Services) ; sinon dégradé + icône */
  image?: { src: string; position?: string };
}

/** Service avec ses textes dans chaque langue (à éditer ici). */
interface ServiceSource {
  numero: string;
  titre: Traduit;
  resume: Traduit;
  description: Traduit;
  points: Traduit<string[]>;
  conclusion?: Traduit;
  icone: NomIcone;
  image?: { src: string; position?: string };
}

const services: ServiceSource[] = [
  {
    numero: "01",
    titre: { fr: "Sourcing et achat de marchandises", en: "Sourcing and purchasing of goods" },
    resume: {
      fr: "Trouvez les bons produits, au meilleur prix à l’étranger.",
      en: "Find the right products abroad, at the best price.",
    },
    description: {
      fr: "Vous recherchez un produit ou une marchandise à l’international ? Quick Cargo Madagascar se charge de trouver les fournisseurs adaptés à vos besoins et à votre budget.",
      en: "Looking for a product or goods abroad? Quick Cargo Madagascar finds the suppliers that match your needs and your budget.",
    },
    points: {
      fr: [
        "Nous recherchons les produits demandés, identifions les fournisseurs potentiels et vous proposons les meilleures options en fonction de vos critères.",
        "Une fois votre choix validé, nous pouvons également prendre en charge la commande et effectuer directement les achats auprès des fournisseurs.",
        "Le petit plus : vous réglez vos achats directement en Ariary auprès de Quick Cargo Madagascar. Nous nous occupons ensuite du paiement de vos fournisseurs dans leur monnaie locale.",
      ],
      en: [
        "We search for the products you need, identify potential suppliers and offer you the best options based on your criteria.",
        "Once you have confirmed your choice, we can also handle the order and make the purchases directly from the suppliers.",
        "The extra advantage: you pay for your purchases in Ariary directly to Quick Cargo Madagascar. We then pay your suppliers in their local currency.",
      ],
    },
    conclusion: {
      fr: "Vous gagnez du temps, simplifiez vos transactions et évitez les complications liées aux paiements internationaux.",
      en: "You save time, simplify your transactions and avoid the hassle of international payments.",
    },
    icone: "sourcing",
    image: { src: images.sourcingAchat.src, position: "60% 50%" },
  },
  {
    numero: "02",
    titre: { fr: "Paiement fournisseurs", en: "Supplier payment" },
    resume: {
      fr: "Vos paiements internationaux, en toute simplicité.",
      en: "Your international payments, made simple.",
    },
    description: {
      fr: "Vous avez déjà trouvé votre fournisseur, mais vous rencontrez des difficultés pour effectuer le paiement de votre facture à l’étranger ?",
      en: "You have already found your supplier, but are having trouble paying your invoice abroad?",
    },
    points: {
      fr: [
        "Quick Cargo Madagascar vous propose un service de paiement fournisseurs simple et pratique. Confiez-nous votre facture et nous prenons en charge le règlement auprès de votre fournisseur, selon les modalités convenues.",
        "Plus besoin de vous soucier des démarches de paiement à l’international : nous facilitons vos transactions pour vous permettre de vous concentrer sur votre activité.",
      ],
      en: [
        "Quick Cargo Madagascar offers a simple and convenient supplier payment service. Send us your invoice and we pay your supplier according to the agreed terms.",
        "No more worrying about international payment procedures: we make your transactions easier so you can focus on your business.",
      ],
    },
    icone: "paiement",
    image: { src: images.paiementFournisseurs.src, position: "70% 50%" },
  },
  {
    numero: "03",
    titre: { fr: "Fret et dédouanement", en: "Freight and customs clearance" },
    resume: {
      fr: "De votre fournisseur jusqu’à Madagascar, nous organisons le transport de vos marchandises.",
      en: "From your supplier to Madagascar, we organise the transport of your goods.",
    },
    description: {
      fr: "L’importation ne devrait pas être une source de complications. Quick Cargo Madagascar vous accompagne dans l’organisation du transport international de vos marchandises ainsi que dans les formalités de dédouanement.",
      en: "Importing should not be complicated. Quick Cargo Madagascar helps you organise the international transport of your goods and handles the customs clearance formalities.",
    },
    points: {
      fr: [
        "Nous prenons en charge les différentes étapes nécessaires à l’acheminement de vos marchandises, depuis leur expédition jusqu’à leur arrivée à Madagascar.",
        "Notre objectif : vous proposer une solution logistique efficace, avec un accompagnement adapté pour faciliter vos importations en toute sérénité.",
      ],
      en: [
        "We take care of every step needed to move your goods, from shipment to arrival in Madagascar.",
        "Our goal: to offer you an efficient logistics solution, with tailored support so you can import with peace of mind.",
      ],
    },
    icone: "fret",
    image: { src: images.fretDedouanement.src, position: "85% 50%" },
  },
  {
    numero: "04",
    titre: { fr: "Livraison à domicile", en: "Home delivery" },
    resume: {
      fr: "Vos marchandises arrivent jusqu’à votre porte !",
      en: "Your goods delivered right to your door!",
    },
    description: {
      fr: "Parce que votre confort est notre priorité, Quick Cargo Madagascar vous propose un service de livraison directement à domicile.",
      en: "Because your comfort is our priority, Quick Cargo Madagascar offers a direct home delivery service.",
    },
    points: {
      fr: [
        "Une fois vos marchandises arrivées dans notre dépôt, nous organisons leur livraison à l’adresse de votre choix, afin de vous éviter les déplacements et les contraintes liées à la récupération de vos colis.",
        "Que vous soyez un particulier ou un professionnel, nous faisons le nécessaire pour que vos marchandises arrivent jusqu’à vous simplement et efficacement.",
      ],
      en: [
        "Once your goods arrive at our warehouse, we deliver them to the address of your choice, so you don’t have to travel or worry about collecting your parcels.",
        "Whether you are an individual or a business, we make sure your goods reach you simply and efficiently.",
      ],
    },
    icone: "livraison",
    image: { src: images.livraisonDomicile.src, position: "60% 55%" },
  },
];

/** Services avec les textes de la langue demandée. */
export function getServices(lang: Langue): Service[] {
  return services.map((s) => ({
    numero: s.numero,
    titre: s.titre[lang],
    resume: s.resume[lang],
    description: s.description[lang],
    points: s.points[lang],
    conclusion: s.conclusion?.[lang],
    icone: s.icone,
    image: s.image,
  }));
}
