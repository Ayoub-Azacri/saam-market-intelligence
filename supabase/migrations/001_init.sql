-- Founder Post Agent : schéma initial. À exécuter dans l'éditeur SQL de Supabase.
-- Toutes les tables sont verrouillées (RLS sans politique) : seul le serveur, avec la clé service role, y accède.

create extension if not exists pgcrypto;

create table if not exists carnets (
  profile_key   text primary key,                 -- 'book-' + SHA-256 du code du carnet (le code n'est jamais stocké)
  startup_name  text not null,
  profile       jsonb not null,
  query         text,
  watch_active  boolean not null default false,   -- veille planifiée active
  schedule_days int[]  not null default '{1,4}',
  schedule_time text   not null default '09:00',
  timezone      text   not null default 'Europe/Paris',
  last_slot_key text,
  linkedin      jsonb,                            -- {sub, name, token (chiffré AES-GCM), expires_at}
  created_at    timestamptz not null default now(),
  last_activity timestamptz not null default now()
);

create table if not exists runs (
  id          uuid primary key default gen_random_uuid(),   -- identifiant aléatoire, non devinable
  profile_key text not null references carnets(profile_key) on delete cascade,
  trigger     text not null default 'manual',
  status      text not null default 'running',
  state       jsonb not null default '{}'::jsonb,
  slot_key    text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  expires_at  timestamptz not null default now() + interval '30 days'
);
create index if not exists runs_profile_idx on runs(profile_key, created_at desc);
create unique index if not exists runs_slot_unique on runs(slot_key) where slot_key is not null;   -- empêche un lancement planifié en double

create table if not exists seen_urls (
  profile_key text not null references carnets(profile_key) on delete cascade,
  url         text not null,
  first_seen  timestamptz not null default now(),
  primary key (profile_key, url)
);

create table if not exists approved (
  id          uuid primary key default gen_random_uuid(),
  profile_key text not null references carnets(profile_key) on delete cascade,
  run_id      uuid not null references runs(id) on delete cascade,
  entry       jsonb not null,
  approved_at timestamptz not null default now(),
  unique (run_id)
);

create table if not exists assets (
  id         uuid primary key default gen_random_uuid(),
  run_id     uuid not null references runs(id) on delete cascade,
  kind       text not null,           -- image | carousel_pdf | document_pdf
  mime       text not null,
  filename   text not null,
  data_b64   text not null,
  created_at timestamptz not null default now()
);

create table if not exists publications (
  run_id       uuid not null references runs(id) on delete cascade,
  version      text not null,
  post_id      text,
  published_at timestamptz not null default now(),
  primary key (run_id, version)       -- garde anti-doublon : une version ne se publie qu'une fois
);

create table if not exists usage (
  scope text not null,                -- 'carnet:<profile_key>' ou 'ip:<hash>'
  day   date not null default current_date,
  count int  not null default 0,
  primary key (scope, day)
);

alter table carnets enable row level security;
alter table runs enable row level security;
alter table seen_urls enable row level security;
alter table approved enable row level security;
alter table assets enable row level security;
alter table publications enable row level security;
alter table usage enable row level security;

-- Compteur atomique d'usage : renvoie le nouveau total du jour.
create or replace function bump_usage(p_scope text) returns int language plpgsql security definer as $$
declare n int;
begin
  insert into usage(scope, day, count) values (p_scope, current_date, 1)
  on conflict (scope, day) do update set count = usage.count + 1
  returning count into n;
  return n;
end $$;

-- Purge : exécutée chaque nuit par /api/cron/purge.
create or replace function purge_expired(p_retention_days int) returns jsonb language plpgsql security definer as $$
declare r int; c int; u int;
begin
  delete from runs where expires_at < now(); get diagnostics r = row_count;
  delete from carnets where last_activity < now() - make_interval(days => p_retention_days); get diagnostics c = row_count;
  delete from usage where day < current_date - 7; get diagnostics u = row_count;
  return jsonb_build_object('runs', r, 'carnets', c, 'usage', u);
end $$;
