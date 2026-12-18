-- Layer 05 (GOLD): Decision-ready KPI views + J+7 storage purge guard

create or replace view public.gold_kpi_quality as
select
  count(*) as total_claims_checked,
  count(*) filter (where claim_supported and url_reachable) as verified_claims,
  round(
    100.0 * count(*) filter (where not (claim_supported and url_reachable))
    / nullif(count(*), 0), 2
  ) as unsourced_rate_pct,
  count(*) filter (where human_approved is not null) as human_reviewed_claims,
  round(
    100.0 * count(*) filter (where human_approved = true)
    / nullif(count(*) filter (where human_approved is not null), 0), 2
  ) as human_approval_rate_pct
from public.silver_verified_claims;

create or replace view public.gold_kpi_funnel as
select
  day,
  sum(count) filter (where name = 'run_started') as runs_started,
  sum(count) filter (where name = 'angles_ready') as angles_ready,
  sum(count) filter (where name = 'draft_ready') as drafts_ready,
  sum(count) filter (where name = 'approved') as approved_posts,
  sum(count) filter (where name = 'published') as published_posts,
  coalesce(sum(count) filter (where name = 'approved'), 0) * 160 as estimated_minutes_saved
from public.events
group by day
order by day desc;

create or replace view public.gold_kpi_market_intelligence as
select
  profile_key,
  category,
  count(*) as competitor_posts_count,
  round(avg(engagement_score), 2) as avg_engagement_score,
  max(classified_at) as latest_signal_at
from public.silver_competitor_signals
group by profile_key, category
order by avg_engagement_score desc;

create or replace function public.purge_expired(p_retention_days int) returns jsonb
language plpgsql security definer as $$
declare r int; c int; u int; f int; e int; a int;
begin
  delete from public.assets where created_at < now() - interval '7 days'; get diagnostics a = row_count;
  delete from public.runs where expires_at < now(); get diagnostics r = row_count;
  delete from public.carnets where last_activity < now() - make_interval(days => p_retention_days); get diagnostics c = row_count;
  delete from public.usage where day < current_date - 7; get diagnostics u = row_count;
  delete from public.feedback where created_at < now() - interval '12 months'; get diagnostics f = row_count;
  delete from public.events where day < current_date - 400; get diagnostics e = row_count;
  return jsonb_build_object('assets_j7', a, 'runs', r, 'carnets', c, 'usage', u, 'feedback', f, 'events', e);
end $$;

-- Explicit server-only grants (keeps anon/authenticated locked down while service_role accesses all layers)
grant usage on schema public to service_role;
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
grant execute on all functions in schema public to service_role;
