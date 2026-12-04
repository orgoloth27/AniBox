import { Suspense, cache } from "react";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import type { Metadata } from "next";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Calendar,
  ChevronRight,
  Film,
  MessageSquare,
  Sparkles,
  Star,
  Users,
} from "lucide-react";
import { getMediaById } from "@/lib/anilist";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { SITE_URL, serializeJsonLd } from "@/lib/seo";
import {
  buildBreadcrumbJsonLd,
  getGenreHubByAniListName,
} from "@/lib/seo-hubs";
import { Badge } from "@/components/ui/badge";
import { ShareButton } from "@/components/ShareButton";

type MediaPageProps = {
  params: Promise<{ id: string }>;
};

const STATUS_FR: Record<string, string> = {
  FINISHED: "Terminé",
  RELEASING: "En cours de diffusion",
  NOT_YET_RELEASED: "Pas encore sorti",
  CANCELLED: "Annulé",
  HIATUS: "En pause",
};

const RELATION_FR: Record<string, string> = {
  PREQUEL: "Précédent",
  SEQUEL: "Suite",
  SIDE_STORY: "Histoire parallèle",
  SPIN_OFF: "Spin-off",
  ADAPTATION: "Adaptation",
  PARENT: "Œuvre principale",
};

const ENTRY_STATUS_FR: Record<string, string> = {
  COMPLETED: "Terminé",
  IN_PROGRESS: "En cours",
  WATCHLIST: "À voir",
  DROPPED: "Abandonné",
};

const getCachedMediaById = cache(async (numericId: number) => {
  return getMediaById(numericId).catch(() => null);
});

interface CommunityReview {
  username: string;
  rating: number | null;
  review: string;
  status: string;
  updatedAt: string;
}

interface CommunityStats {
  trackerCount: number;
  ratingCount: number;
  averageRating: number | null;
  reviews: CommunityReview[];
}

async function getMediaCommunityStats(
  anilistId: number
): Promise<CommunityStats> {
  const empty: CommunityStats = {
    trackerCount: 0,
    ratingCount: 0,
    averageRating: null,
    reviews: [],
  };

  const admin = createSupabaseAdminClient();
  if (!admin) return empty;

  try {
    const { data, error } = await admin
      .from("user_entries")
      .select(
        "rating, review, status, updated_at, profiles!inner(username, is_public)"
      )
      .eq("anilist_id", anilistId)
      .eq("profiles.is_public", true)
      .order("updated_at", { ascending: false })
      .limit(50);

    if (error || !data) return empty;

    const ratings: number[] = [];
    const reviews: CommunityReview[] = [];

    for (const row of data) {
      const rating = row.rating !== null ? Number(row.rating) : null;
      if (rating !== null && Number.isFinite(rating)) {
        ratings.push(rating);
      }

      const profileRow = Array.isArray(row.profiles)
        ? row.profiles[0]
        : row.profiles;
      const username =
        profileRow && typeof profileRow.username === "string"
          ? profileRow.username
          : null;

      if (
        username &&
        typeof row.review === "string" &&
        row.review.trim().length > 0 &&
        reviews.length < 6
      ) {
        reviews.push({
          username,
          rating,
          review: row.review.trim(),
          status: row.status,
          updatedAt: row.updated_at,
        });
      }
    }

    const averageRating =
      ratings.length > 0
        ? Math.round(
            (ratings.reduce((sum, r) => sum + r, 0) / ratings.length) * 10
          ) / 10
        : null;

    return {
      trackerCount: data.length,
      ratingCount: ratings.length,
      averageRating,
      reviews,
    };
  } catch {
    return empty;
  }
}

