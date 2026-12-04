import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, Mail } from "lucide-react";
import { serializeJsonLd } from "@/lib/seo";
import { buildBreadcrumbJsonLd } from "@/lib/seo-hubs";
import { ContactForm } from "@/components/contact/ContactForm";

export const metadata: Metadata = {
  title: "Contact",
  description: "Contacte l'équipe AniBox pour toute question ou suggestion.",
  alternates: {
    canonical: "/contact",
  },
  openGraph: {
    title: "Contact — AniBox",
    description: "Contacte l'équipe AniBox pour toute question ou suggestion.",
    url: "/contact",
    images: [{ url: "/opengraph-image", width: 1200, height: 630, alt: "AniBox" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Contact — AniBox",
    description: "Contacte l'équipe AniBox pour toute question ou suggestion.",
  },
};

export default function ContactPage() {
  const breadcrumbJsonLd = buildBreadcrumbJsonLd([
    { name: "Accueil", path: "/" },
    { name: "Contact", path: "/contact" },
  ]);

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-4 py-10">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(breadcrumbJsonLd) }}
      />
      <div className="flex items-center justify-between">
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-sm text-slate-400 transition-colors hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" />
          Retour à AniBox
        </Link>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-300">
          <Mail className="h-3.5 w-3.5" />
          Contact
        </span>
      </div>

      <header className="space-y-1">
        <h1 className="text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
          Contacter l&apos;équipe AniBox
        </h1>
        <p className="text-sm text-slate-300">
          Une suggestion, un bug à signaler ou une question sur tes données ?
          Écris-nous directement ici.
        </p>
      </header>

      <ContactForm />
    </main>
  );
}
