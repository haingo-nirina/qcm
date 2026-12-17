import type { Langue, Traduit } from "@/i18n/config";

/** Questions fréquentes, dans chaque langue. */
const faq: Array<{ question: Traduit; reponse: Traduit }> = [
  {
    question: { fr: "Quel est le tarif au CBM (m³) ?", en: "What is the rate per CBM (m³)?" },
    reponse: {
      fr: "Nos tarifs sont calculés en fonction du volume de la marchandise, exprimé en mètres cubes (m³). Pour connaître le tarif applicable, nous vous invitons à contacter directement notre équipe commerciale.",
      en: "Our rates are based on the volume of the goods, expressed in cubic metres (m³). To find out the applicable rate, please contact our sales team directly.",
    },
  },
  {
    question: { fr: "Quel est le délai de transit ?", en: "What is the transit time?" },
    reponse: {
      fr: "Le délai de transit maritime est estimé entre 45 et 60 jours, à compter de la date de départ du navire.",
      en: "Sea transit time is estimated at 45 to 60 days from the vessel’s departure date.",
    },
  },
  {
    question: { fr: "Proposez-vous un service d’exportation ?", en: "Do you offer an export service?" },
    reponse: {
      fr: "Non, nous ne proposons pas de service d’exportation. Notre activité est exclusivement consacrée à l’importation.",
      en: "No, we do not offer an export service. Our business is dedicated exclusively to imports.",
    },
  },
  {
    question: {
      fr: "Proposez-vous un service d’expédition par voie aérienne ?",
      en: "Do you offer air freight shipping?",
    },
    reponse: {
      fr: "Non, nous proposons uniquement des services de transport maritime. Nous ne prenons pas en charge les expéditions par voie aérienne.",
      en: "No, we only offer sea freight services. We do not handle air shipments.",
    },
  },
  {
    question: { fr: "Est-il possible de négocier les tarifs ?", en: "Can the rates be negotiated?" },
    reponse: {
      fr: "Nos tarifs au CBM sont fixes et ne sont généralement pas négociables.",
      en: "Our CBM rates are fixed and are generally not negotiable.",
    },
  },
  {
    question: {
      fr: "Des remises peuvent-elles être accordées en fonction du volume ou de la quantité de marchandises ?",
      en: "Can discounts be granted based on the volume or quantity of goods?",
    },
    reponse: {
      fr: "Oui, des remises peuvent être envisagées en fonction du volume ou de la quantité de marchandises. Chaque demande sera étudiée selon les conditions définies avec notre responsable commercial.",
      en: "Yes, discounts may be considered depending on the volume or quantity of goods. Each request is reviewed according to the terms agreed with our sales manager.",
    },
  },
  {
    question: { fr: "Comment est calculé le prix au m³ ?", en: "How is the price per m³ calculated?" },
    reponse: {
      fr: "Le tarif au m³ communiqué initialement est donné à titre indicatif et constitue une estimation. Le montant définitif sera calculé à l’arrivée des marchandises à Antananarivo (Tana), après vérification et contre-mesure du volume réel, en tenant compte des taux en vigueur ainsi que des frais de fret et de dédouanement.",
      en: "The rate per m³ given initially is indicative and is an estimate. The final amount is calculated when the goods arrive in Antananarivo (Tana), after checking and re-measuring the actual volume, taking into account current rates as well as freight and customs clearance fees.",
    },
  },
  {
    question: { fr: "Quels sont les éventuels frais supplémentaires ?", en: "What additional fees may apply?" },
    reponse: {
      fr: "Les éventuels frais supplémentaires dépendent principalement de la nature des marchandises transportées. Pour obtenir des informations précises sur les frais applicables à votre marchandise, nous vous invitons à contacter directement notre équipe commerciale.",
      en: "Any additional fees mainly depend on the type of goods shipped. For precise information on the fees that apply to your goods, please contact our sales team directly.",
    },
  },
  {
    question: {
      fr: "Est-il possible de suivre l’acheminement de ma marchandise ?",
      en: "Can I track the shipment of my goods?",
    },
    reponse: {
      fr: "Oui, tout à fait ! Nos commerciaux assurent un suivi régulier de chaque expédition et restent en contact permanent avec les clients. Vous êtes informé des différentes étapes et de chaque mouvement important de votre marchandise jusqu’à son arrivée.",
      en: "Yes, absolutely! Our sales team regularly follows up on each shipment and stays in constant contact with customers. You are informed of every stage and every important movement of your goods until they arrive.",
    },
  },
];

export function getFaq(lang: Langue): Array<{ question: string; reponse: string }> {
  return faq.map((f) => ({ question: f.question[lang], reponse: f.reponse[lang] }));
}
