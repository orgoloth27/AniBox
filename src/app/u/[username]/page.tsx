import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import type { Metadata } from "next";
import {
  ArrowLeft,
  Calendar,
  Star,
  User,
} from "lucide-react";
import { getPublicProfileByUsername } from "@/lib/public-profile";
import { StarRatingDisplay } from "@/components/StarRating";
import { ShareButton } from "@/components/ShareButton";
import type { EntryStatus } from "@/lib/types";

type ProfilePageProps = {
  params: Promise<{ username: string }>;
};

const STATUS_LABELS: Record<EntryStatus, string> = {
  WATCHLIST: "Watchlist",
  IN_PROGRESS: "En cours",
  COMPLETED: "Terminé",
  DROPPED: "Abandonné",
};

const STATUS_BADGE_CLASS: Record<EntryStatus, string> = {
  WATCHLIST: "bg-[#40bcf4]/20 text-[#40bcf4] border-[#40bcf4]/40",
  IN_PROGRESS: "bg-[#ff8000]/20 text-[#ff8000] border-[#ff8000]/40",
  COMPLETED: "bg-[#00e054]/20 text-[#00e054] border-[#00e054]/40",
  DROPPED: "bg-rose-500/20 text-rose-400 border-rose-500/40",
};

function safeDecodeSegment(value: string): string | null {
  try {
    return decodeURIComponent(value);
  } catch {
    return null;
  }
}

export async function generateMetadata({
  params,
}: ProfilePageProps): Promise<Metadata> {
  const { username } = await params;
  const decoded = safeDecodeSegment(username);
  if (!decoded) return { title: "Profil introuvable" };
  return {
    title: `@${decoded}`,
    description: `Découvre la liste d'animés, mangas et critiques de @${decoded} sur AniBox.`,
  };
}

async function PublicProfileContent({
  paramsPromise,
}: {
  paramsPromise: Promise<{ username: string }>;
}) {
  await connection();
  const { username } = await paramsPromise;
  const decoded = safeDecodeSegment(username);
  if (!decoded) {
    notFound();
  }

  const profile = await getPublicProfileByUsername(decoded);
  if (!profile) {
    notFound();
  }

  const joinedLabel = new Intl.DateTimeFormat("fr-FR", {
    month: "long",
    year: "numeric",
  }).format(new Date(profile.joinedAt));

  return (
    <div className="min-h-screen bg-[#14181c] text-slate-100">
      <header className="border-b border-slate-800/80 bg-[#14181c]/95">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 transition hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Retour sur AniBox
          </Link>
          <ShareButton
            label="Partager le profil"
            toastMessage="Lien du profil copié !"
          />
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8">
        {/* Profile hero card */}
        <section className="rounded-2xl border border-slate-800 bg-[#1c2228] p-6">
          <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-center">
            <div className="flex items-center gap-4">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-[#00e054]/25 to-[#40bcf4]/25 text-[#00e054] ring-1 ring-[#00e054]/30">
                <User className="h-7 w-7" />
              </div>
              <div>
                <h1 className="text-2xl font-extrabold text-white">
                  @{profile.username}
                </h1>
                <p className="mt-0.5 inline-flex items-center gap-1.5 text-xs text-slate-400">
                  <Calendar className="h-3.5 w-3.5" />
                  Membre depuis {joinedLabel}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-xl border border-slate-800 bg-[#14181c] px-4 py-2.5 text-center">
                <p className="text-lg font-bold text-[#00e054]">
                  {profile.stats.completed}
                </p>
                <p className="text-[11px] text-slate-400">Vus / Lus</p>
              </div>
              <div className="rounded-xl border border-slate-800 bg-[#14181c] px-4 py-2.5 text-center">
                <p className="text-lg font-bold text-[#ff8000]">
                  {profile.stats.inProgress}
                </p>
                <p className="text-[11px] text-slate-400">En cours</p>
              </div>
              <div className="rounded-xl border border-slate-800 bg-[#14181c] px-4 py-2.5 text-center">
                <p className="text-lg font-bold text-[#40bcf4]">
                  {profile.stats.watchlist}
                </p>
                <p className="text-[11px] text-slate-400">Watchlist</p>
              </div>
              <div className="rounded-xl border border-slate-800 bg-[#14181c] px-4 py-2.5 text-center">
                <p className="inline-flex items-center justify-center gap-1 text-lg font-bold text-amber-300">
                  <Star className="h-4 w-4 fill-current" />
                  {profile.stats.averageRating ?? "—"}
                </p>
                <p className="text-[11px] text-slate-400">Moyenne</p>
              </div>
            </div>
          </div>
        </section>

        {/* Collection */}
        <section className="mt-8">
          <h2 className="mb-4 text-xs font-semibold uppercase tracking-widest text-slate-400">
            Collection ({profile.stats.total})
          </h2>

          {profile.entries.length === 0 ? (
            <div className="rounded-2xl border border-slate-800 bg-[#1c2228] p-12 text-center text-sm text-slate-400">
              Aucune œuvre enregistrée sur ce profil pour le moment.
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
              {profile.entries.map((entry) => (
                <Link
                  key={entry.anilistId}
                  href={`/media/${entry.anilistId}`}
                  className="group flex flex-col overflow-hidden rounded-xl border border-slate-800 bg-[#1c2228] transition hover:-translate-y-0.5 hover:border-[#00e054]/60"
                >
                  <div className="relative aspect-[2/3] w-full overflow-hidden bg-slate-900">
                    {entry.coverUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={entry.coverUrl}
                        alt={entry.titleDisplay}
                        loading="lazy"
                        className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center text-xs text-slate-500">
                        Sans affiche
                      </div>
                    )}
                    <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/60 to-transparent px-2.5 pb-2 pt-6">
                      <div className="flex items-center justify-between gap-1">
                        <span
                          className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${STATUS_BADGE_CLASS[entry.status]}`}
                        >
                          {STATUS_LABELS[entry.status]}
                        </span>
                        <StarRatingDisplay value={entry.rating} />
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-1 flex-col justify-between p-2.5">
                    <h3 className="line-clamp-2 text-xs font-semibold text-slate-100 group-hover:text-white">
                      {entry.titleDisplay}
                    </h3>
                    {entry.review && (
                      <p className="mt-1.5 line-clamp-2 text-[11px] italic text-slate-400">
                        « {entry.review} »
                      </p>
                    )}
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}

export default function PublicProfilePage({ params }: ProfilePageProps) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#14181c] text-sm text-slate-400">
          Chargement du profil...
        </div>
      }
    >
      <PublicProfileContent paramsPromise={params} />
    </Suspense>
  );
}
