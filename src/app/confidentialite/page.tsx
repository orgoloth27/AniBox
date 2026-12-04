import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { serializeJsonLd } from "@/lib/seo";
import { buildBreadcrumbJsonLd } from "@/lib/seo-hubs";

export const metadata: Metadata = {
  title: "Politique de confidentialité",
  description:
    "Politique de confidentialité et gestion des données personnelles (RGPD) sur AniBox.",
  alternates: {
    canonical: "/confidentialite",
  },
  openGraph: {
    title: "Politique de confidentialité — AniBox",
    description:
      "Politique de confidentialité et gestion des données personnelles (RGPD) sur AniBox.",
    url: "/confidentialite",
    images: [{ url: "/opengraph-image", width: 1200, height: 630, alt: "AniBox" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Politique de confidentialité — AniBox",
    description:
      "Politique de confidentialité et gestion des données personnelles (RGPD) sur AniBox.",
  },
};

export default function ConfidentialitePage() {
  const breadcrumbJsonLd = buildBreadcrumbJsonLd([
    { name: "Accueil", path: "/" },
    { name: "Politique de confidentialité", path: "/confidentialite" },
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
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-300">
            <ShieldCheck className="h-3.5 w-3.5" />
            RGPD &amp; Vie privée
          </span>
        </div>

        <article className="space-y-8 rounded-2xl border border-slate-800 bg-[#1c2228] p-6 sm:p-8">
          <header className="space-y-2 border-b border-slate-800 pb-6">
            <h1 className="text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
              Politique de confidentialité
            </h1>
            <p className="text-xs text-slate-400">
              Transparence sur la collecte et la protection de tes données
              personnelles conformément au RGPD.
            </p>
          </header>

          <section className="space-y-2 text-sm leading-relaxed text-slate-300">
            <h2 className="text-base font-bold text-white">
              1. Données collectées
            </h2>
            <ul className="list-disc space-y-1.5 pl-5">
              <li>
                <strong>Compte utilisateur</strong> : adresse email, pseudonyme
                public, bio optionnelle et préférences de visibilité (profil
                public ou privé).
              </li>
              <li>
                <strong>Journal d&apos;animés &amp; mangas</strong> : œuvres
                suivies, statuts, progression d&apos;épisodes/tomes, notes et
                critiques.
              </li>
              <li>
                <strong>Formulaire de contact</strong> : nom, email et message
                envoyés volontairement via{" "}
                <Link
                  href="/contact"
                  className="text-[#00e054] underline underline-offset-4 hover:text-[#19e865]"
                >
                  /contact
                </Link>
                .
              </li>
            </ul>
          </section>

          <section className="space-y-2 text-sm leading-relaxed text-slate-300">
            <h2 className="text-base font-bold text-white">
              2. Finalité &amp; non-revente
            </h2>
            <p>
              Tes données servent uniquement à faire fonctionner ton compte,
              synchroniser ta liste dans le cloud, calculer tes recommandations
              personnalisées et afficher ton profil public si tu l&apos;actives.
              Aucune donnée personnelle n&apos;est vendue ni partagée à des
              courtiers publicitaires.
            </p>
          </section>

          <section className="space-y-2 text-sm leading-relaxed text-slate-300">
            <h2 className="text-base font-bold text-white">
              3. Cookies &amp; stockage local
            </h2>
            <p>
              AniBox utilise uniquement des cookies techniques strictement
              nécessaires à l&apos;authentification (session Supabase) ainsi que
              le stockage local du navigateur (`localStorage`) pour le mode
              invité. Aucun cookie publicitaire ou traceur tiers n&apos;est
              déposé.
            </p>
          </section>

          <section className="space-y-2 text-sm leading-relaxed text-slate-300">
            <h2 className="text-base font-bold text-white">
              4. Sous-traitants &amp; hébergement
            </h2>
            <p>
              Les données sont hébergées par <strong>Supabase</strong> (Union
              européenne), l&apos;application par <strong>Vercel</strong> (région
              Paris) et les emails transactionnels sont acheminés via{" "}
              <strong>Resend</strong>.
            </p>
          </section>

          <section className="space-y-2 text-sm leading-relaxed text-slate-300">
            <h2 className="text-base font-bold text-white">
              5. Tes droits (RGPD)
            </h2>
            <p>
              Tu peux à tout moment demander l&apos;accès, la rectification,
              l&apos;export ou la suppression définitive de ton compte et de tes
              données en écrivant via la{" "}
              <Link
                href="/contact"
                className="text-[#00e054] underline underline-offset-4 hover:text-[#19e865]"
              >
                page Contact
              </Link>
              . Tu peux également passer ton profil en privé à tout moment depuis
              tes paramètres.
            </p>
          </section>
        </article>
      </main>
    </div>
  );
}
