import type { Metadata } from "next";
import { AppProvider } from "@/lib/store";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "ImmoCheck — Analyse d'annonces immobilières",
  description:
    "Rentabilité locative, acheter ou louer, marché et quartier : l'analyse complète d'une annonce immobilière.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="fr" className={`${inter.variable} h-full antialiased`}>
      <body className="min-h-full">
        <AppProvider>{children}</AppProvider>
      </body>
    </html>
  );
}
