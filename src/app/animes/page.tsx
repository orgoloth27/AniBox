import { cacheLife } from "next/cache";
import type { Metadata } from "next";
import { searchMedia } from "@/lib/anilist";
import { CatalogHubView } from "@/components/CatalogHubView";

export const metadata: Metadata = {
  title: "Meilleurs animés à voir — Top & tendances",
  description:
    "Découvre les meilleurs animés du moment et les séries japonaises les mieux notées. Suis tes épisodes, note tes saisons et partage ton profil sur AniBox.",
  alternates: {
    canonical: "/animes",
  },
  openGraph: {
    type: "website",
    url: "/animes",
    title: "Meilleurs animés à voir — AniBox",
    description:
      "Découvre les meilleurs animés du moment et les séries japonaises les mieux notées sur AniBox.",
    images: [{ url: "/opengraph-image", width: 1200, height: 630, alt: "AniBox" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Meilleurs animés à voir — AniBox",
    description:
      "Découvre les meilleurs animés du moment et les séries japonaises les mieux notées sur AniBox.",
  },
};

async function getTopAnimes() {
  "use cache";
  try {
    const res = await searchMedia({
      type: "ANIME",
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

export default async function AnimesHubPage() {
  const items = await getTopAnimes();

  return (
    <CatalogHubView
      title="Meilleurs animés à voir"
      intro="Retrouve les séries et films d'animation japonaise les plus populaires et les mieux notés. Clique sur une fiche pour consulter le synopsis, les saisons liées et les avis de la communauté AniBox."
      canonicalPath="/animes"
      activeSlug="animes"
      breadcrumbs={[
        { name: "Accueil", path: "/" },
        { name: "Animés", path: "/animes" },
      ]}
      items={items}
    />
  );
}
