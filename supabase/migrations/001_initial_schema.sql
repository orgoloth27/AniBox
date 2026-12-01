-- AniBox v1 Schema (Supabase Postgres)
-- Run this migration in your Supabase SQL Editor or via Supabase CLI.

-- 1. Media cache (stores only anime/manga interacted with by users)
create table if not exists public.media_cache (
  anilist_id integer primary key,
  media_type text not null check (media_type in ('ANIME', 'MANGA')),
  title_romaji text not null,
  title_english text,
  cover_url text,
  banner_url text,
  format text,
  season_year integer,
  episodes integer,
  chapters integer,
  volumes integer,
  average_score integer,
  updated_at timestamptz not null default now()
);

-- 2. User log entries (Letterboxd-style watchlist, progress, ratings & reviews)
create table if not exists public.user_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  anilist_id integer not null references public.media_cache(anilist_id) on delete cascade,
  media_type text not null check (media_type in ('ANIME', 'MANGA')),
  status text not null check (status in ('WATCHLIST', 'IN_PROGRESS', 'COMPLETED', 'DROPPED')),
  progress_episodes integer not null default 0 check (progress_episodes >= 0),
  progress_chapters integer not null default 0 check (progress_chapters >= 0),
  progress_volumes integer not null default 0 check (progress_volumes >= 0),
  rating numeric(2,1) check (rating is null or (rating >= 0.5 and rating <= 5.0)),
  review text check (review is null or char_length(review) <= 2000),
  logged_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, anilist_id)
);

create index if not exists idx_user_entries_user_status
  on public.user_entries (user_id, status, updated_at desc);

-- 3. Row Level Security (RLS)
alter table public.media_cache enable row level security;
alter table public.user_entries enable row level security;

-- media_cache: readable by everyone, writable by authenticated users
create policy "media_cache_select_all"
  on public.media_cache for select
  using (true);

create policy "media_cache_insert_auth"
  on public.media_cache for insert
  to authenticated
  with check (true);

create policy "media_cache_update_auth"
  on public.media_cache for update
  to authenticated
  using (true)
  with check (true);

-- user_entries: strictly isolated per user
create policy "user_entries_select_own"
  on public.user_entries for select
  to authenticated
  using (auth.uid() = user_id);

create policy "user_entries_insert_own"
  on public.user_entries for insert
  to authenticated
  with check (auth.uid() = user_id);

create policy "user_entries_update_own"
  on public.user_entries for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "user_entries_delete_own"
  on public.user_entries for delete
  to authenticated
  using (auth.uid() = user_id);
