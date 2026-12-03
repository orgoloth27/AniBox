import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import type { Metadata } from "next";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Calendar,
  Film,
  Sparkles,
  Star,
} from "lucide-react";
import { getMediaById } from "@/lib/anilist";
import { SITE_URL, serializeJsonLd } from "@/lib/seo";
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
};

export async function generateMetadata({
  params,
}: MediaPageProps): Promise<Metadata> {
  const { id } = await params;
  const numericId = Number(id);
  if (!Number.isInteger(numericId) || numericId <= 0) {
    return { title: "Œuvre introuvable" };
  }

  const item = await getMediaById(numericId).catch(() => null);
  if (!item) {
    return { title: "Œuvre introuvable" };
  }

  const description = item.description
    ? item.description.slice(0, 160)
    : `Découvre ${item.titleDisplay} sur AniBox.`;

  return {
    title: item.titleDisplay,
    description,
    alternates: {
      canonical: `/media/${item.id}`,
    },
    openGraph: {
      title: `${item.titleDisplay} — AniBox`,
      description,
      images: item.coverUrl ? [{ url: item.coverUrl }] : undefined,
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

  const item = await getMediaById(numericId).catch(() => null);
  if (!item) {
    notFound();
  }

  const releasedEpisodes =
    item.status === "NOT_YET_RELEASED"
      ? 0
      : item.nextAiringEpisode
        ? Math.max(0, item.nextAiringEpisode - 1)
        : item.episodes;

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
  };

  return (
    <div className="min-h-screen bg-[#14181c] text-slate-100">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(mediaJsonLd) }}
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
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={item.coverUrl}
              alt={item.titleDisplay}
              className="h-64 w-44 shrink-0 rounded-xl border border-slate-700 object-cover shadow-2xl"
            />
          ) : (
            <div className="flex h-64 w-44 shrink-0 items-center justify-center rounded-xl border border-slate-700 bg-slate-900 text-xs text-slate-500">
              Sans affiche
            </div>
          )}

          <div className="flex-1 space-y-3 pb-2">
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
            </div>
          </div>
        </div>

        {/* Genres */}
        {item.genres.length > 0 && (
          <div className="mt-6 flex flex-wrap gap-2">
            {item.genres.map((genre) => (
              <span
                key={genre}
                className="rounded-full border border-slate-800 bg-[#1c2228] px-3 py-1 text-xs text-slate-300"
              >
                {genre}
              </span>
            ))}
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
