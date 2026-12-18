-- Layer 03 (BRONZE): Raw ingested signals (public B2B company pages + raw eval runs)
-- Zero personal data stored in competitor tables.

create table if not exists public.bronze_competitor_posts (
  id              uuid primary key default gen_random_uuid(),
  profile_key     text not null references public.carnets(profile_key) on delete cascade,
  company_name    text not null,
  company_url     text not null,
  post_url        text not null,
  raw_text        text not null,
  reactions_count int  not null default 0,
  comments_count  int  not null default 0,
  published_at    timestamptz,
  ingested_at     timestamptz not null default now(),
  unique (profile_key, post_url)
);
create index if not exists bronze_comp_profile_idx on public.bronze_competitor_posts(profile_key, ingested_at desc);

create table if not exists public.bronze_eval_runs (
  id                uuid primary key default gen_random_uuid(),
  batch_name        text not null,
  provider          text not null,          -- groq | mistral_eu
  model_name        text not null,
  article_url       text not null,
  target_language   text not null default 'fr',
  detected_language text,
  raw_output        jsonb not null,
  created_at        timestamptz not null default now()
);

alter table public.bronze_competitor_posts enable row level security;
alter table public.bronze_eval_runs enable row level security;
