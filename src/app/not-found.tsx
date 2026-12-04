import Link from "next/link";
import { ArrowLeft, Compass, Film } from "lucide-react";

export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-[#14181c] px-4 py-16 text-center text-slate-100">
      <div className="max-w-md space-y-5 rounded-2xl border border-slate-800 bg-[#1c2228] p-8 shadow-2xl">
        <p className="font-mono text-xs font-semibold uppercase tracking-widest text-[#00e054]">
          Erreur 404
        </p>
        <h1 className="text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
          Page introuvable
        </h1>
        <p className="text-sm leading-relaxed text-slate-300">
          Cette fiche, ce profil ou cette page n&apos;existe pas (ou a été
          déplacé). Retourne au catalogue pour continuer ton suivi d&apos;animés
          et de mangas.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#00e054] px-4 py-2 text-xs font-semibold text-[#0c1116] transition hover:bg-[#19e865]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Retour à l&apos;accueil
          </Link>
          <Link
            href="/animes"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#14181c] px-4 py-2 text-xs font-medium text-slate-200 transition hover:border-slate-500 hover:text-white"
          >
            <Film className="h-3.5 w-3.5" />
            Meilleurs animés
          </Link>
          <Link
            href="/membres"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#14181c] px-4 py-2 text-xs font-medium text-slate-200 transition hover:border-slate-500 hover:text-white"
          >
            <Compass className="h-3.5 w-3.5" />
            Membres
          </Link>
        </div>
      </div>
    </main>
  );
}
