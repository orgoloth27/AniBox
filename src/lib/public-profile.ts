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
  titleRomaji: string;
  titleEnglish: string | null;
  coverUrl: string | null;
  bannerUrl: string | null;
  format: string | null;
  seasonYear: number | null;
  episodes: number | null;
  chapters: number | null;
  volumes: number | null;
  averageScore: number | null;
}

export interface PublicProfileSummary {
  username: string;
  bio: string | null;
  joinedAt: string;
  totalEntries: number;
  completedCount: number;
  reviewsCount: number;
  previewCovers: string[];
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

interface CachedPublicProfileRecord {
  ownerId: string;
  data: Omit<PublicProfileData, "isOwner">;
  expiresAt: number;
}

const SINGLE_PROFILE_CACHE_TTL_MS = 30_000;
const singleProfileCache = new Map<string, CachedPublicProfileRecord>();

export function invalidateProfileCaches(): void {
  singleProfileCache.clear();
  profilesListCache.clear();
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

  const cacheKey = cleanUsername.toLowerCase();
  const cached = singleProfileCache.get(cacheKey);
  if (cached && Date.now() < cached.expiresAt) {
    const isOwner = Boolean(viewerUserId && viewerUserId === cached.ownerId);
    if (!cached.data.isPublic && !isOwner) {
      return null;
    }
    return { ...cached.data, isOwner };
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
      "anilist_id, media_type, status, progress_episodes, progress_chapters, progress_volumes, rating, review, updated_at, media_cache(title_romaji, title_english, cover_url, banner_url, format, season_year, episodes, chapters, volumes, average_score)"
    )
    .eq("user_id", profile.id)
    .order("updated_at", { ascending: false })
    .limit(200);

  if (entriesError) return null;

  const entries: PublicProfileEntry[] = (rawEntries ?? []).map((row) => {
    const media = Array.isArray(row.media_cache)
      ? row.media_cache[0]
      : row.media_cache;
    const titleRomaji = media?.title_romaji || `#${row.anilist_id}`;
    const titleEnglish = media?.title_english ?? null;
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
      titleDisplay: titleEnglish || titleRomaji,
      titleRomaji,
      titleEnglish,
      coverUrl: media?.cover_url ?? null,
      bannerUrl: media?.banner_url ?? null,
      format: media?.format ?? null,
      seasonYear: media?.season_year ?? null,
      episodes: media?.episodes ?? null,
      chapters: media?.chapters ?? null,
      volumes: media?.volumes ?? null,
      averageScore: media?.average_score ?? null,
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

  const baseData: Omit<PublicProfileData, "isOwner"> = {
    username: profile.username,
    bio: profile.bio ?? null,
    isPublic: Boolean(profile.is_public),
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

  if (singleProfileCache.size > 100) {
    const firstKey = singleProfileCache.keys().next().value;
    if (firstKey !== undefined) singleProfileCache.delete(firstKey);
  }
  singleProfileCache.set(cacheKey, {
    ownerId: profile.id,
    data: baseData,
    expiresAt: Date.now() + SINGLE_PROFILE_CACHE_TTL_MS,
  });

  return {
    ...baseData,
    isOwner,
  };
}

const PROFILES_CACHE_TTL_MS = 60_000;
const profilesListCache = new Map<
  string,
  { value: PublicProfileSummary[]; expiresAt: number }
>();

/**
 * Lists public user profiles for community discovery (strictly is_public = true,
 * never exposes email, role, or user_id).
 */
export async function listPublicProfiles(
  rawQuery?: string
): Promise<PublicProfileSummary[]> {
  const admin = createSupabaseAdminClient();
  if (!admin) return [];

  const cleanQuery = (rawQuery ?? "").trim();
  if (cleanQuery.length > 60 || cleanQuery.includes("*")) {
    return [];
  }

  const cacheKey = cleanQuery.toLowerCase();
  const cached = profilesListCache.get(cacheKey);
  if (cached && Date.now() < cached.expiresAt) {
    return cached.value;
  }

  let profileQuery = admin
    .from("profiles")
    .select("id, username, bio, created_at")
    .eq("is_public", true)
    .not("username", "is", null)
    .order("created_at", { ascending: false })
    .limit(24);

  if (cleanQuery) {
    const escaped = cleanQuery.replace(/[\\%_]/g, "\\$&");
    profileQuery = profileQuery.ilike("username", `%${escaped}%`);
  }

  const { data: profiles, error: profilesError } = await profileQuery;
  if (profilesError || !profiles || profiles.length === 0) {
    return [];
  }

  const userIds = profiles.map((p) => p.id);
  const { data: allEntries } = await admin
    .from("user_entries")
    .select(
      "user_id, status, review, rating, updated_at, media_cache(cover_url)"
    )
    .in("user_id", userIds)
    .order("updated_at", { ascending: false })
    .limit(1000);

  const statsByUser = new Map<
    string,
    {
      total: number;
      completed: number;
      reviews: number;
      covers: string[];
    }
  >();

  for (const row of allEntries ?? []) {
    const current = statsByUser.get(row.user_id) ?? {
      total: 0,
      completed: 0,
      reviews: 0,
      covers: [],
    };
    current.total += 1;
    if (row.status === "COMPLETED") current.completed += 1;
    if (row.review && row.review.trim().length > 0) current.reviews += 1;
    const media = Array.isArray(row.media_cache)
      ? row.media_cache[0]
      : row.media_cache;
    if (
      media?.cover_url &&
      current.covers.length < 4 &&
      !current.covers.includes(media.cover_url)
    ) {
      current.covers.push(media.cover_url);
    }
    statsByUser.set(row.user_id, current);
  }

  const result = profiles
    .filter((p): p is typeof p & { username: string } => Boolean(p.username))
    .map((p) => {
      const s = statsByUser.get(p.id);
      return {
        username: p.username,
        bio: p.bio ?? null,
        joinedAt: p.created_at,
        totalEntries: s?.total ?? 0,
        completedCount: s?.completed ?? 0,
        reviewsCount: s?.reviews ?? 0,
        previewCovers: s?.covers ?? [],
      };
    })
    .sort((a, b) => b.totalEntries - a.totalEntries);

  if (profilesListCache.size > 50) {
    const firstKey = profilesListCache.keys().next().value;
    if (firstKey !== undefined) profilesListCache.delete(firstKey);
  }
  profilesListCache.set(cacheKey, {
    value: result,
    expiresAt: Date.now() + PROFILES_CACHE_TTL_MS,
  });

  return result;
}
