-- ============================================================
-- AniBox — OAuth-safe username sanitization in handle_new_user()
-- Ensures Google / OAuth signups produce clean URL-safe usernames
-- matching [a-zA-Z0-9_-] without collisions.
-- ============================================================

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  raw_candidate text;
  base_username text;
  candidate_username text;
begin
  raw_candidate := coalesce(
    nullif(trim(new.raw_user_meta_data ->> 'username'), ''),
    nullif(trim(split_part(coalesce(new.email, ''), '@', 1)), ''),
    nullif(trim(new.raw_user_meta_data ->> 'name'), '')
  );

  -- Keep only URL-safe characters [a-zA-Z0-9_-]
  base_username := regexp_replace(coalesce(raw_candidate, ''), '[^a-zA-Z0-9_-]+', '_', 'g');
  base_username := trim(both '_-' from base_username);

  if base_username is null or char_length(base_username) < 2 then
    base_username := 'user_' || substr(replace(new.id::text, '-', ''), 1, 8);
  end if;

  candidate_username := left(base_username, 40);

  if exists (
    select 1 from public.profiles where lower(username) = lower(candidate_username)
  ) then
    candidate_username := left(base_username, 31) || '_' || substr(replace(new.id::text, '-', ''), 1, 8);
  end if;

  insert into public.profiles (id, email, username, role)
  values (new.id, new.email, candidate_username, 'user')
  on conflict (id) do update
    set email = excluded.email,
        username = coalesce(public.profiles.username, excluded.username),
        updated_at = now();

  return new;
end;
$$;

revoke all on function public.handle_new_user() from public, anon, authenticated;
