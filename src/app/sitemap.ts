import type { MetadataRoute } from "next";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { SITE_URL } from "@/lib/seo";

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
  ];

  const admin = createSupabaseAdminClient();
  if (!admin) return entries;

  try {
    const [profilesRes, mediaRes] = await Promise.all([
      admin
        .from("profiles")
        .select("username, updated_at")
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

    for (const p of profilesRes.data ?? []) {
      if (!p.username) continue;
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
        priority: 0.6,
      });
    }
  } catch {
    // Graceful fallback to core static routes if DB is unreachable during build
  }

  return entries;
}
