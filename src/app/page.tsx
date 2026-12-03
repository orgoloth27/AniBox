import { Suspense } from "react";
import Link from "next/link";
import { Mail, Shield } from "lucide-react";
import { AniBoxApp } from "@/components/AniBoxApp";
import { SiteBanner } from "@/components/SiteBanner";

export default function HomePage() {
  return (
    <div className="flex min-h-screen flex-col">
      <div className="flex-1">
        <AniBoxApp
          bannerSlot={
            <Suspense fallback={null}>
              <SiteBanner />
            </Suspense>
          }
        />
      </div>
      <footer className="border-t border-slate-800/80 bg-[#111519] py-5 text-xs text-slate-400">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4">
          <p>AniBox — Journal d&apos;animés &amp; mangas</p>
          <nav className="flex items-center gap-4">
            <Link
              href="/contact"
              className="inline-flex items-center gap-1.5 text-slate-300 transition-colors hover:text-[#00e054]"
            >
              <Mail className="h-3.5 w-3.5" />
              Contact
            </Link>
            <Link
              href="/admin"
              className="inline-flex items-center gap-1.5 text-slate-400 transition-colors hover:text-white"
            >
              <Shield className="h-3.5 w-3.5" />
              Admin
            </Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}
