-- =============================================================================
-- Anime Sky — Supabase Initial Schema Migration
-- Run this entire script once in Supabase Dashboard → SQL Editor.
-- Idempotent: safe to re-run without duplicating tables, policies, or buckets.
-- =============================================================================

create extension if not exists pgcrypto;

-- -----------------------------------------------------------------------------
-- 1. public.profiles
-- -----------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username text,
  display_name text,
  bio text,
  avatar_url text,
  banner_url text,
  location text,
  socials jsonb not null default '{}'::jsonb,
  is_admin boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists profiles_username_lower_uidx
  on public.profiles (lower(username))
  where username is not null;

-- Prevent non-service roles from self-escalating `is_admin`
create or replace function public.protect_profile_admin_flag()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if current_setting('request.jwt.claim.role', true) is distinct from 'service_role'
     and current_user not in ('postgres', 'supabase_admin') then
    new.is_admin := old.is_admin;
  end if;
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists trg_protect_profile_admin_flag on public.profiles;
create trigger trg_protect_profile_admin_flag
  before update on public.profiles
  for each row
  execute function public.protect_profile_admin_flag();

alter table public.profiles enable row level security;

drop policy if exists "profiles_select_public" on public.profiles;
create policy "profiles_select_public"
  on public.profiles for select
  using (true);

drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own"
  on public.profiles for insert
  to authenticated
  with check (auth.uid() = id and is_admin = false);

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own"
  on public.profiles for update
  to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);

drop policy if exists "profiles_delete_own" on public.profiles;
create policy "profiles_delete_own"
  on public.profiles for delete
  to authenticated
  using (auth.uid() = id);

-- Auto-seed profile on signup
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  raw_name text;
  clean_name text;
begin
  raw_name := coalesce(
    new.raw_user_meta_data ->> 'username',
    split_part(coalesce(new.email, ''), '@', 1),
    'user'
  );
  clean_name := regexp_replace(lower(raw_name), '[^a-z0-9_]+', '_', 'g');
  clean_name := trim(both '_' from left(clean_name, 20));
  if length(clean_name) < 3 then
    clean_name := 'user_' || left(replace(new.id::text, '-', ''), 6);
  end if;

  insert into public.profiles (id, username, display_name)
  values (
    new.id,
    clean_name,
    coalesce(new.raw_user_meta_data ->> 'display_name', clean_name)
  )
  on conflict (id) do nothing;

  return new;
exception
  when unique_violation then
    insert into public.profiles (id, username, display_name)
    values (
      new.id,
      left(clean_name, 13) || '_' || left(replace(new.id::text, '-', ''), 6),
      coalesce(new.raw_user_meta_data ->> 'display_name', clean_name)
    )
    on conflict (id) do nothing;
    return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row
  execute function public.handle_new_user();

-- -----------------------------------------------------------------------------
-- 2. public.bookmarks
-- -----------------------------------------------------------------------------
create table if not exists public.bookmarks (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  anime_id integer not null,
  title text not null default '',
  image text not null default '',
  score numeric,
  type text,
  added_at bigint not null default (extract(epoch from now()) * 1000)::bigint,
  status text not null default 'PLANNING',
  total_episodes integer,
  unique (user_id, anime_id)
);

create index if not exists bookmarks_user_added_idx
  on public.bookmarks (user_id, added_at desc);

alter table public.bookmarks enable row level security;

drop policy if exists "bookmarks_owner_all" on public.bookmarks;
create policy "bookmarks_owner_all"
  on public.bookmarks for all
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- -----------------------------------------------------------------------------
-- 3. public.watch_history
-- -----------------------------------------------------------------------------
create table if not exists public.watch_history (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  anime_id integer not null,
  anime_title text not null default '',
  anime_image text not null default '',
  episode_number integer not null,
  progress double precision not null default 0,
  duration double precision not null default 0,
  "timestamp" bigint not null default (extract(epoch from now()) * 1000)::bigint,
  unique (user_id, anime_id, episode_number)
);

create index if not exists watch_history_user_ts_idx
  on public.watch_history (user_id, "timestamp" desc);

alter table public.watch_history enable row level security;

drop policy if exists "watch_history_owner_all" on public.watch_history;
create policy "watch_history_owner_all"
  on public.watch_history for all
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- -----------------------------------------------------------------------------
-- 4. public.episode_ratings
-- -----------------------------------------------------------------------------
create table if not exists public.episode_ratings (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  anime_id integer not null,
  episode_number integer not null,
  score smallint not null check (score >= 1 and score <= 10),
  created_at timestamptz not null default now(),
  unique (user_id, anime_id, episode_number)
);

create index if not exists episode_ratings_user_anime_idx
  on public.episode_ratings (user_id, anime_id, episode_number);

