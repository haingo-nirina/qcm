import { lienWhatsApp } from "@/lib/whatsapp";
import { Icon } from "@/components/ui/Icon";
import { getDictionnaire } from "@/i18n/serveur";

/** Bouton WhatsApp flottant, présent sur toutes les pages. */
export async function WhatsAppFloat() {
  const t = await getDictionnaire();
  return (
    <a
      className="wa-float btn fixed bottom-6 right-6 z-50 h-[62px] w-[62px] !p-0 bg-whatsapp text-[#06301A] shadow-[0_12px_30px_rgba(37,211,102,.45)] hover:text-[#06301A]"
      href={lienWhatsApp(t.whatsapp.devis)}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={t.commun.devisWhatsAppAria}
    >
      <Icon name="whatsapp" size={28} />
    </a>
  );
}