export async function generateMetadata({
  params,
}: MediaPageProps): Promise<Metadata> {
  await connection();
  const { id } = await params;
  const numericId = Number(id);
  if (!Number.isInteger(numericId) || numericId <= 0) {
    return {
      title: "Œuvre introuvable",
      robots: { index: false, follow: false },
    };
  }

  const item = await getCachedMediaById(numericId);
  if (!item) {
    return {
      title: "Œuvre introuvable",
      robots: { index: false, follow: false },
    };
  }

  const typeLabel = item.type === "ANIME" ? "Animé" : "Manga";
  const yearPart = item.seasonYear ? ` (${item.seasonYear})` : "";
  const pageTitle = `${item.titleDisplay} — ${typeLabel}${yearPart}, avis & suivi`;

  const metaParts: string[] = [
    `${item.titleDisplay} (${typeLabel}${yearPart})`,
  ];
  if (item.type === "ANIME" && item.episodes) {
    metaParts.push(`${item.episodes} épisodes`);
  } else if (item.type === "MANGA" && item.volumes) {
    metaParts.push(`${item.volumes} tomes`);
  }
  if (item.averageScore) {
    metaParts.push(`note ${item.averageScore}%`);
  }
  const prefix = `${metaParts.join(" · ")}. `;
  const description = item.description
    ? `${prefix}${item.description}`.slice(0, 160)
    : `${prefix}Suis ta progression, note l'œuvre et lis les avis de la communauté sur AniBox.`;

  const canonicalPath = `/media/${item.id}`;
  const ogImages = item.coverUrl ? [{ url: item.coverUrl }] : undefined;

  return {
    title: pageTitle,
    description,
    alternates: {
      canonical: canonicalPath,
    },
    openGraph: {
      type: "website",
      url: canonicalPath,
      title: `${pageTitle} — AniBox`,
      description,
      images: ogImages,
    },
    twitter: {
      card: "summary_large_image",
      title: `${pageTitle} — AniBox`,
      description,
      images: item.coverUrl ? [item.coverUrl] : undefined,
    },
  };
}

