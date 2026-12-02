-- Migration 003: Admin role, site settings, contact messages (with serverless rate-limit),
-- admin moderation policies, and public site-assets Storage bucket.

-- 1. Profiles table (linked 1-to-1 with auth.users)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  username text,
  role text not null default 'user' check (role in ('user', 'admin')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_profiles_role on public.profiles (role);

alter table public.profiles enable row level security;

-- Helper function to check admin role without RLS recursion
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles
    where id = (select auth.uid())
      and role = 'admin'
  );
$$;

grant execute on function public.is_admin() to authenticated, anon;

-- Trigger to auto-create profile on signup
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email, username)
  values (
    new.id,
    new.email,
    coalesce(
      nullif(trim(new.raw_user_meta_data ->> 'username'), ''),
      split_part(coalesce(new.email, 'user'), '@', 1)
    )
  )
  on conflict (id) do update
    set email = excluded.email,
        updated_at = now();
  return new;
end;
$$;

do $$
begin
  if not exists (
    select 1 from pg_trigger where tgname = 'on_auth_user_created'
  ) then
    create trigger on_auth_user_created
      after insert on auth.users
      for each row execute function public.handle_new_user();
  end if;
end
$$;

-- Backfill existing users into profiles
insert into public.profiles (id, email, username)
select
  u.id,
  u.email,
  coalesce(
    nullif(trim(u.raw_user_meta_data ->> 'username'), ''),
    split_part(coalesce(u.email, 'user'), '@', 1)
  )
from auth.users u
on conflict (id) do nothing;

-- Profiles RLS policies
do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'profiles' and policyname = 'profiles_select_own_or_admin'
  ) then
    create policy profiles_select_own_or_admin
      on public.profiles
      for select
      to authenticated
      using ((select auth.uid()) = id or public.is_admin());
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'profiles' and policyname = 'profiles_update_own_safe'
  ) then
    create policy profiles_update_own_safe
      on public.profiles
      for update
      to authenticated
      using ((select auth.uid()) = id)
      with check (
        (select auth.uid()) = id
        and role = (select p.role from public.profiles p where p.id = (select auth.uid()))
      );
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'profiles' and policyname = 'profiles_update_admin'
  ) then
    create policy profiles_update_admin
      on public.profiles
      for update
      to authenticated
      using (public.is_admin())
      with check (public.is_admin());
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'profiles' and policyname = 'profiles_delete_admin'
  ) then
    create policy profiles_delete_admin
      on public.profiles
      for delete
      to authenticated
      using (public.is_admin());
  end if;
end
$$;

-- 2. Site Settings singleton table
create table if not exists public.site_settings (
  id integer primary key default 1 check (id = 1),
  site_name text not null default 'AniBox' check (char_length(site_name) between 1 and 80),
  banner_enabled boolean not null default false,
  banner_text text not null default '' check (char_length(banner_text) <= 280),
  banner_image_url text,
  updated_at timestamptz not null default now()
);

insert into public.site_settings (id, site_name, banner_enabled, banner_text)
values (1, 'AniBox', false, '')
on conflict (id) do nothing;

alter table public.site_settings enable row level security;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'site_settings' and policyname = 'site_settings_select_public'
  ) then
    create policy site_settings_select_public
      on public.site_settings
      for select
      to anon, authenticated
      using (true);
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'site_settings' and policyname = 'site_settings_update_admin'
  ) then
    create policy site_settings_update_admin
      on public.site_settings
      for update
      to authenticated
      using (public.is_admin())
      with check (public.is_admin());
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'site_settings' and policyname = 'site_settings_insert_admin'
  ) then
    create policy site_settings_insert_admin
      on public.site_settings
      for insert
      to authenticated
      with check (public.is_admin());
  end if;
end
$$;

-- 3. Contact messages table + serverless rate-limit helper
create table if not exists public.contact_messages (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 120),
  email text not null check (char_length(email) between 3 and 254),
  subject text not null default '' check (char_length(subject) <= 160),
  message text not null check (char_length(message) between 1 and 4000),
  ip_hash text,
  status text not null default 'new' check (status in ('new', 'read', 'archived')),
  created_at timestamptz not null default now()
);

