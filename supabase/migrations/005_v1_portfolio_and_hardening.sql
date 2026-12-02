-- ============================================================
-- AniBox V1.0 — Portfolio Features & Security Hardening
-- ============================================================

-- 1. Enrich site_settings for richer dynamic banners (layout + optional CTA)
alter table public.site_settings
  add column if not exists banner_layout text not null default 'compact'
    check (banner_layout in ('compact', 'hero')),
  add column if not exists banner_cta_label text
    check (banner_cta_label is null or char_length(banner_cta_label) <= 60),
  add column if not exists banner_cta_url text
    check (
      banner_cta_url is null
      or (
        char_length(banner_cta_url) <= 500
        and (banner_cta_url like '/%' or banner_cta_url like 'https://%')
      )
    );

-- 2. Public profile visibility flag & case-insensitive unique username
alter table public.profiles
  add column if not exists is_public boolean not null default true;

create unique index if not exists idx_profiles_username_lower
  on public.profiles (lower(username))
  where username is not null;

-- 3. Harden contact_messages public INSERT policy with DB-level rate limit
-- Prevents direct PostgREST inserts from bypassing /api/contact rate limiting.
alter policy "contact_messages_insert_public"
  on public.contact_messages
  with check (
    status = 'new'
    and char_length(trim(name)) between 1 and 120
    and char_length(trim(email)) between 3 and 254
    and char_length(trim(message)) between 5 and 4000
    and public.check_contact_rate_limit(coalesce(ip_hash, 'direct-postgrest'), lower(trim(email)))
  );
