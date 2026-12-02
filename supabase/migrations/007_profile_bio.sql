-- ============================================================
-- Migration 007: Add optional short bio on public.profiles
-- ============================================================

alter table public.profiles
  add column if not exists bio text
    check (bio is null or char_length(bio) <= 280);
