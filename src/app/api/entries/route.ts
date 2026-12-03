import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { invalidateProfileCaches } from "@/lib/public-profile";
import type { EntryStatus, MediaType, UserEntry } from "@/lib/types";

const anilistImageUrl = z
  .string()
  .url()
  .refine(
    (u) => {
      try {
        const parsed = new URL(u);
        return (
          parsed.protocol === "https:" &&
          (parsed.hostname === "anilist.co" ||
            parsed.hostname.endsWith(".anilist.co"))
        );
      } catch {
        return false;
      }
    },
    "URL d'image AniList invalide"
  );

const upsertEntrySchema = z.object({
  anilistId: z.number().int().positive(),
  mediaType: z.enum(["ANIME", "MANGA"]),
  status: z.enum(["WATCHLIST", "IN_PROGRESS", "COMPLETED", "DROPPED"]),
  progressEpisodes: z.number().int().min(0).default(0),
  progressChapters: z.number().int().min(0).default(0),
  progressVolumes: z.number().int().min(0).default(0),
  rating: z
    .number()
    .min(0.5)
    .max(5)
    .refine(
      (n) => Math.round(n * 2) === n * 2,
      "La note doit être un multiple de 0.5"
    )
    .nullable()
    .default(null),
  review: z.string().max(2000).default(""),
  media: z.object({
    titleRomaji: z.string().min(1).max(300),
    titleEnglish: z.string().max(300).nullable().optional(),
    coverUrl: anilistImageUrl.nullable().optional(),
    bannerUrl: anilistImageUrl.nullable().optional(),
    format: z.string().nullable().optional(),
    seasonYear: z.number().int().nullable().optional(),
    episodes: z.number().int().nullable().optional(),
    chapters: z.number().int().nullable().optional(),
    volumes: z.number().int().nullable().optional(),
    averageScore: z.number().int().nullable().optional(),
  }),
});

const deleteQuerySchema = z.object({
  anilistId: z.coerce.number().int().positive(),
});

interface SupabaseEntryRow {
  anilist_id: number;
  media_type: MediaType;
  status: EntryStatus;
  progress_episodes: number;
  progress_chapters: number;
  progress_volumes: number;
  rating: number | string | null;
  review: string | null;
  logged_at: string;
  updated_at: string;
  media_cache: {
    anilist_id: number;
    media_type: MediaType;
    title_romaji: string;
    title_english: string | null;
    cover_url: string | null;
    banner_url: string | null;
    format: string | null;
    season_year: number | null;
    episodes: number | null;
    chapters: number | null;
    volumes: number | null;
    average_score: number | null;
  } | null;
}

function mapRowToUserEntry(row: SupabaseEntryRow): UserEntry {
  const m = row.media_cache;
  const titleRomaji = m?.title_romaji ?? `Œuvre #${row.anilist_id}`;
  const titleEnglish = m?.title_english ?? null;

  return {
    anilistId: row.anilist_id,
    mediaType: row.media_type,
    status: row.status,
    progressEpisodes: row.progress_episodes ?? 0,
    progressChapters: row.progress_chapters ?? 0,
    progressVolumes: row.progress_volumes ?? 0,
    rating: row.rating !== null ? Number(row.rating) : null,
    review: row.review ?? "",
    loggedAt: row.logged_at,
    updatedAt: row.updated_at,
    media: {
      id: row.anilist_id,
      type: m?.media_type ?? row.media_type,
      titleRomaji,
      titleEnglish,
      titleDisplay: titleEnglish || titleRomaji,
      coverUrl: m?.cover_url ?? null,
      bannerUrl: m?.banner_url ?? null,
      accentColor: null,
      description: null,
      format: m?.format ?? null,
      status: null,
      seasonYear: m?.season_year ?? null,
      episodes: m?.episodes ?? null,
      chapters: m?.chapters ?? null,
      volumes: m?.volumes ?? null,
      averageScore: m?.average_score ?? null,
      genres: [],
    },
  };
}

export async function GET() {
  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json({ mode: "local", entries: [] }, { status: 200 });
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Non authentifié." }, { status: 401 });
  }

  const { data, error } = await supabase
    .from("user_entries")
    .select("*, media_cache(*)")
    .eq("user_id", user.id)
    .order("updated_at", { ascending: false });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const normalized = ((data ?? []) as unknown as SupabaseEntryRow[]).map(
    mapRowToUserEntry
  );

  return NextResponse.json({ mode: "supabase", entries: normalized });
}

export async function POST(request: NextRequest) {
  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json(
      { error: "Supabase n'est pas configuré (.env.local manquant)." },
      { status: 503 }
    );
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Non authentifié." }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const parsed = upsertEntrySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Données invalides.", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const d = parsed.data;
  const now = new Date().toISOString();

  const { error: cacheError } = await supabase.from("media_cache").upsert(
    {
      anilist_id: d.anilistId,
      media_type: d.mediaType,
      title_romaji: d.media.titleRomaji,
      title_english: d.media.titleEnglish ?? null,
      cover_url: d.media.coverUrl ?? null,
      banner_url: d.media.bannerUrl ?? null,
      format: d.media.format ?? null,
      season_year: d.media.seasonYear ?? null,
      episodes: d.media.episodes ?? null,
      chapters: d.media.chapters ?? null,
      volumes: d.media.volumes ?? null,
      average_score: d.media.averageScore ?? null,
      updated_at: now,
    },
    { onConflict: "anilist_id", ignoreDuplicates: true }
  );

  if (cacheError) {
    return NextResponse.json({ error: cacheError.message }, { status: 500 });
  }

  const { data, error } = await supabase
    .from("user_entries")
    .upsert(
      {
        user_id: user.id,
        anilist_id: d.anilistId,
        media_type: d.mediaType,
        status: d.status,
        progress_episodes: d.progressEpisodes,
        progress_chapters: d.progressChapters,
        progress_volumes: d.progressVolumes,
        rating: d.rating,
        review: d.review,
        updated_at: now,
      },
      { onConflict: "user_id,anilist_id" }
    )
    .select("*, media_cache(*)")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  invalidateProfileCaches();

  return NextResponse.json({
    entry: mapRowToUserEntry(data as unknown as SupabaseEntryRow),
  });
}

export async function DELETE(request: NextRequest) {
  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json(
      { error: "Supabase n'est pas configuré (.env.local manquant)." },
      { status: 503 }
    );
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Non authentifié." }, { status: 401 });
  }

  const parsed = deleteQuerySchema.safeParse({
    anilistId: request.nextUrl.searchParams.get("anilistId"),
  });

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Identifiant anilistId invalide." },
      { status: 400 }
    );
  }

  const { error } = await supabase
    .from("user_entries")
    .delete()
    .eq("user_id", user.id)
    .eq("anilist_id", parsed.data.anilistId);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  invalidateProfileCaches();

  return NextResponse.json({ deleted: true, anilistId: parsed.data.anilistId });
}
