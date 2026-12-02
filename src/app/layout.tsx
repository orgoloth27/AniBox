import type { Metadata } from "next";
import { Bricolage_Grotesque, DM_Sans, JetBrains_Mono } from "next/font/google";
import { Toaster } from "@/components/ui/sonner";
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

const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") ||
  "https://anibox-xi.vercel.app";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "AniBox — Ton journal d'animés et de mangas",
    template: "%s — AniBox",
  },
  description:
    "Note tes saisons d'animés, suis tes tomes de mangas et gère ta watchlist avec la simplicité de Letterboxd.",
  openGraph: {
    type: "website",
    locale: "fr_FR",
    url: SITE_URL,
    siteName: "AniBox",
    title: "AniBox — Ton journal d'animés et de mangas",
    description:
      "Note tes saisons d'animés, suis tes tomes de mangas et gère ta watchlist simplement.",
  },
  twitter: {
    card: "summary_large_image",
    title: "AniBox — Ton journal d'animés et de mangas",
    description:
      "Note tes saisons d'animés, suis tes tomes de mangas et gère ta watchlist simplement.",
  },
  robots: {
    index: true,
    follow: true,
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="fr"
      className={`${displayFont.variable} ${sansFont.variable} ${monoFont.variable} h-full antialiased dark`}
    >
      <body className="min-h-full flex flex-col bg-[#14181c] text-[#e5edf4]">
        {children}
        <Toaster />
      </body>
    </html>
  );
}
