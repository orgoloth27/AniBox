import type { MetadataRoute } from "next";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { SITE_URL } from "@/lib/seo";
import { SEO_GENRE_HUBS } from "@/lib/seo-hubs";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  const entries: MetadataRoute.Sitemap = [
    {
      url: `${SITE_URL}/`,
      lastModified: now,
      changeFrequency: "daily",
      priority: 1,
    },
    {
      url: `${SITE_URL}/animes`,
      lastModified: now,
      changeFrequency: "daily",
      priority: 0.9,
    },
    {
      url: `${SITE_URL}/mangas`,
      lastModified: now,
      changeFrequency: "daily",
      priority: 0.9,
    },
    ...SEO_GENRE_HUBS.map((hub) => ({
      url: `${SITE_URL}/genres/${hub.slug}`,
      lastModified: now,
      changeFrequency: "weekly" as const,
      priority: 0.85,
    })),
    {
      url: `${SITE_URL}/membres`,
      lastModified: now,
      changeFrequency: "daily",
      priority: 0.8,
    },
    {
      url: `${SITE_URL}/contact`,
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.5,
    },
    {
      url: `${SITE_URL}/mentions-legales`,
      lastModified: now,
      changeFrequency: "yearly",
      priority: 0.3,
    },
    {
      url: `${SITE_URL}/confidentialite`,
      lastModified: now,
      changeFrequency: "yearly",
      priority: 0.3,
    },
  ];

  const admin = createSupabaseAdminClient();
  if (!admin) return entries;

  try {
    const [profilesRes, mediaRes] = await Promise.all([
      admin
        .from("profiles")
        .select("id, username, bio, updated_at")
        .eq("is_public", true)
        .not("username", "is", null)
        .order("updated_at", { ascending: false })
        .limit(200),
      admin
        .from("media_cache")
        .select("anilist_id, updated_at")
        .order("updated_at", { ascending: false })
        .limit(500),
    ]);

    const profilesWithoutBioIds = (profilesRes.data ?? [])
      .filter((p) => p.username && (!p.bio || p.bio.trim().length === 0))
      .map((p) => p.id as string);

    const usersWithEntries = new Set<string>();
    if (profilesWithoutBioIds.length > 0) {
      const { data: activeRows } = await admin
        .from("user_entries")
        .select("user_id")
        .in("user_id", profilesWithoutBioIds)
        .limit(5000);
      for (const row of activeRows ?? []) {
        usersWithEntries.add(row.user_id as string);
      }
    }

    // Exclude thin/empty public profiles (0 entries and no bio) from sitemap
    for (const p of profilesRes.data ?? []) {
      if (!p.username) continue;
      const hasBio = Boolean(p.bio && p.bio.trim().length > 0);
      if (!hasBio && !usersWithEntries.has(p.id)) continue;
      entries.push({
        url: `${SITE_URL}/u/${encodeURIComponent(p.username)}`,
        lastModified: p.updated_at ? new Date(p.updated_at) : now,
        changeFrequency: "weekly",
        priority: 0.7,
      });
    }

    for (const m of mediaRes.data ?? []) {
      entries.push({
        url: `${SITE_URL}/media/${m.anilist_id}`,
        lastModified: m.updated_at ? new Date(m.updated_at) : now,
        changeFrequency: "weekly",
        priority: 0.65,
      });
    }
  } catch {
    // Graceful fallback to core static & programmatic routes if DB is unreachable
  }

  return entries;
}
