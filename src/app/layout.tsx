import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { Toaster } from "@/components/ui/sonner";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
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
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased dark`}
    >
      <body className="min-h-full flex flex-col bg-[#14181c] text-[#e5edf4]">
        {children}
        <Toaster />
      </body>
    </html>
  );
}
