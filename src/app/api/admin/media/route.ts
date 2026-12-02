import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth-admin";

const mediaPatchSchema = z.object({
  anilist_id: z.number().int().positive(),
  title_romaji: z.string().trim().min(1, "Titre requis").max(200),
  title_english: z.string().trim().max(200).nullable().optional(),
  cover_url: z
    .string()
    .trim()
    .max(500)
    .nullable()
    .optional()
    .refine(
      (val) => {
        if (!val) return true;
        try {
          const u = new URL(val);
          return u.protocol === "https:";
        } catch {
          return false;
        }
      },
      { message: "URL de couverture HTTPS invalide." }
    ),
});

const uuidSchema = z.string().uuid();

export async function GET(request: Request) {
  const auth = await requireAdmin();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { searchParams } = new URL(request.url);
  const q = (searchParams.get("q") ?? "").trim();

  let mediaQuery = auth.session.supabase
    .from("media_cache")
    .select(
      "anilist_id, media_type, title_romaji, title_english, cover_url, season_year, episodes, chapters, updated_at"
    )
    .order("updated_at", { ascending: false })
    .limit(50);

  if (q) {
    const safeQ = q.replace(/[,()]/g, " ");
    mediaQuery = mediaQuery.or(
      `title_romaji.ilike.%${safeQ}%,title_english.ilike.%${safeQ}%`
    );
  }

  const [mediaRes, entriesRes] = await Promise.all([
    mediaQuery,
    auth.session.supabase
      .from("user_entries")
      .select("id, user_id, anilist_id, status, rating, review, updated_at")
      .order("updated_at", { ascending: false })
      .limit(50),
  ]);

  if (mediaRes.error) {
    return NextResponse.json({ error: mediaRes.error.message }, { status: 500 });
  }
  if (entriesRes.error) {
    return NextResponse.json({ error: entriesRes.error.message }, { status: 500 });
  }

  return NextResponse.json({
    media: mediaRes.data ?? [],
    entries: entriesRes.data ?? [],
  });
}

export async function PATCH(request: Request) {
  const auth = await requireAdmin();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Corps JSON invalide." }, { status: 400 });
  }

  const parsed = mediaPatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Données invalides." },
      { status: 400 }
    );
  }

  const { data, error } = await auth.session.supabase
    .from("media_cache")
    .update({
      title_romaji: parsed.data.title_romaji,
      title_english: parsed.data.title_english || null,
      cover_url: parsed.data.cover_url || null,
      updated_at: new Date().toISOString(),
    })
    .eq("anilist_id", parsed.data.anilist_id)
    .select(
      "anilist_id, media_type, title_romaji, title_english, cover_url, season_year, episodes, chapters, updated_at"
    )
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ media: data });
}

export async function DELETE(request: Request) {
  const auth = await requireAdmin();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { searchParams } = new URL(request.url);
  const entryId = searchParams.get("entryId") ?? "";
  if (!uuidSchema.safeParse(entryId).success) {
    return NextResponse.json({ error: "Identifiant d'entrée invalide." }, { status: 400 });
  }

  const { error } = await auth.session.supabase
    .from("user_entries")
    .delete()
    .eq("id", entryId);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
