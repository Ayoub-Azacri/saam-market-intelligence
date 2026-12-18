-- Layer 04b (SILVER): Scheduled notifications, review tokens, and idempotent email logs

alter table public.carnets
  add column if not exists notify_email text;

alter table public.runs
  add column if not exists review_token text,
  add column if not exists notify_stage text not null default 'none',
  add column if not exists next_notify_at timestamptz,
  add column if not exists first_email_at timestamptz,
  add column if not exists opened_at timestamptz,
  add column if not exists closed_at timestamptz,
  add column if not exists post_url text,
  add column if not exists last_error text;

create index if not exists runs_next_notify_idx
  on public.runs(next_notify_at)
  where next_notify_at is not null and notify_stage in ('reminder_1', 'reminder_2', 'close');

create unique index if not exists runs_review_token_idx
  on public.runs(review_token)
  where review_token is not null;

create table if not exists public.email_logs (
  id          uuid primary key default gen_random_uuid(),
  run_id      uuid not null references public.runs(id) on delete cascade,
  kind        text not null check (kind in ('angles_ready', 'reminder_1', 'reminder_2', 'no_news', 'run_failed', 'published', 'publish_failed')),
  recipient   text not null,
  provider_id text,
  error       text,
  sent_at     timestamptz not null default now(),
  unique (run_id, kind)
);

create index if not exists email_logs_run_idx on public.email_logs(run_id, sent_at desc);

alter table public.email_logs enable row level security;
