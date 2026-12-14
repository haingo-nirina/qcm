import type { Metadata } from "next";
import { ConfirmProvider } from "@/components/admin/ui/ConfirmDialog";
import { ToastProvider } from "@/components/admin/ui/Toaster";
import { classesPolices } from "@/lib/polices";
import "../globals.css";
import "./admin.css";

export const metadata: Metadata = {
  title: { default: "Back-office", template: "%s | Back-office QCM" },
  robots: { index: false, follow: false },
};

/**
 * Layout racine du back-office (hors [lang] : pas de version par langue).
 * Aucun élément du site public (ni menu, ni pied de page). Code chargé uniquement sous /admin.
 */
export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    <html lang="fr" className={classesPolices}>
      <body className="relative antialiased">
        <div className="bo">
          <ToastProvider>
            <ConfirmProvider>{children}</ConfirmProvider>
          </ToastProvider>
        </div>
      </body>
    </html>
  );
}
