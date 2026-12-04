"use client";

import Link from "next/link";
import { AlertTriangle, ArrowLeft, RotateCcw } from "lucide-react";

export default function ErrorPage({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-[#14181c] px-4 py-16 text-center text-slate-100">
      <div className="max-w-md space-y-5 rounded-2xl border border-slate-800 bg-[#1c2228] p-8 shadow-2xl">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-rose-500/30 bg-rose-500/10 text-rose-400">
          <AlertTriangle className="h-6 w-6" />
        </div>
        <h1 className="text-2xl font-extrabold tracking-tight text-white">
          Une erreur est survenue
        </h1>
        <p className="text-sm leading-relaxed text-slate-300">
          Le chargement de cette page a rencontré un problème momentané. Tu peux
          réessayer ou revenir au catalogue principal.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={reset}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#00e054] px-4 py-2 text-xs font-semibold text-[#0c1116] transition hover:bg-[#19e865]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Réessayer
          </button>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#14181c] px-4 py-2 text-xs font-medium text-slate-200 transition hover:border-slate-500 hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Retour à l&apos;accueil
          </Link>
        </div>
      </div>
    </main>
  );
}
