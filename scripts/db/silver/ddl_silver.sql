-- Layer 04 (SILVER): Cleaned, verified claims (anti-hallucination) and classified B2B signals

create table if not exists public.silver_verified_claims (
  id                uuid primary key default gen_random_uuid(),
  run_id            uuid references public.runs(id) on delete cascade,
  eval_run_id       uuid references public.bronze_eval_runs(id) on delete cascade,
  claim_text        text not null,
  source_url        text not null,
  source_excerpt    text,
  url_reachable     boolean not null default false,
  claim_supported   boolean not null default false,
  human_approved    boolean,
  rejection_reason  text,
  checked_at        timestamptz not null default now()
);
create index if not exists silver_claims_run_idx on public.silver_verified_claims(run_id);

create table if not exists public.silver_competitor_signals (
  id                uuid primary key default gen_random_uuid(),
  bronze_post_id    uuid not null unique references public.bronze_competitor_posts(id) on delete cascade,
  profile_key       text not null references public.carnets(profile_key) on delete cascade,
  company_name      text not null,
  category          text not null check (category in ('industry_news', 'product_launch', 'thought_leadership', 'case_study', 'hiring', 'other')),
  engagement_score  numeric(10,2) not null default 0,
  recommended_angle text,
  classified_at     timestamptz not null default now()
);
create index if not exists silver_comp_profile_idx on public.silver_competitor_signals(profile_key, engagement_score desc);

alter table public.silver_verified_claims enable row level security;
alter table public.silver_competitor_signals enable row level security;
