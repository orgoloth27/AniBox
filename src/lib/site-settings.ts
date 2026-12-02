import { createClient } from "@supabase/supabase-js";

export type BannerLayout = "compact" | "hero";

export interface SiteSettings {
  id: number;
  site_name: string;
  banner_enabled: boolean;
  banner_text: string;
  banner_image_url: string | null;
  banner_layout: BannerLayout;
  banner_cta_label: string | null;
  banner_cta_url: string | null;
  updated_at: string | null;
}

export const DEFAULT_SITE_SETTINGS: SiteSettings = {
  id: 1,
  site_name: "AniBox",
  banner_enabled: false,
  banner_text: "",
  banner_image_url: null,
  banner_layout: "compact",
  banner_cta_label: null,
  banner_cta_url: null,
  updated_at: null,
};

/**
 * Fetches public site_settings using anon credentials (no cookies required, safe in cached or dynamic server components).
 */
export async function getPublicSiteSettings(): Promise<SiteSettings> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) return DEFAULT_SITE_SETTINGS;

  try {
    const supabase = createClient(url, anonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { data, error } = await supabase
      .from("site_settings")
      .select(
        "id, site_name, banner_enabled, banner_text, banner_image_url, banner_layout, banner_cta_label, banner_cta_url, updated_at"
      )
      .eq("id", 1)
      .maybeSingle();

    if (error || !data) return DEFAULT_SITE_SETTINGS;
    return {
      ...DEFAULT_SITE_SETTINGS,
      ...(data as Partial<SiteSettings>),
      banner_layout: data.banner_layout === "hero" ? "hero" : "compact",
    };
  } catch {
    return DEFAULT_SITE_SETTINGS;
  }
}