async function MediaDetailContent({
  paramsPromise,
}: {
  paramsPromise: Promise<{ id: string }>;
}) {
  await connection();
  const { id } = await paramsPromise;
  const numericId = Number(id);
  if (!Number.isInteger(numericId) || numericId <= 0) {
    notFound();
  }

  const [item, community] = await Promise.all([
    getCachedMediaById(numericId),
    getMediaCommunityStats(numericId),
  ]);

  if (!item) {
    notFound();
  }

  const releasedEpisodes =
    item.status === "NOT_YET_RELEASED"
      ? 0
      : item.nextAiringEpisode
        ? Math.max(0, item.nextAiringEpisode - 1)
        : item.episodes;

  const hubPath = item.type === "ANIME" ? "/animes" : "/mangas";
  const hubLabel = item.type === "ANIME" ? "Animés" : "Mangas";

  // Only emit first-party AggregateRating when AniBox members have actually rated this work
  // (avoids fabricated rating counts or marking third-party scores as first-party reviews).
  const aggregateRating =
    community.averageRating !== null && community.ratingCount > 0
      ? {
          "@type": "AggregateRating",
          ratingValue: community.averageRating,
          bestRating: 5,
          worstRating: 0.5,
          ratingCount: community.ratingCount,
        }
      : undefined;

  const mediaJsonLd: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type":
      item.type === "MANGA"
        ? "Book"
        : item.format === "MOVIE"
          ? "Movie"
          : "TVSeries",
    name: item.titleDisplay,
    alternateName: item.titleRomaji,
    url: `${SITE_URL}/media/${item.id}`,
    image: item.coverUrl ?? undefined,
    description: item.description ? item.description.slice(0, 300) : undefined,
    genre: item.genres.length > 0 ? item.genres : undefined,
    datePublished: item.seasonYear ? String(item.seasonYear) : undefined,
    numberOfEpisodes:
      item.type === "ANIME" && item.format !== "MOVIE" && item.episodes
        ? item.episodes
        : undefined,
    aggregateRating,
  };

  const breadcrumbJsonLd = buildBreadcrumbJsonLd([
    { name: "Accueil", path: "/" },
    { name: hubLabel, path: hubPath },
    { name: item.titleDisplay, path: `/media/${item.id}` },
  ]);

  return (
    <div className="min-h-screen bg-[#14181c] text-slate-100">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(mediaJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(breadcrumbJsonLd) }}
      />
      {/* Top banner */}
      <div className="relative h-56 w-full overflow-hidden border-b border-slate-800 bg-[#0f1317] sm:h-72">
        {item.bannerUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={item.bannerUrl}
            alt=""
            className="h-full w-full object-cover opacity-40"
          />
        ) : (
          <div className="h-full w-full bg-gradient-to-br from-emerald-950/40 via-[#14181c] to-sky-950/40" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-[#14181c] via-[#14181c]/50 to-transparent" />

        <div className="absolute left-0 right-0 top-0 mx-auto flex max-w-5xl items-center justify-between gap-2 px-4 py-4">
          <Link
            href="/"
            className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-700/80 bg-[#14181c]/80 px-3 py-1.5 text-xs font-medium text-slate-200 backdrop-blur-xs transition hover:border-slate-500 hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>
              <span className="hidden sm:inline">Retour au </span>Catalogue
            </span>
          </Link>
          <ShareButton
            label="Partager"
            toastMessage="Lien de la fiche copié !"
          />
        </div>
      </div>

      {/* Main content */}
      <main className="mx-auto -mt-28 max-w-5xl px-4 pb-16">
        <div className="relative flex flex-col gap-6 sm:flex-row sm:items-end">
          {item.coverUrl ? (
            <div className="relative h-64 w-44 shrink-0 overflow-hidden rounded-xl border border-slate-700 bg-slate-900 shadow-2xl">
              <Image
                src={item.coverUrl}
                alt={`Affiche de ${item.titleDisplay}`}
                fill
                priority
                sizes="176px"
                className="object-cover"
              />
            </div>
          ) : (
            <div className="flex h-64 w-44 shrink-0 items-center justify-center rounded-xl border border-slate-700 bg-slate-900 text-xs text-slate-500">
              Sans affiche
            </div>
          )}

          <div className="flex-1 space-y-3 pb-2">
            {/* Breadcrumb */}
            <nav
              aria-label="Fil d'Ariane"
              className="flex flex-wrap items-center gap-1 text-xs text-slate-400"
            >
              <Link href="/" className="transition hover:text-white">
                Accueil
              </Link>
              <ChevronRight className="h-3 w-3 text-slate-600" />
              <Link href={hubPath} className="transition hover:text-[#00e054]">
                {hubLabel}
              </Link>
              <ChevronRight className="h-3 w-3 text-slate-600" />
              <span className="truncate text-slate-300">{item.titleDisplay}</span>
            </nav>

            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="default">
                {item.type === "ANIME" ? (
                  <Film className="mr-1 h-3 w-3" />
                ) : (
                  <BookOpen className="mr-1 h-3 w-3" />
                )}
                {item.type === "ANIME" ? "Animé" : "Manga"}
              </Badge>
              {item.format && item.format !== item.type && (
                <Badge variant="secondary">{item.format}</Badge>
              )}
              {item.status && (
                <Badge variant="outline">
                  {STATUS_FR[item.status] ?? item.status}
                </Badge>
              )}
              {item.averageScore && (
                <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-0.5 text-xs font-semibold text-amber-300">
                  <Star className="h-3 w-3 fill-current" />
                  {item.averageScore}%
                </span>
              )}
              {community.averageRating !== null && (
                <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-xs font-semibold text-emerald-300">
                  <Users className="h-3 w-3" />
                  {community.averageRating}/5 AniBox ({community.ratingCount})
                </span>
              )}
            </div>

            <div>
              <h1 className="text-2xl font-extrabold tracking-tight text-white sm:text-4xl">
                {item.titleDisplay}
              </h1>
              {item.titleEnglish && item.titleRomaji !== item.titleEnglish && (
                <p className="mt-1 text-sm text-slate-400">{item.titleRomaji}</p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-4 text-xs text-slate-400">
              {item.seasonYear && (
                <span className="inline-flex items-center gap-1">
                  <Calendar className="h-3.5 w-3.5 text-slate-500" />
                  {item.seasonYear}
                </span>
              )}
              {item.type === "ANIME" && releasedEpisodes !== null && (
                <span>
                  {item.nextAiringEpisode
                    ? `${releasedEpisodes} ép. sortis${item.episodes ? ` / ${item.episodes}` : ""}`
                    : `${releasedEpisodes} épisode${releasedEpisodes > 1 ? "s" : ""}`}
                </span>
              )}
              {item.type === "MANGA" && item.volumes && (
                <span>{item.volumes} tomes</span>
              )}
              {item.type === "MANGA" && item.chapters && (
                <span>{item.chapters} chapitres</span>
              )}
              {community.trackerCount > 0 && (
                <span className="inline-flex items-center gap-1 text-slate-300">
                  <Users className="h-3.5 w-3.5 text-[#00e054]" />
                  {community.trackerCount} membre
                  {community.trackerCount > 1 ? "s" : ""} sur AniBox
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Genres (clickable links to French genre SEO hubs) */}
        {item.genres.length > 0 && (
          <div className="mt-6 flex flex-wrap gap-2">
            {item.genres.map((genre) => {
              const hub = getGenreHubByAniListName(genre);
              if (hub) {
                return (
                  <Link
                    key={genre}
                    href={`/genres/${hub.slug}`}
                    className="rounded-full border border-slate-800 bg-[#1c2228] px-3 py-1 text-xs text-slate-200 transition hover:border-[#00e054]/60 hover:text-[#00e054]"
                  >
                    {hub.labelFr}
                  </Link>
                );
              }
              return (
                <span
                  key={genre}
                  className="rounded-full border border-slate-800 bg-[#1c2228] px-3 py-1 text-xs text-slate-300"
                >
                  {genre}
                </span>
              );
            })}
          </div>
        )}

        {/* Synopsis */}
        <section className="mt-8 rounded-2xl border border-slate-800 bg-[#1c2228] p-6">
          <h2 className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-slate-400">
            <Sparkles className="h-3.5 w-3.5 text-[#00e054]" />
            Synopsis
          </h2>
          <p className="whitespace-pre-line text-sm leading-relaxed text-slate-300">
            {item.description || "Aucun synopsis disponible pour cette œuvre."}
          </p>
        </section>

        {/* AniBox Community Reviews */}
        {community.reviews.length > 0 && (
          <section className="mt-8">
            <h2 className="mb-4 flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-slate-400">
              <MessageSquare className="h-3.5 w-3.5 text-[#00e054]" />
              Avis de la communauté AniBox ({community.reviews.length})
            </h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {community.reviews.map((rev) => (
                <article
                  key={`${rev.username}-${rev.updatedAt}`}
                  className="rounded-xl border border-slate-800 bg-[#1c2228] p-4"
                >
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <Link
                      href={`/u/${encodeURIComponent(rev.username)}`}
                      className="text-xs font-semibold text-[#40bcf4] transition hover:text-white"
                    >
                      @{rev.username}
                    </Link>
                    <div className="flex items-center gap-2 text-[11px] text-slate-400">
                      <span>{ENTRY_STATUS_FR[rev.status] ?? rev.status}</span>
                      {rev.rating !== null && (
                        <span className="inline-flex items-center gap-0.5 font-semibold text-amber-300">
                          <Star className="h-3 w-3 fill-current" />
                          {rev.rating}/5
                        </span>
                      )}
                    </div>
                  </div>
                  <p className="line-clamp-4 whitespace-pre-line text-xs leading-relaxed text-slate-300">
                    {rev.review}
                  </p>
                </article>
              ))}
            </div>
          </section>
        )}

        {/* Related works */}
        {item.relations && item.relations.length > 0 && (
          <section className="mt-8">
            <h2 className="mb-4 text-xs font-semibold uppercase tracking-widest text-slate-400">
              Œuvres liées &amp; saisons
            </h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {item.relations.map((rel) => (
                <Link
                  key={`${rel.relationType}-${rel.id}`}
                  href={`/media/${rel.id}`}
                  className="group flex min-w-0 items-center gap-3 overflow-hidden rounded-xl border border-slate-800 bg-[#1c2228] p-3 transition hover:border-[#00e054]/60"
                >
                  {rel.coverUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={rel.coverUrl}
                      alt={rel.title}
                      className="h-16 w-11 shrink-0 rounded-md object-cover"
                    />
                  ) : (
                    <div className="h-16 w-11 shrink-0 rounded-md bg-slate-800" />
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-[#40bcf4]">
                      {RELATION_FR[rel.relationType] ?? rel.relationType}
                    </p>
                    <p className="truncate text-sm font-semibold text-slate-100 group-hover:text-white">
                      {rel.title}
                    </p>
                    <p className="text-xs text-slate-400">
                      {rel.type === "ANIME" ? "Animé" : "Manga"}
                      {rel.seasonYear ? ` • ${rel.seasonYear}` : ""}
                    </p>
                  </div>
                  <ArrowRight className="h-4 w-4 shrink-0 text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-[#00e054]" />
                </Link>
              ))}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}

export default function MediaDetailPage({ params }: MediaPageProps) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#14181c] text-sm text-slate-400">
          Chargement de la fiche...
        </div>
      }
    >
      <MediaDetailContent paramsPromise={params} />
    </Suspense>
  );
}
