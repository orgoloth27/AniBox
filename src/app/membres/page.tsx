import { Suspense } from "react";
import { connection } from "next/server";
import type { Metadata } from "next";
import { listPublicProfiles } from "@/lib/public-profile";
import { SITE_URL, serializeJsonLd } from "@/lib/seo";
import { buildBreadcrumbJsonLd } from "@/lib/seo-hubs";
import { MembersDirectoryClient } from "@/components/MembersDirectoryClient";

export const metadata: Metadata = {
  title: "Membres",
  description:
    "Découvre les profils publics de la communauté AniBox, leurs listes d'animés et mangas, notes et critiques.",
  alternates: {
    canonical: "/membres",
  },
  openGraph: {
    title: "Membres — AniBox",
    description:
      "Découvre les profils publics de la communauté AniBox, leurs listes d'animés et mangas, notes et critiques.",
    url: "/membres",
    images: [{ url: "/opengraph-image", width: 1200, height: 630, alt: "AniBox" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Membres — AniBox",
    description:
      "Découvre les profils publics de la communauté AniBox, leurs listes d'animés et mangas, notes et critiques.",
  },
};

async function MembersContent() {
  await connection();
  const initialProfiles = await listPublicProfiles();

  const collectionJsonLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: "Membres AniBox",
    url: `${SITE_URL}/membres`,
    description:
      "Annuaire des profils publics de la communauté AniBox : listes d'animés, mangas, notes et critiques.",
    mainEntity: {
      "@type": "ItemList",
      itemListElement: initialProfiles.slice(0, 24).map((profile, idx) => ({
        "@type": "ListItem",
        position: idx + 1,
        name: `@${profile.username}`,
        url: `${SITE_URL}/u/${encodeURIComponent(profile.username)}`,
      })),
    },
  };

  const breadcrumbJsonLd = buildBreadcrumbJsonLd([
    { name: "Accueil", path: "/" },
    { name: "Membres", path: "/membres" },
  ]);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(collectionJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(breadcrumbJsonLd) }}
      />
      <MembersDirectoryClient initialProfiles={initialProfiles} />
    </>
  );
}

export default function MembersPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#14181c] text-sm text-slate-400">
          Chargement des membres...
        </div>
      }
    >
      <MembersContent />
    </Suspense>
  );
}
