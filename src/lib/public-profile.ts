import "server-only";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type { EntryStatus, MediaType } from "@/lib/types";

export interface PublicProfileEntry {
  anilistId: number;
  mediaType: MediaType;
  status: EntryStatus;
  progressEpisodes: number;
  progressChapters: number;
  progressVolumes: number;
  rating: number | null;
  review: string | null;
  updatedAt: string;
  titleDisplay: string;
  coverUrl: string | null;
  bannerUrl: string | null;
  seasonYear: number | null;
  episodes: number | null;
  volumes: number | null;
}

export interface RatingBucket {
  star: number;
  count: number;
}

export interface PublicProfileData {
  username: string;
  bio: string | null;
  isPublic: boolean;
  isOwner: boolean;
  joinedAt: string;
  heroBannerUrl: string | null;
  stats: {
    total: number;
    completed: number;
    inProgress: number;
    watchlist: number;
    dropped: number;
    episodesWatched: number;
    volumesRead: number;
    reviewsCount: number;
    averageRating: number | null;
    ratingDistribution: RatingBucket[];
  };
  favorites: PublicProfileEntry[];
  entries: PublicProfileEntry[];
}

/**
 * Loads a public user profile by username (case-insensitive).
 * Uses the server-only admin client and strictly projects non-sensitive fields
 * (never returns email, role, or user_id).
 * If `viewerUserId` matches the profile owner, private profiles remain visible to the owner.
 */
export async function getPublicProfileByUsername(
  rawUsername: string,
  viewerUserId?: string | null
): Promise<PublicProfileData | null> {
  const cleanUsername = rawUsername.trim();
  if (!cleanUsername || cleanUsername.length > 60 || cleanUsername.includes("*")) {
    return null;
  }

  const admin = createSupabaseAdminClient();
  if (!admin) return null;

  const escapedUsername = cleanUsername.replace(/[\\%_]/g, "\\$&");

  const { data: profile, error: profileError } = await admin
    .from("profiles")
    .select("id, username, bio, is_public, created_at")
    .ilike("username", escapedUsername)
    .maybeSingle();

  if (profileError || !profile || !profile.username) {
    return null;
  }

  const isOwner = Boolean(viewerUserId && viewerUserId === profile.id);
  if (!profile.is_public && !isOwner) {
    return null;
  }

  const { data: rawEntries, error: entriesError } = await admin
    .from("user_entries")
    .select(
      "anilist_id, media_type, status, progress_episodes, progress_chapters, progress_volumes, rating, review, updated_at, media_cache(title_romaji, title_english, cover_url, banner_url, season_year, episodes, volumes)"
    )
    .eq("user_id", profile.id)
    .order("updated_at", { ascending: false })
    .limit(200);

  if (entriesError) return null;

  const entries: PublicProfileEntry[] = (rawEntries ?? []).map((row) => {
    const media = Array.isArray(row.media_cache)
      ? row.media_cache[0]
      : row.media_cache;
    return {
      anilistId: row.anilist_id,
      mediaType: row.media_type as MediaType,
      status: row.status as EntryStatus,
      progressEpisodes: row.progress_episodes ?? 0,
      progressChapters: row.progress_chapters ?? 0,
      progressVolumes: row.progress_volumes ?? 0,
      rating: row.rating !== null ? Number(row.rating) : null,
      review: row.review ?? null,
      updatedAt: row.updated_at,
      titleDisplay:
        media?.title_english || media?.title_romaji || `#${row.anilist_id}`,
      coverUrl: media?.cover_url ?? null,
      bannerUrl: media?.banner_url ?? null,
      seasonYear: media?.season_year ?? null,
      episodes: media?.episodes ?? null,
      volumes: media?.volumes ?? null,
    };
  });

  const rated = entries.filter((e) => e.rating !== null);
  const averageRating =
    rated.length > 0
      ? Math.round(
          (rated.reduce((sum, e) => sum + (e.rating ?? 0), 0) / rated.length) *
            10
        ) / 10
      : null;

  const bucketCounts: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  for (const e of rated) {
    const rounded = Math.min(5, Math.max(1, Math.round(e.rating ?? 0)));
    bucketCounts[rounded] = (bucketCounts[rounded] ?? 0) + 1;
  }
  const ratingDistribution: RatingBucket[] = [1, 2, 3, 4, 5].map((star) => ({
    star,
    count: bucketCounts[star] ?? 0,
  }));

  const favorites = [...entries]
    .filter((e) => e.status !== "DROPPED" && (e.rating ?? 0) >= 4)
    .sort((a, b) => {
      const diff = (b.rating ?? 0) - (a.rating ?? 0);
      if (diff !== 0) return diff;
      return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
    })
    .slice(0, 4);

  const heroBannerUrl =
    favorites.find((f) => f.bannerUrl)?.bannerUrl ??
    entries.find((e) => e.bannerUrl)?.bannerUrl ??
    null;

  const episodesWatched = entries.reduce(
    (sum, e) => sum + (e.mediaType === "ANIME" ? e.progressEpisodes : 0),
    0
  );
  const volumesRead = entries.reduce(
    (sum, e) => sum + (e.mediaType === "MANGA" ? e.progressVolumes : 0),
    0
  );
  const reviewsCount = entries.filter((e) => e.review && e.review.trim().length > 0).length;

  return {
    username: profile.username,
    bio: profile.bio ?? null,
    isPublic: Boolean(profile.is_public),
    isOwner,
    joinedAt: profile.created_at,
    heroBannerUrl,
    stats: {
      total: entries.length,
      completed: entries.filter((e) => e.status === "COMPLETED").length,
      inProgress: entries.filter((e) => e.status === "IN_PROGRESS").length,
      watchlist: entries.filter((e) => e.status === "WATCHLIST").length,
      dropped: entries.filter((e) => e.status === "DROPPED").length,
      episodesWatched,
      volumesRead,
      reviewsCount,
      averageRating,
      ratingDistribution,
    },
    favorites,
    entries,
  };
}
