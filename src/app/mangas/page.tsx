import { cacheLife } from "next/cache";
import type { Metadata } from "next";
import { searchMedia } from "@/lib/anilist";
import { CatalogHubView } from "@/components/CatalogHubView";

export const metadata: Metadata = {
  title: "Meilleurs mangas à lire — Top & classiques",
  description:
    "Explore les meilleurs mangas, manhwas et webtoons les mieux notés. Suis tes tomes et chapitres lus, note tes lectures et partage ton profil sur AniBox.",
  alternates: {
    canonical: "/mangas",
  },
  openGraph: {
    type: "website",
    url: "/mangas",
    title: "Meilleurs mangas à lire — AniBox",
    description:
      "Explore les meilleurs mangas, manhwas et webtoons les mieux notés sur AniBox.",
    images: [{ url: "/opengraph-image", width: 1200, height: 630, alt: "AniBox" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Meilleurs mangas à lire — AniBox",
    description:
      "Explore les meilleurs mangas, manhwas et webtoons les mieux notés sur AniBox.",
  },
};

async function getTopMangas() {
  "use cache";
  try {
    const res = await searchMedia({
      type: "MANGA",
      sort: "POPULARITY_DESC",
      page: 1,
      perPage: 25,
    });
    cacheLife("hours");
    return res.items;
  } catch {
    cacheLife({ revalidate: 60 });
    return [];
  }
}

export default async function MangasHubPage() {
  const items = await getTopMangas();

  return (
    <CatalogHubView
      title="Meilleurs mangas à lire"
      intro="Shōnen incontournables, seinen cultes, manhwas et webtoons : découvre les mangas les plus suivis et les mieux notés à ajouter à ta bibliothèque AniBox."
      canonicalPath="/mangas"
      activeSlug="mangas"
      breadcrumbs={[
        { name: "Accueil", path: "/" },
        { name: "Mangas", path: "/mangas" },
      ]}
      items={items}
    />
  );
}
