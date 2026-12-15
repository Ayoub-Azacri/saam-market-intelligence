begin;

create table public.welcome_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade default auth.uid(),
  profile jsonb not null check (jsonb_typeof(profile) = 'object' and octet_length(profile::text) <= 220000),
  updated_at timestamptz not null default now()
);
alter table public.welcome_profiles enable row level security;
revoke all on public.welcome_profiles from anon, authenticated;
grant select, insert, update, delete on public.welcome_profiles to authenticated;
create policy welcome_read_own on public.welcome_profiles for select to authenticated using ((select auth.uid()) = user_id);
create policy welcome_insert_own on public.welcome_profiles for insert to authenticated with check ((select auth.uid()) = user_id);
create policy welcome_update_own on public.welcome_profiles for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy welcome_delete_own on public.welcome_profiles for delete to authenticated using ((select auth.uid()) = user_id);

create table public.welcome_suggestion_usage (
  user_id uuid primary key references auth.users(id) on delete cascade,
  day date not null,
  calls integer not null check (calls between 1 and 8)
);
alter table public.welcome_suggestion_usage enable row level security;
revoke all on public.welcome_suggestion_usage from anon, authenticated;

create function public.claim_welcome_suggestion() returns boolean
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

commit;
