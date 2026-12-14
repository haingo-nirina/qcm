import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Serveur autonome (.next/standalone) pour l'image Docker de production
  output: "standalone",
  experimental: {
    agentFeedback: true,
  },
  cacheComponents: true,
  images: {
    // 75 : défaut ; 90 : cartes des destinations (traits fins)
    qualities: [75, 90],
    // Images externes acceptées par next/image (sans paramètre de requête : search vide) :
    // photos des publications (NOTRE compte Cloudinary) et photos de profil Google des commentateurs.
    remotePatterns: [
      ...(process.env.CLOUDINARY_CLOUD_NAME
        ? [
            {
              protocol: "https" as const,
              hostname: "res.cloudinary.com",
              pathname: `/${process.env.CLOUDINARY_CLOUD_NAME}/image/upload/**`,
              search: "",
            },
          ]
        : []),
      // Photos de profil Google : https://lh3.googleusercontent.com/a/… (et /a-/… pour les anciens comptes)
      { protocol: "https", hostname: "lh3.googleusercontent.com", pathname: "/a/**", search: "" },
      { protocol: "https", hostname: "lh3.googleusercontent.com", pathname: "/a-/**", search: "" },
    ],
  },
  partialPrefetching: true,
  async redirects() {
    return [
      // Ancienne page « Avis & FAQ » scindée en /experience-client et /faq.
      { source: "/avis-faq", destination: "/experience-client", permanent: true },
      // Plus d'inscription libre : le compte client est ouvert par le commercial (lien d'invitation par e-mail).
      { source: "/espace-client/inscription", destination: "/espace-client/connexion", permanent: true },
    ];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
