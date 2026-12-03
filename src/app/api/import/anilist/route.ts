import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { fetchAniListUserCollection } from "@/lib/anilist";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { invalidateProfileCaches } from "@/lib/public-profile";

const importRequestSchema = z.object({
  username: z
    .string()
    .trim()
    .min(2, "Le pseudo AniList doit contenir au moins 2 caractères.")
    .max(40, "Le pseudo AniList est trop long.")
    .regex(
      /^[a-zA-Z0-9_-]+$/,
      "Le pseudo AniList ne peut contenir que des lettres, chiffres, tirets ou underscores."
    ),
  preview: z.boolean().default(true),
  overwriteExisting: z.boolean().default(false),
});

function chunkArray<T>(items: T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    chunks.push(items.slice(i, i + size));
  }
  return chunks;
}

function sanitizeAniListImageUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    if (
      parsed.protocol === "https:" &&
      (parsed.hostname === "anilist.co" ||
        parsed.hostname.endsWith(".anilist.co"))
    ) {
      return url;
    }
    return null;
  } catch {
    return null;
  }
}

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Corps de requête JSON invalide." },
      { status: 400 }
    );
  }

  const parsed = importRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error:
          parsed.error.issues[0]?.message ?? "Pseudo AniList invalide.",
      },
      { status: 400 }
    );
  }

  const { username, preview, overwriteExisting } = parsed.data;

  let collection;
  try {
    collection = await fetchAniListUserCollection(username);
  } catch (err) {
    const message =
      err instanceof Error
        ? err.message
        : "Impossible de récupérer la liste AniList.";
    const status = message.includes("Limite de requêtes")
      ? 429
      : message.includes("introuvable")
        ? 404
        : 502;
    return NextResponse.json({ error: message }, { status });
  }

  if (collection.entries.length === 0) {
    return NextResponse.json(
      {
        error: `Aucune œuvre publique trouvée sur le profil AniList « ${collection.username} ».`,
      },
      { status: 404 }
    );
  }

  if (preview) {
    return NextResponse.json({
      username: collection.username,
      animeCount: collection.animeCount,
      mangaCount: collection.mangaCount,
      total: collection.entries.length,
      truncated: collection.truncated,
      entries: collection.entries,
    });
  }

  // Persist to Supabase if authenticated, otherwise let client merge into localStorage
  const supabase = await createSupabaseServerClient();
  const user = supabase
    ? (await supabase.auth.getUser()).data.user
    : null;

  if (!supabase || !user) {
    return NextResponse.json({
      mode: "local",
      importedCount: collection.entries.length,
      skippedCount: 0,
      entries: collection.entries,
    });
  }

  let existingIds = new Set<number>();
  if (!overwriteExisting) {
    const { data: existingRows, error: existingError } = await supabase
      .from("user_entries")
      .select("anilist_id")
      .eq("user_id", user.id);

    if (existingError) {
      return NextResponse.json(
        { error: "Impossible de vérifier ta liste existante." },
        { status: 500 }
      );
    }

    existingIds = new Set(
      (existingRows ?? []).map((r) => Number(r.anilist_id))
    );
  }

  const toImport = overwriteExisting
    ? collection.entries
    : collection.entries.filter((e) => !existingIds.has(e.anilistId));
  const skippedCount = collection.entries.length - toImport.length;

  if (toImport.length === 0) {
    return NextResponse.json({
      mode: "cloud",
      importedCount: 0,
      skippedCount,
      entries: [],
    });
  }

  const nowIso = new Date().toISOString();

  // 1. Bulk insert into media_cache (ignoreDuplicates required because non-admin UPDATE is blocked by RLS)
  const mediaRows = toImport.map((entry) => ({
    anilist_id: entry.anilistId,
    media_type: entry.mediaType,
    title_romaji: (entry.media.titleRomaji.trim() || "Sans titre").slice(0, 300),
    title_english: entry.media.titleEnglish?.trim()
      ? entry.media.titleEnglish.trim().slice(0, 300)
      : null,
    cover_url: sanitizeAniListImageUrl(entry.media.coverUrl),
    banner_url: sanitizeAniListImageUrl(entry.media.bannerUrl),
    format: entry.media.format ?? null,
    season_year: entry.media.seasonYear ?? null,
    episodes: entry.media.episodes ?? null,
    chapters: entry.media.chapters ?? null,
    volumes: entry.media.volumes ?? null,
    average_score: entry.media.averageScore ?? null,
    updated_at: nowIso,
  }));

  for (const chunk of chunkArray(mediaRows, 100)) {
    const { error: mediaError } = await supabase
      .from("media_cache")
      .upsert(chunk, { onConflict: "anilist_id", ignoreDuplicates: true });
    if (mediaError) {
      return NextResponse.json(
        { error: "Erreur lors de l'enregistrement du catalogue média." },
        { status: 500 }
      );
    }
  }

  // 2. Bulk upsert user_entries (ignoreDuplicates enforces SQL-level protection when overwriteExisting=false)
  const entryRows = toImport.map((entry) => ({
    user_id: user.id,
    anilist_id: entry.anilistId,
    media_type: entry.mediaType,
    status: entry.status,
    progress_episodes: entry.progressEpisodes,
    progress_chapters: entry.progressChapters,
    progress_volumes: entry.progressVolumes,
    rating: entry.rating,
    review: entry.review || null,
    logged_at: entry.loggedAt,
    updated_at: entry.updatedAt,
  }));

  for (const chunk of chunkArray(entryRows, 100)) {
    const { error: entriesError } = await supabase
      .from("user_entries")
      .upsert(chunk, {
        onConflict: "user_id,anilist_id",
        ignoreDuplicates: !overwriteExisting,
      });
    if (entriesError) {
      return NextResponse.json(
        { error: "Erreur lors de l'import des entrées utilisateur." },
        { status: 500 }
      );
    }
  }

  invalidateProfileCaches();

  return NextResponse.json({
    mode: "cloud",
    importedCount: toImport.length,
    skippedCount,
    entries: toImport,
  });
}