create index if not exists idx_contact_messages_ip_created
  on public.contact_messages (ip_hash, created_at desc);

create index if not exists idx_contact_messages_email_created
  on public.contact_messages (email, created_at desc);

create index if not exists idx_contact_messages_status_created
  on public.contact_messages (status, created_at desc);

alter table public.contact_messages enable row level security;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'contact_messages' and policyname = 'contact_messages_insert_public'
  ) then
    create policy contact_messages_insert_public
      on public.contact_messages
      for insert
      to anon, authenticated
      with check (status = 'new');
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'contact_messages' and policyname = 'contact_messages_select_admin'
  ) then
    create policy contact_messages_select_admin
      on public.contact_messages
      for select
      to authenticated
      using (public.is_admin());
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'contact_messages' and policyname = 'contact_messages_update_admin'
  ) then
    create policy contact_messages_update_admin
      on public.contact_messages
      for update
      to authenticated
      using (public.is_admin())
      with check (public.is_admin());
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'contact_messages' and policyname = 'contact_messages_delete_admin'
  ) then
    create policy contact_messages_delete_admin
      on public.contact_messages
      for delete
      to authenticated
      using (public.is_admin());
  end if;
end
$$;

-- Serverless-safe rate limit check (max 3 messages per 10 minutes per IP hash or email)
create or replace function public.check_contact_rate_limit(
  p_ip_hash text,
  p_email text
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select (
    select count(*)
    from public.contact_messages
    where created_at > now() - interval '10 minutes'
      and (
        (p_ip_hash is not null and ip_hash = p_ip_hash)
        or lower(email) = lower(p_email)
      )
  ) < 3;
$$;

grant execute on function public.check_contact_rate_limit(text, text) to anon, authenticated;

-- 4. Admin moderation policies on existing media_cache & user_entries
do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'media_cache' and policyname = 'media_cache_update_admin'
  ) then
    create policy media_cache_update_admin
      on public.media_cache
      for update
      to authenticated
      using (public.is_admin())
      with check (public.is_admin());
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'media_cache' and policyname = 'media_cache_delete_admin'
  ) then
    create policy media_cache_delete_admin
      on public.media_cache
      for delete
      to authenticated
      using (public.is_admin());
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'user_entries' and policyname = 'user_entries_select_admin'
  ) then
    create policy user_entries_select_admin
      on public.user_entries
      for select
      to authenticated
      using (public.is_admin());
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'user_entries' and policyname = 'user_entries_delete_admin'
  ) then
    create policy user_entries_delete_admin
      on public.user_entries
      for delete
      to authenticated
      using (public.is_admin());
  end if;
end
$$;

-- 5. Public Storage bucket for site-assets (admin write, public read)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'site-assets',
  'site-assets',
  true,
  5242880,
  array['image/png', 'image/jpeg', 'image/webp', 'image/gif']
)
on conflict (id) do update
  set public = true,
      file_size_limit = 5242880,
      allowed_mime_types = array['image/png', 'image/jpeg', 'image/webp', 'image/gif'];

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'storage' and tablename = 'objects' and policyname = 'site_assets_select_public'
  ) then
    create policy site_assets_select_public
      on storage.objects
      for select
      to anon, authenticated
      using (bucket_id = 'site-assets');
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'storage' and tablename = 'objects' and policyname = 'site_assets_insert_admin'
  ) then
    create policy site_assets_insert_admin
      on storage.objects
      for insert
      to authenticated
      with check (bucket_id = 'site-assets' and public.is_admin());
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'storage' and tablename = 'objects' and policyname = 'site_assets_update_admin'
  ) then
    create policy site_assets_update_admin
      on storage.objects
      for update
      to authenticated
      using (bucket_id = 'site-assets' and public.is_admin())
      with check (bucket_id = 'site-assets' and public.is_admin());
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'storage' and tablename = 'objects' and policyname = 'site_assets_delete_admin'
  ) then
    create policy site_assets_delete_admin
      on storage.objects
      for delete
      to authenticated
      using (bucket_id = 'site-assets' and public.is_admin());
  end if;
end
$$;
