import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth-admin";

const STATUS_META = [
  { key: "COMPLETED", label: "Terminés", fill: "#00e054" },
  { key: "IN_PROGRESS", label: "En cours", fill: "#ff8000" },
  { key: "WATCHLIST", label: "Watchlist", fill: "#40bcf4" },
  { key: "DROPPED", label: "Abandonnés", fill: "#f43f5e" },
] as const;

export async function GET() {
  const auth = await requireAdmin();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { supabase } = auth.session;

  const since14d = new Date();
  since14d.setUTCHours(0, 0, 0, 0);
  since14d.setUTCDate(since14d.getUTCDate() - 13);
  const sinceIso = since14d.toISOString();

  const [
    usersRes,
    entriesRes,
    mediaRes,
    unreadRes,
    totalMsgRes,
    allEntriesSampleRes,
    recentUsersRes,
  ] = await Promise.all([
    supabase.from("profiles").select("*", { count: "exact", head: true }),
    supabase.from("user_entries").select("*", { count: "exact", head: true }),
    supabase.from("media_cache").select("*", { count: "exact", head: true }),
    supabase
      .from("contact_messages")
      .select("*", { count: "exact", head: true })
      .eq("status", "new"),
    supabase
      .from("contact_messages")
      .select("*", { count: "exact", head: true }),
    supabase
      .from("user_entries")
      .select(
        "anilist_id, media_type, status, rating, updated_at, media_cache(title_english, title_romaji)"
      )
      .order("updated_at", { ascending: false })
      .limit(1000),
    supabase
      .from("profiles")
      .select("created_at")
      .gte("created_at", sinceIso)
      .limit(500),
  ]);

  // Build 14-day calendar map (YYYY-MM-DD)
  const dayBuckets = new Map<
    string,
    { key: string; label: string; entries: number; users: number }
  >();
  for (let i = 0; i < 14; i++) {
    const d = new Date(since14d);
    d.setUTCDate(since14d.getUTCDate() + i);
    const key = d.toISOString().slice(0, 10);
    const label = `${String(d.getUTCDate()).padStart(2, "0")}/${String(
      d.getUTCMonth() + 1
    ).padStart(2, "0")}`;
    dayBuckets.set(key, { key, label, entries: 0, users: 0 });
  }

  const statusCounts: Record<string, number> = {
    COMPLETED: 0,
    IN_PROGRESS: 0,
    WATCHLIST: 0,
    DROPPED: 0,
  };
  let animeCount = 0;
  let mangaCount = 0;

  const mediaAgg = new Map<
    number,
    { title: string; count: number; ratingSum: number; ratingCount: number }
  >();

  for (const row of allEntriesSampleRes.data ?? []) {
    if (row.status in statusCounts) {
      statusCounts[row.status] += 1;
    }
    if (row.media_type === "ANIME") animeCount += 1;
    else if (row.media_type === "MANGA") mangaCount += 1;

    const dayKey = typeof row.updated_at === "string" ? row.updated_at.slice(0, 10) : "";
    const bucket = dayBuckets.get(dayKey);
    if (bucket) {
      bucket.entries += 1;
    }

    const media = Array.isArray(row.media_cache)
      ? row.media_cache[0]
      : row.media_cache;
    const title =
      media?.title_english || media?.title_romaji || `#${row.anilist_id}`;
    const existing = mediaAgg.get(row.anilist_id) ?? {
      title,
      count: 0,
      ratingSum: 0,
      ratingCount: 0,
    };
    existing.count += 1;
    if (row.rating !== null) {
      existing.ratingSum += Number(row.rating);
      existing.ratingCount += 1;
    }
    mediaAgg.set(row.anilist_id, existing);
  }

  for (const userRow of recentUsersRes.data ?? []) {
    const dayKey =
      typeof userRow.created_at === "string" ? userRow.created_at.slice(0, 10) : "";
    const bucket = dayBuckets.get(dayKey);
    if (bucket) {
      bucket.users += 1;
    }
  }

  const topTracked = Array.from(mediaAgg.entries())
    .map(([anilistId, agg]) => ({
      anilistId,
      title: agg.title,
      count: agg.count,
      avgRating:
        agg.ratingCount > 0
          ? Math.round((agg.ratingSum / agg.ratingCount) * 10) / 10
          : null,
    }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 5);

  return NextResponse.json({
    usersCount: usersRes.count ?? 0,
    entriesCount: entriesRes.count ?? 0,
    mediaCount: mediaRes.count ?? 0,
    unreadMessagesCount: unreadRes.count ?? 0,
    totalMessagesCount: totalMsgRes.count ?? 0,
    serviceRoleConfigured: Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY),
    resendConfigured: Boolean(
      process.env.RESEND_API_KEY && process.env.ADMIN_CONTACT_EMAIL
    ),
    analytics: {
      activitySeries: Array.from(dayBuckets.values()).map(
        ({ label, entries, users }) => ({
          date: label,
          entries,
          users,
        })
      ),
      statusBreakdown: STATUS_META.map((m) => ({
        status: m.label,
        count: statusCounts[m.key] ?? 0,
        fill: m.fill,
      })),
      mediaTypeBreakdown: {
        anime: animeCount,
        manga: mangaCount,
      },
      topTracked,
    },
  });
}
