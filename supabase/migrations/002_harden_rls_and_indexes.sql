-- AniBox v1.1: Harden media_cache RLS, optimize user_entries RLS initplan, add FK index

-- 1. Harden media_cache: block authenticated users from overwriting existing cached rows
alter policy "media_cache_update_auth"
  on public.media_cache
  using (false)
  with check (false);

alter policy "media_cache_insert_auth"
  on public.media_cache
  with check (
    anilist_id > 0
    and char_length(title_romaji) between 1 and 300
    and (cover_url is null or cover_url like 'https://%')
    and (banner_url is null or banner_url like 'https://%')
  );

-- 2. Optimize user_entries RLS policies to avoid per-row auth.uid() re-evaluation
alter policy "user_entries_select_own"
  on public.user_entries
  using ((select auth.uid()) = user_id);

alter policy "user_entries_insert_own"
  on public.user_entries
  with check ((select auth.uid()) = user_id);

alter policy "user_entries_update_own"
  on public.user_entries
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

alter policy "user_entries_delete_own"
  on public.user_entries
  using ((select auth.uid()) = user_id);

-- 3. Add covering index for foreign key user_entries.anilist_id
create index if not exists idx_user_entries_anilist_id
  on public.user_entries (anilist_id);
