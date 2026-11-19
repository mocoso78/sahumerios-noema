import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL("https://effervescent-quokka-2c6826.netlify.app"),
  title: "Sahumerios Noema",
  description: "Taller de Yeso & Aromas • Venta Directa por Mayor y Menor.",
  manifest: "/manifest.json",
  openGraph: {
    title: "Sahumerios Noema - Tienda Oficial",
    description: "Descubrí nuestro catálogo de macetas, alhajeros, cascadas y sahumerios. ¡Llevá más, pagá menos con nuestros descuentos por cantidad!",
    siteName: "Sahumerios Noema",
    images: [
      {
        url: "/img/logo.png",
        width: 512,
        height: 512,
        alt: "Logo Sahumerios Noema",
      },
    ],
    locale: "es_AR",
    type: "website",
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es" className="h-full antialiased">
      <body className="min-h-full flex flex-col bg-stone-50 text-stone-900 selection:bg-amber-200">
        {children}
      </body>
    </html>
  );
}
