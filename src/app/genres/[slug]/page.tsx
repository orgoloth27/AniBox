import { cacheLife } from "next/cache";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { searchMedia } from "@/lib/anilist";
import { SEO_GENRE_HUBS, getGenreHubBySlug } from "@/lib/seo-hubs";
import { CatalogHubView } from "@/components/CatalogHubView";

type GenrePageProps = {
  params: Promise<{ slug: string }>;
};

export function generateStaticParams() {
  return SEO_GENRE_HUBS.map((hub) => ({ slug: hub.slug }));
}

export async function generateMetadata({
  params,
}: GenrePageProps): Promise<Metadata> {
  const { slug } = await params;
  const hub = getGenreHubBySlug(slug);
  if (!hub) {
    return {
      title: "Genre introuvable",
      robots: { index: false, follow: false },
    };
  }

  const canonicalPath = `/genres/${hub.slug}`;
  return {
    title: hub.title,
    description: hub.metaDescription,
    alternates: {
      canonical: canonicalPath,
    },
    openGraph: {
      type: "website",
      url: canonicalPath,
      title: `${hub.title} — AniBox`,
      description: hub.metaDescription,
      images: [{ url: "/opengraph-image", width: 1200, height: 630, alt: "AniBox" }],
    },
    twitter: {
      card: "summary_large_image",
      title: `${hub.title} — AniBox`,
      description: hub.metaDescription,
    },
  };
}

async function getGenreItems(anilistGenre: string) {
  "use cache";
  try {
    const res = await searchMedia({
      type: "ALL",
      genre: anilistGenre,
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

export default async function GenreHubPage({ params }: GenrePageProps) {
  const { slug } = await params;
  const hub = getGenreHubBySlug(slug);
  if (!hub) {
    notFound();
  }

  const items = await getGenreItems(hub.anilistGenre);

  return (
    <CatalogHubView
      title={hub.title}
      intro={hub.intro}
      canonicalPath={`/genres/${hub.slug}`}
      activeSlug={hub.slug}
      breadcrumbs={[
        { name: "Accueil", path: "/" },
        { name: hub.labelFr, path: `/genres/${hub.slug}` },
      ]}
      items={items}
    />
  );
}
