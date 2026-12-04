import { Suspense } from "react";
import { cacheLife } from "next/cache";
import type { Metadata } from "next";
import Link from "next/link";
import { BookOpen, Film, Mail, Users } from "lucide-react";
import { searchMedia, type SearchMediaResult } from "@/lib/anilist";
import { AniBoxApp } from "@/components/AniBoxApp";
import { SiteBanner } from "@/components/SiteBanner";

export const metadata: Metadata = {
  alternates: {
    canonical: "/",
  },
};

async function getInitialCatalog(): Promise<SearchMediaResult | undefined> {
  "use cache";
  try {
    const res = await searchMedia({ type: "ALL", page: 1, perPage: 20 });
    cacheLife("hours");
    return res;
  } catch {
    cacheLife({ revalidate: 60 });
    return undefined;
  }
}

export default async function HomePage() {
  const initialCatalog = await getInitialCatalog();

  return (
    <div className="flex min-h-screen flex-col">
      <div className="flex-1">
        <AniBoxApp
          initialCatalog={initialCatalog}
          bannerSlot={
            <Suspense fallback={null}>
              <SiteBanner />
            </Suspense>
          }
        />
      </div>
      <footer className="border-t border-slate-800/80 bg-[#111519] py-6 text-xs text-slate-400">
        <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-slate-300">
            AniBox — Journal d&apos;animés &amp; mangas
          </p>
          <nav
            aria-label="Navigation catalogue et communauté"
            className="flex flex-wrap items-center gap-x-4 gap-y-2"
          >
            <Link
              href="/animes"
              className="inline-flex items-center gap-1.5 text-slate-300 transition-colors hover:text-[#00e054]"
            >
              <Film className="h-3.5 w-3.5" />
              Meilleurs animés
            </Link>
            <Link
              href="/mangas"
              className="inline-flex items-center gap-1.5 text-slate-300 transition-colors hover:text-[#00e054]"
            >
              <BookOpen className="h-3.5 w-3.5" />
              Meilleurs mangas
            </Link>
            <Link
              href="/genres/action"
              className="text-slate-400 transition-colors hover:text-white"
            >
              Action
            </Link>
            <Link
              href="/genres/fantasy"
              className="text-slate-400 transition-colors hover:text-white"
            >
              Fantasy
            </Link>
            <Link
              href="/genres/romance"
              className="text-slate-400 transition-colors hover:text-white"
            >
              Romance
            </Link>
            <Link
              href="/membres"
              className="inline-flex items-center gap-1.5 text-slate-300 transition-colors hover:text-[#00e054]"
            >
              <Users className="h-3.5 w-3.5" />
              Membres
            </Link>
            <Link
              href="/contact"
              className="inline-flex items-center gap-1.5 text-slate-300 transition-colors hover:text-[#00e054]"
            >
              <Mail className="h-3.5 w-3.5" />
              Contact
            </Link>
            <Link
              href="/mentions-legales"
              className="text-slate-400 transition-colors hover:text-white"
            >
              Mentions légales
            </Link>
            <Link
              href="/confidentialite"
              className="text-slate-400 transition-colors hover:text-white"
            >
              Confidentialité
            </Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}
