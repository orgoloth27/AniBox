import type { Metadata } from "next";
import { Bricolage_Grotesque, DM_Sans, JetBrains_Mono } from "next/font/google";
import { Toaster } from "@/components/ui/sonner";
import { SITE_URL, serializeJsonLd } from "@/lib/seo";
import "./globals.css";

const displayFont = Bricolage_Grotesque({
  variable: "--font-display",
  subsets: ["latin"],
  weight: ["600", "700", "800"],
});

const sansFont = DM_Sans({
  variable: "--font-sans",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

const monoFont = JetBrains_Mono({
  variable: "--font-mono",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  alternates: {
    canonical: "/",
  },
  title: {
    default: "AniBox — Ton journal d'animés et de mangas",
    template: "%s — AniBox",
  },
  description:
    "Note tes saisons d'animés, suis tes tomes de mangas, découvre des recommandations personnalisées et partage ton profil sur AniBox.",
  keywords: [
    "animé",
    "manga",
    "journal animé",
    "watchlist animé",
    "suivi épisodes",
    "recommandations animé",
    "AniBox",
  ],
  openGraph: {
    type: "website",
    locale: "fr_FR",
    url: SITE_URL,
    siteName: "AniBox",
    title: "AniBox — Ton journal d'animés et de mangas",
    description:
      "Note tes saisons d'animés, suis tes tomes de mangas et découvre des recommandations 100 % personnelles.",
  },
  twitter: {
    card: "summary_large_image",
    title: "AniBox — Ton journal d'animés et de mangas",
    description:
      "Note tes saisons d'animés, suis tes tomes de mangas et découvre des recommandations 100 % personnelles.",
  },
  robots: {
    index: true,
    follow: true,
  },
  verification: {
    google: "xnjU33dNk1XPBJL548PPyQysmVa_q9qwXy-QWnOBoyE",
  },
};

const websiteJsonLd = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  name: "AniBox",
  url: SITE_URL,
  inLanguage: "fr-FR",
  description:
    "Journal d'animés et de mangas : suivi d'épisodes et tomes, notes, critiques, recommandations personnalisées et profils publics.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="fr"
      className={`${displayFont.variable} ${sansFont.variable} ${monoFont.variable} h-full antialiased dark`}
    >
      <body className="min-h-full flex flex-col bg-[#14181c] text-[#e5edf4]">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: serializeJsonLd(websiteJsonLd) }}
        />
        {children}
        <Toaster />
      </body>
    </html>
  );
}
