import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { searchMedia, type SearchMediaResult } from "@/lib/anilist";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type { MediaItem, MediaType } from "@/lib/types";

const ALLOWED_FORMATS = [
  "ALL",
  "TV",
  "MOVIE",
  "OVA",
  "ONA",
  "SPECIAL",
  "MANGA",
  "NOVEL",
  "ONE_SHOT",
] as const;

const ALLOWED_STATUSES = [
  "ALL",
  "RELEASING",
  "FINISHED",
  "NOT_YET_RELEASED",
  "HIATUS",
] as const;

const ALLOWED_SORTS = [
  "TRENDING_DESC",
  "POPULARITY_DESC",
  "SCORE_DESC",
  "START_DATE_DESC",
] as const;

const querySchema = z.object({
  q: z.string().max(120).optional().default(""),
  type: z.enum(["ALL", "ANIME", "MANGA"]).optional().default("ALL"),
  format: z.enum(ALLOWED_FORMATS).optional().default("ALL"),
  status: z.enum(ALLOWED_STATUSES).optional().default("ALL"),
  genre: z.string().max(40).optional().default("ALL"),
  year: z.coerce.number().int().min(1950).max(2035).optional(),
  sort: z.enum(ALLOWED_SORTS).optional(),
  page: z.coerce.number().int().min(1).max(50).optional().default(1),
});

async function searchLocalCacheFallback(params: {
  q: string;
  type: "ALL" | "ANIME" | "MANGA";
  format: string;
  year?: number;
}): Promise<MediaItem[]> {
  const safePattern = params.q.replace(/[%_\\,()*"]/g, "").trim();
  if (safePattern.length < 2) return [];

  const admin = createSupabaseAdminClient();
  if (!admin) return [];

  let dbQuery = admin
    .from("media_cache")
    .select(
      "anilist_id, media_type, title_romaji, title_english, cover_url, banner_url, format, season_year, episodes, chapters, volumes, average_score"
    )
    .or(
      `title_romaji.ilike.%${safePattern}%,title_english.ilike.%${safePattern}%`
    )
    .order("average_score", { ascending: false, nullsFirst: false })
    .limit(12);

  if (params.type !== "ALL") {
    dbQuery = dbQuery.eq("media_type", params.type);
  }
  if (params.format !== "ALL") {
    dbQuery = dbQuery.eq("format", params.format);
  }
  if (params.year) {
    dbQuery = dbQuery.eq("season_year", params.year);
  }

  const { data, error } = await dbQuery;
  if (error || !data) return [];

  return data.map((row) => ({
    id: row.anilist_id,
    type: row.media_type as MediaType,
    titleRomaji: row.title_romaji,
    titleEnglish: row.title_english ?? null,
    titleDisplay: row.title_english || row.title_romaji,
    coverUrl: row.cover_url ?? null,
    bannerUrl: row.banner_url ?? null,
    accentColor: null,
    description: null,
    format: row.format ?? null,
    status: null,
    seasonYear: row.season_year ?? null,
    episodes: row.episodes ?? null,
    nextAiringEpisode: null,
    nextAiringAt: null,
    chapters: row.chapters ?? null,
    volumes: row.volumes ?? null,
    averageScore: row.average_score ?? null,
    genres: [],
  }));
}

const jikanPrefixCache = new Map<
  string,
  { value: string | null; expiresAt: number }
>();

async function resolvePrefixViaJikan(
  q: string,
  type: "ALL" | "ANIME" | "MANGA"
): Promise<string | null> {
  const cacheKey = `${type}:${q.toLowerCase()}`;
  const cached = jikanPrefixCache.get(cacheKey);
  if (cached && Date.now() < cached.expiresAt) {
    return cached.value;
  }

  const endpoints =
    type === "MANGA"
      ? ["manga"]
      : type === "ANIME"
        ? ["anime"]
        : ["anime", "manga"];

  let resolved: string | null = null;
  for (const kind of endpoints) {
    try {
      const res = await fetch(
        `https://api.jikan.moe/v4/${kind}?q=${encodeURIComponent(q)}&sfw=true&limit=3`,
        {
          headers: { Accept: "application/json" },
          signal: AbortSignal.timeout(2500),
        }
      );
      if (res.status === 429) break;
      if (!res.ok) continue;
      const json = (await res.json()) as {
        data?: Array<{ title?: string; title_english?: string | null }>;
      };
      const first = json.data?.[0];
      const candidate = (first?.title_english || first?.title || "").trim();
      if (candidate && candidate.toLowerCase() !== q.toLowerCase()) {
        resolved = candidate;
        break;
      }
    } catch {
      // Non-blocking fallback
    }
  }

  if (jikanPrefixCache.size > 100) {
    const firstKey = jikanPrefixCache.keys().next().value;
    if (firstKey) jikanPrefixCache.delete(firstKey);
  }
  jikanPrefixCache.set(cacheKey, {
    value: resolved,
    expiresAt: Date.now() + 5 * 60 * 1000,
  });
  return resolved;
}

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const rawYear = searchParams.get("year");
    const parsed = querySchema.safeParse({
      q: searchParams.get("q") || undefined,
      type: searchParams.get("type") || undefined,
      format: searchParams.get("format") || undefined,
      status: searchParams.get("status") || undefined,
      genre: searchParams.get("genre") || undefined,
      year: rawYear && rawYear !== "ALL" ? rawYear : undefined,
      sort: searchParams.get("sort") || undefined,
      page: searchParams.get("page") || undefined,
    });

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Paramètres de recherche invalides." },
        { status: 400 }
      );
    }

    const q = parsed.data.q.trim();
    let result: SearchMediaResult = await searchMedia({
      query: q,
      type: parsed.data.type,
      format: parsed.data.format,
      status: parsed.data.status,
      genre: parsed.data.genre,
      year: parsed.data.year,
      sort: parsed.data.sort,
      page: parsed.data.page,
      perPage: 20,
    });

    // AniList GraphQL search does not match short partial prefixes (e.g. "overg" for "Overgeared").
    // Fall back to our local Supabase media_cache ILIKE index, then Jikan title resolution.
    if (q.length >= 2 && parsed.data.page === 1 && result.items.length < 3) {
      if (parsed.data.status === "ALL" && parsed.data.genre === "ALL") {
        const cachedMatches = await searchLocalCacheFallback({
          q,
          type: parsed.data.type,
          format: parsed.data.format,
          year: parsed.data.year,
        });
        if (cachedMatches.length > 0) {
          const existingIds = new Set(result.items.map((item) => item.id));
          const merged = [
            ...result.items,
            ...cachedMatches.filter((item) => !existingIds.has(item.id)),
          ];
          result = { ...result, items: merged };
        }
      }

      if (result.items.length === 0 && q.length >= 3) {
        const resolvedTitle = await resolvePrefixViaJikan(q, parsed.data.type);
        if (resolvedTitle) {
          const retry = await searchMedia({
            query: resolvedTitle,
            type: parsed.data.type,
            format: parsed.data.format,
            status: parsed.data.status,
            genre: parsed.data.genre,
            year: parsed.data.year,
            sort: parsed.data.sort,
            page: 1,
            perPage: 20,
          }).catch(() => null);
          if (retry && retry.items.length > 0) {
            result = retry;
          }
        }
      }
    }

    return NextResponse.json(result);
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Erreur lors de la recherche AniList.";
    const status = message.includes("Limite de requêtes") ? 429 : 502;
    return NextResponse.json({ error: message }, { status });
  }
}
