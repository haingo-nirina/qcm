import { Inter, Poppins } from "next/font/google";

/** Polices communes au site public et au back-office (chacun a son propre layout racine). */
const poppins = Poppins({
  variable: "--font-poppins",
  subsets: ["latin"],
  weight: ["500", "600", "700", "800"],
  display: "swap",
});

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  display: "swap",
});

export const classesPolices = `${poppins.variable} ${inter.variable}`;