alter table public.episode_ratings enable row level security;

drop policy if exists "episode_ratings_owner_all" on public.episode_ratings;
create policy "episode_ratings_owner_all"
  on public.episode_ratings for all
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- -----------------------------------------------------------------------------
-- 5. public.user_settings (stores `nsfw_enabled` and OAuth `sync_tokens`)
-- -----------------------------------------------------------------------------
create table if not exists public.user_settings (
  user_id uuid not null references auth.users (id) on delete cascade,
  key text not null,
  value jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, key)
);

alter table public.user_settings enable row level security;

drop policy if exists "user_settings_owner_all" on public.user_settings;
create policy "user_settings_owner_all"
  on public.user_settings for all
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- -----------------------------------------------------------------------------
-- 6. public.notifications
-- -----------------------------------------------------------------------------
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  type text not null default 'info',
  message text not null,
  anime_id integer,
  read boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists notifications_user_created_idx
  on public.notifications (user_id, created_at desc);

create unique index if not exists notifications_new_episode_dedupe_uidx
  on public.notifications (user_id, type, anime_id, message)
  where type = 'new_episode';

alter table public.notifications enable row level security;

drop policy if exists "notifications_owner_all" on public.notifications;
create policy "notifications_owner_all"
  on public.notifications for all
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- -----------------------------------------------------------------------------
-- 7. public.user_avatars (owner-only pointer to private uploaded avatar)
-- -----------------------------------------------------------------------------
create table if not exists public.user_avatars (
  user_id uuid primary key references auth.users (id) on delete cascade,
  storage_path text not null,
  updated_at timestamptz not null default now()
);

alter table public.user_avatars enable row level security;

drop policy if exists "user_avatars_owner_all" on public.user_avatars;
create policy "user_avatars_owner_all"
  on public.user_avatars for all
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- -----------------------------------------------------------------------------
-- 8. RPC Functions
-- -----------------------------------------------------------------------------

-- 8a. Check username availability during signup (`Auth.tsx`)
create or replace function public.check_username_available(username text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  normalized text := lower(trim(coalesce(username, '')));
begin
  if length(normalized) < 3 or length(normalized) > 20 then
    return false;
  end if;
  if normalized !~ '^[a-z0-9_]+$' then
    return false;
  end if;
  return not exists (
    select 1 from public.profiles p where lower(p.username) = normalized
  );
end;
$$;

grant execute on function public.check_username_available(text) to anon, authenticated;

-- 8b. Check whether signed-in user is admin (`AuthProvider.tsx`)
create or replace function public.is_admin()
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select coalesce(
    (select p.is_admin from public.profiles p where p.id = auth.uid()),
    false
  );
$$;

grant execute on function public.is_admin() to authenticated;

-- 8c. Self-service account deletion (`Settings.tsx`)
create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then
    raise exception 'Authentication required';
  end if;

  delete from public.user_avatars where user_id = uid;
  delete from public.notifications where user_id = uid;
  delete from public.user_settings where user_id = uid;
  delete from public.episode_ratings where user_id = uid;
  delete from public.watch_history where user_id = uid;
  delete from public.bookmarks where user_id = uid;
  delete from public.profiles where id = uid;
  delete from auth.users where id = uid;
end;
$$;

grant execute on function public.delete_my_account() to authenticated;

-- -----------------------------------------------------------------------------
-- 9. Storage Buckets & RLS Policies
-- -----------------------------------------------------------------------------

-- Private bucket for user-uploaded custom avatars (`src/lib/userAvatars.ts`)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'User Avatars',
  'User Avatars',
  false,
  2097152,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do nothing;

-- Public bucket for preset avatars (`src/lib/avatars.ts`)
insert into storage.buckets (id, name, public)
values ('Anixen Avatars', 'Anixen Avatars', true)
on conflict (id) do nothing;

-- Private User Avatars: owner can read/upload/update/delete only under `<uid>/`
drop policy if exists "user_avatars_bucket_select_own" on storage.objects;
create policy "user_avatars_bucket_select_own"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'User Avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "user_avatars_bucket_insert_own" on storage.objects;
create policy "user_avatars_bucket_insert_own"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'User Avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "user_avatars_bucket_update_own" on storage.objects;
create policy "user_avatars_bucket_update_own"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'User Avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "user_avatars_bucket_delete_own" on storage.objects;
create policy "user_avatars_bucket_delete_own"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'User Avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- Public Preset Avatars: anyone can view files in `Anixen Avatars`
drop policy if exists "preset_avatars_bucket_select_public" on storage.objects;
create policy "preset_avatars_bucket_select_public"
  on storage.objects for select
  using (bucket_id = 'Anixen Avatars');

