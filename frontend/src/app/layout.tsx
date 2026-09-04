import type { Metadata } from "next";
import { Fraunces, IBM_Plex_Mono, Inter } from "next/font/google";
import "./globals.css";

/**
 * Tipografi kararı (_DOCS/DESIGN_SYSTEM.md §4.1):
 *  • Fraunces      — YALNIZCA public sitenin başlıkları
 *  • Inter         — public gövde metni + admin panelinin TAMAMI
 *  • IBM Plex Mono — GTİP, RFQ referansı, UN/LOCODE gibi kodlar
 *
 * Türkçe (ş ğ ı İ ç ö ü) ve Almanca (ä ö ü ß) için latin-ext subset zorunlu.
 * Arapça için ayrı bir font ailesi (IBM Plex Sans Arabic) i18n fazında eklenecek.
 */
const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin", "latin-ext"],
  display: "swap",
});

const fraunces = Fraunces({
  variable: "--font-fraunces",
  subsets: ["latin", "latin-ext"],
  display: "swap",
});

const plexMono = IBM_Plex_Mono({
  variable: "--font-plex-mono",
  subsets: ["latin", "latin-ext"],
  weight: ["400", "500"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "US Garlic Land — Taşköprü, Türkiye",
  description:
    "Taşköprü sarımsağı üreticisi ve ihracatçısı. Coğrafi işaret tescilli, üç kuşaklık aile üretimi.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // lang/dir i18n fazında locale'e göre dinamikleşecek.
    // Türkçe büyük/küçük harf dönüşümü (İ/ı) için lang="tr" şarttır.
    <html
      lang="tr"
      dir="ltr"
      className={`${inter.variable} ${fraunces.variable} ${plexMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
