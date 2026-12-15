-- Boucle d'apprentissage : retours libres, micro-sondages et compteurs d'entonnoir.
-- Aucun identifiant de personne : ni carnet, ni e-mail, ni adresse IP. Purge à 12 mois.

create table if not exists feedback (
  id         uuid primary key default gen_random_uuid(),
  kind       text not null check (kind in ('praise', 'problem', 'idea', 'survey')),
  survey_id  text,                 -- ex. 'delivered-time-saved'
  rating     text,                 -- réponse à choix du micro-sondage
  message    text,                 -- texte libre, 1000 caractères maximum
  page       text,                 -- chemin sans identifiant, ex. '/run/:id'
  stage      text,                 -- statut du lancement au moment de l'avis
  created_at timestamptz not null default now()
);
create index if not exists feedback_created_idx on feedback(created_at desc);

create table if not exists events (
  name  text not null,             -- ex. 'run_started', 'draft_ready', 'approved'
  day   date not null default current_date,
  count int  not null default 0,
  primary key (name, day)
);

alter table feedback enable row level security;
alter table events enable row level security;

create or replace function bump_event(p_name text) returns int language plpgsql security definer as $$
declare n int;
begin
  insert into events(name, day, count) values (p_name, current_date, 1)
  on conflict (name, day) do update set count = events.count + 1
  returning count into n;
  return n;
end $$;

-- La purge nocturne efface aussi les retours de plus de 12 mois et les compteurs de plus de 400 jours.
create or replace function purge_expired(p_retention_days int) returns jsonb language plpgsql security definer as $$
declare r int; c int; u int; f int; e int;
begin
  delete from runs where expires_at < now(); get diagnostics r = row_count;
  delete from carnets where last_activity < now() - make_interval(days => p_retention_days); get diagnostics c = row_count;
  delete from usage where day < current_date - 7; get diagnostics u = row_count;
  delete from feedback where created_at < now() - interval '12 months'; get diagnostics f = row_count;
  delete from events where day < current_date - 400; get diagnostics e = row_count;
  return jsonb_build_object('runs', r, 'carnets', c, 'usage', u, 'feedback', f, 'events', e);
end $$;
