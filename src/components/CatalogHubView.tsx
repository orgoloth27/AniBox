import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, BookOpen, ChevronRight, Film, Star } from "lucide-react";
import type { MediaItem } from "@/lib/types";
import { SITE_URL, serializeJsonLd } from "@/lib/seo";
import {
  SEO_GENRE_HUBS,
  buildBreadcrumbJsonLd,
  getGenreHubByAniListName,
} from "@/lib/seo-hubs";

interface CatalogHubViewProps {
  title: string;
  intro: string;
  canonicalPath: string;
  breadcrumbs: Array<{ name: string; path: string }>;
  items: MediaItem[];
  activeSlug?: "animes" | "mangas" | string;
}

export function CatalogHubView({
  title,
  intro,
  canonicalPath,
  breadcrumbs,
  items,
  activeSlug,
}: CatalogHubViewProps) {
  const breadcrumbJsonLd = buildBreadcrumbJsonLd(breadcrumbs);
  const itemListJsonLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: title,
    description: intro,
    url: `${SITE_URL}${canonicalPath}`,
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: items.length,
      itemListElement: items.map((item, index) => ({
        "@type": "ListItem",
        position: index + 1,
        name: item.titleDisplay,
        url: `${SITE_URL}/media/${item.id}`,
        image: item.coverUrl ?? undefined,
      })),
    },
  };

  return (
    <div className="min-h-screen bg-[#14181c] text-slate-100">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(breadcrumbJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(itemListJsonLd) }}
      />

      <header className="border-b border-slate-800/80 bg-[#111519]">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-4 py-3.5">
          <Link
            href="/"
            className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-800 bg-[#1c2228] px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:border-slate-600 hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>AniBox</span>
          </Link>
          <nav
            aria-label="Catégories principales"
            className="flex items-center gap-2 overflow-x-auto no-scrollbar"
          >
            <Link
              href="/animes"
              className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                activeSlug === "animes"
                  ? "bg-[#00e054] text-[#0c1116]"
                  : "text-slate-300 hover:bg-slate-800 hover:text-white"
              }`}
            >
              <Film className="h-3.5 w-3.5" />
              Animés
            </Link>
            <Link
              href="/mangas"
              className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                activeSlug === "mangas"
                  ? "bg-[#00e054] text-[#0c1116]"
                  : "text-slate-300 hover:bg-slate-800 hover:text-white"
              }`}
            >
              <BookOpen className="h-3.5 w-3.5" />
              Mangas
            </Link>
            <Link
              href="/membres"
              className="inline-flex shrink-0 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-medium text-slate-300 transition hover:bg-slate-800 hover:text-white"
            >
              Membres
            </Link>
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8">
        {/* Breadcrumb */}
        <nav
          aria-label="Fil d'Ariane"
          className="mb-4 flex flex-wrap items-center gap-1 text-xs text-slate-400"
        >
          {breadcrumbs.map((crumb, index) => {
            const isLast = index === breadcrumbs.length - 1;
            return (
              <span key={crumb.path} className="inline-flex items-center gap-1">
                {index > 0 && (
                  <ChevronRight className="h-3 w-3 text-slate-600" />
                )}
                {isLast ? (
                  <span className="text-slate-200">{crumb.name}</span>
                ) : (
                  <Link
                    href={crumb.path}
                    className="transition hover:text-[#00e054]"
                  >
                    {crumb.name}
                  </Link>
                )}
              </span>
            );
          })}
        </nav>

        <div className="mb-8 max-w-3xl space-y-2">
          <h1 className="text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
            {title}
          </h1>
          <p className="text-sm leading-relaxed text-slate-300">{intro}</p>
        </div>

        {/* Genre cross-navigation */}
        <nav
          aria-label="Explorer par genre"
          className="mb-8 flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar"
        >
          {SEO_GENRE_HUBS.map((hub) => {
            const isActive = activeSlug === hub.slug;
            return (
              <Link
                key={hub.slug}
                href={`/genres/${hub.slug}`}
                className={`shrink-0 whitespace-nowrap rounded-full border px-3 py-1 text-xs font-medium transition ${
                  isActive
                    ? "border-[#00e054] bg-[#00e054]/15 text-[#00e054]"
                    : "border-slate-800 bg-[#1c2228] text-slate-300 hover:border-slate-600 hover:text-white"
                }`}
              >
                {hub.labelFr}
              </Link>
            );
          })}
        </nav>

        {/* Media Grid */}
        {items.length === 0 ? (
          <div className="rounded-2xl border border-slate-800 bg-[#1c2228] p-10 text-center text-sm text-slate-400">
            Catalogue temporairement indisponible. Réessaie dans quelques instants.
          </div>
        ) : (
          <section aria-label={title}>
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
              {items.map((item) => {
                const topGenres = item.genres
                  .map((g) => getGenreHubByAniListName(g)?.labelFr ?? g)
                  .slice(0, 2);

                return (
                  <article
                    key={item.id}
                    className="group flex min-w-0 flex-col overflow-hidden rounded-xl border border-slate-800 bg-[#1c2228] transition hover:border-[#00e054]/60"
                  >
                    <Link
                      href={`/media/${item.id}`}
                      className="flex flex-1 flex-col"
                    >
                      <div className="relative aspect-[2/3] w-full overflow-hidden bg-slate-900">
                        {item.coverUrl ? (
                          <Image
                            src={item.coverUrl}
                            alt={`Affiche de ${item.titleDisplay}`}
                            fill
                            sizes="(max-width: 640px) 50vw, (max-width: 768px) 33vw, (max-width: 1024px) 25vw, 20vw"
                            className="object-cover transition duration-300 group-hover:scale-105"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center text-xs text-slate-500">
                            Sans affiche
                          </div>
                        )}
                        {item.averageScore && (
                          <span className="absolute right-2 top-2 inline-flex items-center gap-0.5 rounded-full bg-black/75 px-2 py-0.5 text-[11px] font-semibold text-amber-300 backdrop-blur-xs">
                            <Star className="h-3 w-3 fill-current" />
                            {item.averageScore}%
                          </span>
                        )}
                        <span className="absolute left-2 top-2 rounded-md bg-black/75 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-slate-200 backdrop-blur-xs">
                          {item.type === "ANIME" ? "Animé" : "Manga"}
                        </span>
                      </div>
                      <div className="flex flex-1 flex-col justify-between gap-2 p-3">
                        <div>
                          <h2 className="line-clamp-2 text-sm font-semibold text-slate-100 group-hover:text-white">
                            {item.titleDisplay}
                          </h2>
                          <p className="mt-1 text-xs text-slate-400">
                            {item.seasonYear ?? "—"}
                            {item.type === "ANIME" && item.episodes
                              ? ` · ${item.episodes} ép.`
                              : item.type === "MANGA" && item.volumes
                                ? ` · ${item.volumes} tomes`
                                : ""}
                          </p>
                        </div>
                        {topGenres.length > 0 && (
                          <p className="truncate text-[11px] text-slate-400">
                            {topGenres.join(" · ")}
                          </p>
                        )}
                      </div>
                    </Link>
                  </article>
                );
              })}
            </div>
          </section>
        )}

        {/* CTA back to interactive tracker */}
        <section className="mt-12 rounded-2xl border border-slate-800 bg-[#1c2228] p-6 text-center">
          <h2 className="text-base font-bold text-white">
            Envie de suivre tes épisodes et noter tes favoris ?
          </h2>
          <p className="mt-1 text-xs text-slate-300">
            Crée gratuitement ton journal d&apos;animés et de mangas sur AniBox, importe ta liste AniList en 1 clic et partage ton profil.
          </p>
          <div className="mt-4 flex flex-wrap justify-center gap-3">
            <Link
              href="/"
              className="inline-flex items-center rounded-lg bg-[#00e054] px-4 py-2 text-xs font-semibold text-[#0c1116] transition hover:bg-[#19e865]"
            >
              Ouvrir mon journal AniBox
            </Link>
            <Link
              href="/membres"
              className="inline-flex items-center rounded-lg border border-slate-700 bg-[#14181c] px-4 py-2 text-xs font-medium text-slate-200 transition hover:border-slate-500 hover:text-white"
            >
              Voir les profils membres
            </Link>
          </div>
        </section>
      </main>
    </div>
  );
}
