import { Suspense, cache } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import type { Metadata } from "next";
import { ArrowLeft } from "lucide-react";
import { getPublicProfileByUsername } from "@/lib/public-profile";
import { SITE_URL, serializeJsonLd } from "@/lib/seo";
import { buildBreadcrumbJsonLd } from "@/lib/seo-hubs";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { PublicProfileClient } from "@/components/PublicProfileClient";

type ProfilePageProps = {
  params: Promise<{ username: string }>;
};

function safeDecodeSegment(value: string): string | null {
  try {
    return decodeURIComponent(value);
  } catch {
    return null;
  }
}

const getCachedPublicProfile = cache(async (decodedUsername: string) => {
  return getPublicProfileByUsername(decodedUsername);
});

export async function generateMetadata({
  params,
}: ProfilePageProps): Promise<Metadata> {
  await connection();
  const { username } = await params;
  const decoded = safeDecodeSegment(username);
  if (!decoded) {
    return {
      title: "Profil introuvable",
      robots: { index: false, follow: false },
    };
  }

  const profile = await getCachedPublicProfile(decoded);
  if (!profile || !profile.isPublic) {
    return {
      title: "Profil introuvable",
      robots: { index: false, follow: false },
    };
  }

  const canonicalUsername = profile.username;
  const canonicalPath = `/u/${encodeURIComponent(canonicalUsername)}`;
  const description = profile.bio
    ? `${profile.bio.slice(0, 120)} — ${profile.stats.total} œuvres suivies sur AniBox.`
    : `Découvre la liste d'animés et mangas de @${canonicalUsername} (${profile.stats.total} œuvres, favoris et critiques) sur AniBox.`;

  return {
    title: `@${canonicalUsername}`,
    description,
    alternates: {
      canonical: canonicalPath,
    },
    openGraph: {
      type: "profile",
      url: canonicalPath,
      title: `@${canonicalUsername} — AniBox`,
      description,
      images: profile.heroBannerUrl
        ? [{ url: profile.heroBannerUrl }]
        : undefined,
    },
    twitter: {
      card: "summary_large_image",
      title: `@${canonicalUsername} — AniBox`,
      description,
      images: profile.heroBannerUrl ? [profile.heroBannerUrl] : undefined,
    },
  };
}

function ProfileSkeleton() {
  return (
    <div className="min-h-screen bg-[#14181c] text-slate-100">
      <div className="border-b border-slate-800/80 bg-[#14181c]/95">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-300 transition hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            AniBox
          </Link>
          <div className="h-8 w-28 animate-pulse rounded-lg bg-slate-800" />
        </div>
      </div>
      <div className="mx-auto max-w-6xl px-4 py-8">
        <div className="overflow-hidden rounded-2xl border border-slate-800 bg-[#1c2228]">
          <div className="h-36 w-full animate-pulse bg-slate-800/60 sm:h-44" />
          <div className="flex flex-col justify-between gap-6 p-6 lg:flex-row lg:items-end">
            <div className="flex items-center gap-4">
              <div className="h-16 w-16 animate-pulse rounded-2xl bg-slate-800" />
              <div className="space-y-2">
                <div className="h-7 w-40 animate-pulse rounded bg-slate-800" />
                <div className="h-4 w-32 animate-pulse rounded bg-slate-800/80" />
              </div>
            </div>
            <div className="grid grid-cols-3 gap-4 sm:grid-cols-5">
              {[0, 1, 2, 3, 4].map((i) => (
                <div key={i} className="space-y-1.5 text-center">
                  <div className="mx-auto h-6 w-10 animate-pulse rounded bg-slate-800" />
                  <div className="mx-auto h-3 w-14 animate-pulse rounded bg-slate-800/70" />
                </div>
              ))}
            </div>
          </div>
        </div>
        <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className="aspect-[2/3] animate-pulse rounded-xl border border-slate-800 bg-[#1c2228]"
            />
          ))}
        </div>
      </div>
    </div>
  );
}

async function getViewerUserId(): Promise<string | null> {
  try {
    const supabase = await createSupabaseServerClient();
    if (!supabase) return null;
    const {
      data: { user },
    } = await supabase.auth.getUser();
    return user?.id ?? null;
  } catch {
    return null;
  }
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

  // Run auth lookup and profile query in parallel to eliminate server waterfall
  const [viewerUserId, initialProfile] = await Promise.all([
    getViewerUserId(),
    getCachedPublicProfile(decoded),
  ]);

  // Reuse initialProfile for anonymous viewers; re-check with viewerUserId only when signed in
  const profile =
    initialProfile !== null && !viewerUserId
      ? initialProfile
      : viewerUserId
        ? await getPublicProfileByUsername(decoded, viewerUserId)
        : null;

  if (!profile) {
    notFound();
  }

  const joinedLabel = new Intl.DateTimeFormat("fr-FR", {
    month: "long",
    year: "numeric",
  }).format(new Date(profile.joinedAt));

  const profileJsonLd = profile.isPublic
    ? {
        "@context": "https://schema.org",
        "@type": "ProfilePage",
        url: `${SITE_URL}/u/${encodeURIComponent(profile.username)}`,
        mainEntity: {
          "@type": "Person",
          name: `@${profile.username}`,
          alternateName: profile.username,
          description: profile.bio ?? undefined,
        },
      }
    : null;

  const breadcrumbJsonLd = profile.isPublic
    ? buildBreadcrumbJsonLd([
        { name: "Accueil", path: "/" },
        { name: "Membres", path: "/membres" },
        {
          name: `@${profile.username}`,
          path: `/u/${encodeURIComponent(profile.username)}`,
        },
      ])
    : null;

  return (
    <>
      {profileJsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: serializeJsonLd(profileJsonLd) }}
        />
      )}
      {breadcrumbJsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: serializeJsonLd(breadcrumbJsonLd),
          }}
        />
      )}
      <PublicProfileClient
        profile={profile}
        joinedLabel={joinedLabel}
        viewerSignedIn={Boolean(viewerUserId)}
      />
    </>
  );
}

export default function PublicProfilePage({ params }: ProfilePageProps) {
  return (
    <Suspense fallback={<ProfileSkeleton />}>
      <PublicProfileContent paramsPromise={params} />
    </Suspense>
  );
}
