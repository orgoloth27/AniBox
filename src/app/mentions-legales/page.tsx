import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, Scale } from "lucide-react";
import { SITE_URL, serializeJsonLd } from "@/lib/seo";
import { buildBreadcrumbJsonLd } from "@/lib/seo-hubs";

export const metadata: Metadata = {
  title: "Mentions légales",
  description:
    "Mentions légales du site AniBox : éditeur, hébergement Vercel, propriété intellectuelle et données AniList.",
  alternates: {
    canonical: "/mentions-legales",
  },
  openGraph: {
    title: "Mentions légales — AniBox",
    description:
      "Mentions légales du site AniBox : éditeur, hébergement et propriété intellectuelle.",
    url: "/mentions-legales",
    images: [{ url: "/opengraph-image", width: 1200, height: 630, alt: "AniBox" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Mentions légales — AniBox",
    description:
      "Mentions légales du site AniBox : éditeur, hébergement et propriété intellectuelle.",
  },
};

export default function MentionsLegalesPage() {
  const breadcrumbJsonLd = buildBreadcrumbJsonLd([
    { name: "Accueil", path: "/" },
    { name: "Mentions légales", path: "/mentions-legales" },
  ]);

  return (
    <div className="min-h-screen bg-[#14181c] text-slate-100">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(breadcrumbJsonLd) }}
      />
      <main className="mx-auto max-w-3xl px-4 py-10">
        <div className="mb-8 flex items-center justify-between gap-2">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-sm text-slate-400 transition hover:text-white"
          >
            <ArrowLeft className="h-4 w-4" />
            Retour à AniBox
          </Link>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-700 bg-[#1c2228] px-3 py-1 text-xs font-medium text-slate-300">
            <Scale className="h-3.5 w-3.5 text-[#00e054]" />
            Informations légales
          </span>
        </div>

        <article className="space-y-8 rounded-2xl border border-slate-800 bg-[#1c2228] p-6 sm:p-8">
          <header className="space-y-2 border-b border-slate-800 pb-6">
            <h1 className="text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
              Mentions légales
            </h1>
            <p className="text-xs text-slate-400">
              Conformément à l&apos;article 6 de la loi n° 2004-575 du 21 juin
              2004 pour la confiance dans l&apos;économie numérique (LCEN).
            </p>
          </header>

          <section className="space-y-2 text-sm leading-relaxed text-slate-300">
            <h2 className="text-base font-bold text-white">1. Éditeur du site</h2>
            <p>
              Le site <strong>AniBox</strong> ({SITE_URL}) est un projet
              indépendant de journal et de suivi d&apos;animés et de mangas.
            </p>
            <p>
              Pour toute question, signalement ou demande de retrait, tu peux
              contacter l&apos;éditeur via la{" "}
              <Link
                href="/contact"
                className="text-[#00e054] underline underline-offset-4 hover:text-[#19e865]"
              >
                page Contact
              </Link>
              .
            </p>
          </section>

          <section className="space-y-2 text-sm leading-relaxed text-slate-300">
            <h2 className="text-base font-bold text-white">2. Hébergement</h2>
            <p>
              L&apos;application web est hébergée par{" "}
              <strong>Vercel Inc.</strong>, 440 N Barranca Ave #4133, Covina, CA
              91723, États-Unis (infrastructure de déploiement en région Europe —
              Paris `cdg1`).
            </p>
            <p>
              La base de données et l&apos;authentification sont opérées par{" "}
              <strong>Supabase Inc.</strong> sur des serveurs situés dans
              l&apos;Union européenne.
            </p>
          </section>

          <section className="space-y-2 text-sm leading-relaxed text-slate-300">
            <h2 className="text-base font-bold text-white">
              3. Propriété intellectuelle &amp; données tierces
            </h2>
            <p>
              Les métadonnées, affiches et informations relatives aux animés et
              mangas proviennent de l&apos;API publique{" "}
              <strong>AniList</strong> et restent la propriété exclusive de
              leurs ayants droit respectifs.
            </p>
            <p>
              Les critiques, notes et listes rédigées par les membres restent la
              propriété de leurs auteurs. L&apos;interface et le code source
              d&apos;AniBox ne peuvent être reproduits sans autorisation.
            </p>
          </section>

          <section className="space-y-2 text-sm leading-relaxed text-slate-300">
            <h2 className="text-base font-bold text-white">
              4. Données personnelles
            </h2>
            <p>
              Pour connaître en détail les données collectées, leurs finalités et
              exercer tes droits RGPD (accès, rectification, suppression),
              consulte notre{" "}
              <Link
                href="/confidentialite"
                className="text-[#00e054] underline underline-offset-4 hover:text-[#19e865]"
              >
                Politique de confidentialité
              </Link>
              .
            </p>
          </section>
        </article>
      </main>
    </div>
  );
}
