-- Layer 01: Operational Core (carnets, runs, seen_urls, approved, assets, publications, usage)
-- Executed first by scripts/db/migrate.py. All tables keep RLS enabled (service role only).

create extension if not exists pgcrypto;

create table if not exists public.carnets (
  profile_key   text primary key,
  startup_name  text not null,
  profile       jsonb not null,
  query         text,
  watch_active  boolean not null default false,
  schedule_days int[]  not null default '{1,4}',
  schedule_time text   not null default '09:00',
  timezone      text   not null default 'Europe/Paris',
  last_slot_key text,
  linkedin      jsonb,
  created_at    timestamptz not null default now(),
  last_activity timestamptz not null default now()
);

create table if not exists public.runs (
  id          uuid primary key default gen_random_uuid(),
  profile_key text not null references public.carnets(profile_key) on delete cascade,
  trigger     text not null default 'manual',
  status      text not null default 'running',
  state       jsonb not null default '{}'::jsonb,
  slot_key    text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  expires_at  timestamptz not null default now() + interval '30 days'
);
create index if not exists runs_profile_idx on public.runs(profile_key, created_at desc);
create unique index if not exists runs_slot_unique on public.runs(slot_key) where slot_key is not null;

create table if not exists public.seen_urls (
  profile_key text not null references public.carnets(profile_key) on delete cascade,
  url         text not null,
  first_seen  timestamptz not null default now(),
  primary key (profile_key, url)
);

create table if not exists public.approved (
  id          uuid primary key default gen_random_uuid(),
  profile_key text not null references public.carnets(profile_key) on delete cascade,
  run_id      uuid not null references public.runs(id) on delete cascade,
  entry       jsonb not null,
  approved_at timestamptz not null default now(),
  unique (run_id)
);

create table if not exists public.assets (
  id         uuid primary key default gen_random_uuid(),
  run_id     uuid not null references public.runs(id) on delete cascade,
  kind       text not null,
  mime       text not null,
  filename   text not null,
  data_b64   text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.publications (
  run_id       uuid not null references public.runs(id) on delete cascade,
  version      text not null,
  post_id      text,
  published_at timestamptz not null default now(),
  primary key (run_id, version)
);

create table if not exists public.usage (
  scope text not null,
  day   date not null default current_date,
  count int  not null default 0,
  primary key (scope, day)
);

alter table public.carnets enable row level security;
alter table public.runs enable row level security;
alter table public.seen_urls enable row level security;
alter table public.approved enable row level security;
alter table public.assets enable row level security;
alter table public.publications enable row level security;
alter table public.usage enable row level security;

create or replace function public.bump_usage(p_scope text) returns int language plpgsql security definer as $$
declare n int;
begin
  insert into public.usage(scope, day, count) values (p_scope, current_date, 1)
  on conflict (scope, day) do update set count = public.usage.count + 1
  returning count into n;
  return n;
end $$;


-- Layer 02: Authentication Profiles, Feedback, and Funnel Events

create table if not exists public.feedback (
  id         uuid primary key default gen_random_uuid(),
  kind       text not null check (kind in ('praise', 'problem', 'idea', 'survey')),
  survey_id  text,
  rating     text,
  message    text,
  page       text,
  stage      text,
  created_at timestamptz not null default now()
);
create index if not exists feedback_created_idx on public.feedback(created_at desc);

create table if not exists public.events (
  name  text not null,
  day   date not null default current_date,
  count int  not null default 0,
  primary key (name, day)
);

create table if not exists public.welcome_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade default auth.uid(),
  profile jsonb not null check (jsonb_typeof(profile) = 'object' and octet_length(profile::text) <= 220000),
  updated_at timestamptz not null default now()
);

create table if not exists public.welcome_suggestion_usage (
  user_id uuid primary key references auth.users(id) on delete cascade,
  day date not null,
  calls integer not null check (calls between 1 and 8)
);

alter table public.feedback enable row level security;
alter table public.events enable row level security;
alter table public.welcome_profiles enable row level security;
alter table public.welcome_suggestion_usage enable row level security;

revoke all on public.welcome_profiles from anon, authenticated;
grant select, insert, update, delete on public.welcome_profiles to authenticated;
drop policy if exists welcome_read_own on public.welcome_profiles;
drop policy if exists welcome_insert_own on public.welcome_profiles;
drop policy if exists welcome_update_own on public.welcome_profiles;
drop policy if exists welcome_delete_own on public.welcome_profiles;
create policy welcome_read_own on public.welcome_profiles for select to authenticated using ((select auth.uid()) = user_id);
create policy welcome_insert_own on public.welcome_profiles for insert to authenticated with check ((select auth.uid()) = user_id);
create policy welcome_update_own on public.welcome_profiles for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy welcome_delete_own on public.welcome_profiles for delete to authenticated using ((select auth.uid()) = user_id);

revoke all on public.welcome_suggestion_usage from anon, authenticated;

create or replace function public.bump_event(p_name text) returns int language plpgsql security definer as $$
declare n int;
begin
  insert into public.events(name, day, count) values (p_name, current_date, 1)
  on conflict (name, day) do update set count = public.events.count + 1
  returning count into n;
  return n;
end $$;

create or replace function public.claim_welcome_suggestion() returns boolean
language plpgsql security definer set search_path = '' as $$
declare actor uuid := auth.uid(); today date := (now() at time zone 'UTC')::date; counted integer;
begin
  if actor is null then return false; end if;
  insert into public.welcome_suggestion_usage as usage (user_id, day, calls) values (actor, today, 1)
  on conflict (user_id) do update set day = today, calls = case when usage.day = today then usage.calls + 1 else 1 end
  where usage.day <> today or usage.calls < 8
  returning calls into counted;
  return counted is not null;
end;
$$;
revoke all on function public.claim_welcome_suggestion() from public, anon, authenticated;
grant execute on function public.claim_welcome_suggestion() to authenticated;
