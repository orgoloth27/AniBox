"use client";

import { useEffect } from "react";
import * as Sentry from "@sentry/nextjs";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);

  return (
    <html lang="fr" className="dark">
      <body className="flex min-h-screen flex-col items-center justify-center bg-[#14181c] px-4 text-center text-slate-100">
        <div className="max-w-md space-y-4 rounded-2xl border border-slate-800 bg-[#1c2228] p-8">
          <h1 className="text-2xl font-extrabold text-white">
            Une erreur inattendue est survenue
          </h1>
          <p className="text-sm text-slate-300">
            L&apos;incident a été signalé. Tu peux recharger la page pour
            reprendre ta navigation.
          </p>
          <button
            type="button"
            onClick={() => reset()}
            className="inline-flex min-h-11 items-center justify-center rounded-xl bg-[#00e054] px-5 py-2.5 text-sm font-bold text-[#0b1015] transition hover:bg-[#19f068]"
          >
            Réessayer
          </button>
        </div>
      </body>
    </html>
  );
}
