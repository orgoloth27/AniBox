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
  seasonYear: number | null;
  episodes: number | null;
  volumes: number | null;
}

export interface PublicProfileData {
  username: string;
  joinedAt: string;
  stats: {
    total: number;
    completed: number;
    inProgress: number;
    watchlist: number;
    averageRating: number | null;
  };
  entries: PublicProfileEntry[];
}

/**
 * Loads a public user profile by username (case-insensitive).
 * Uses the server-only admin client and strictly projects non-sensitive fields
 * (never returns email, role, or user_id). Returns null if not found or private.
 */
export async function getPublicProfileByUsername(
  rawUsername: string
): Promise<PublicProfileData | null> {
  const cleanUsername = rawUsername.trim();
  if (!cleanUsername || cleanUsername.length > 60) return null;

  const admin = createSupabaseAdminClient();
  if (!admin) return null;

  const escapedUsername = cleanUsername.replace(/[\\%_]/g, "\\$&");

  const { data: profile, error: profileError } = await admin
    .from("profiles")
    .select("id, username, is_public, created_at")
    .ilike("username", escapedUsername)
    .maybeSingle();

  if (profileError || !profile || !profile.is_public || !profile.username) {
    return null;
  }

  const { data: rawEntries, error: entriesError } = await admin
    .from("user_entries")
    .select(
      "anilist_id, media_type, status, progress_episodes, progress_chapters, progress_volumes, rating, review, updated_at, media_cache(title_romaji, title_english, cover_url, season_year, episodes, volumes)"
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

  return {
    username: profile.username,
    joinedAt: profile.created_at,
    stats: {
      total: entries.length,
      completed: entries.filter((e) => e.status === "COMPLETED").length,
      inProgress: entries.filter((e) => e.status === "IN_PROGRESS").length,
      watchlist: entries.filter((e) => e.status === "WATCHLIST").length,
      averageRating,
    },
    entries,
  };
}
