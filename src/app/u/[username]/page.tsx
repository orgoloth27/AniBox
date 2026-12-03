import { Suspense } from "react";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import type { Metadata } from "next";
import { getPublicProfileByUsername } from "@/lib/public-profile";
import { SITE_URL, serializeJsonLd } from "@/lib/seo";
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

export async function generateMetadata({
  params,
}: ProfilePageProps): Promise<Metadata> {
  const { username } = await params;
  const decoded = safeDecodeSegment(username);
  if (!decoded) return { title: "Profil introuvable" };
  return {
    title: `@${decoded}`,
    description: `Découvre la liste d'animés, mangas, favoris et critiques de @${decoded} sur AniBox.`,
    alternates: {
      canonical: `/u/${encodeURIComponent(decoded)}`,
    },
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

  let viewerUserId: string | null = null;
  try {
    const supabase = await createSupabaseServerClient();
    if (supabase) {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      viewerUserId = user?.id ?? null;
    }
  } catch {
    viewerUserId = null;
  }

  const profile = await getPublicProfileByUsername(decoded, viewerUserId);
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

  return (
    <>
      {profileJsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: serializeJsonLd(profileJsonLd) }}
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
