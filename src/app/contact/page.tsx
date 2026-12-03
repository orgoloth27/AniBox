import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, Mail } from "lucide-react";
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
  },
  twitter: {
    card: "summary_large_image",
    title: "Contact — AniBox",
    description: "Contacte l'équipe AniBox pour toute question ou suggestion.",
  },
};

export default function ContactPage() {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-4 py-10">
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

      <ContactForm />
    </main>
  );
}
