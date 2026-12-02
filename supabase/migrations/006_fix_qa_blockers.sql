-- ============================================================
-- AniBox V1.0 — QA Security Fixes (username collision + contact_messages RLS)
-- ============================================================

-- 1. Make handle_new_user() collision-safe with idx_profiles_username_lower
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  base_username text;
  candidate_username text;
begin
  base_username := nullif(
    trim(coalesce(new.raw_user_meta_data ->> 'username', split_part(new.email, '@', 1))),
    ''
  );
  if base_username is null then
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

-- 2. Lock down direct PostgREST INSERT on contact_messages.
-- All contact form submissions must go through /api/contact (which uses service_role
-- after honeypot, Zod validation, and server-side IP/email rate limiting).
alter policy "contact_messages_insert_public"
  on public.contact_messages
  with check (false);
