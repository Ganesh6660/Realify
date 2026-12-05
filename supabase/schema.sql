-- Realify database. Paste this whole file into Supabase → SQL Editor → Run.
-- Safe to run again: it only creates what is missing.

-- One row per game. The image order and position live here, on the server,
-- so players can't see answers or skip ahead.
create table if not exists public.runs (
  id           uuid primary key default gen_random_uuid(),
  nickname     text not null,
  nickname_key text not null,
  order_ids    text[] not null,
  position     integer not null default 0,
  streak       integer not null default 0,
  deadline     timestamptz not null,
  status       text not null default 'playing' check (status in ('playing', 'wrong', 'timeout', 'win')),
  created_at   timestamptz not null default now(),
  ended_at     timestamptz
);
create index if not exists runs_created_at_idx on public.runs (created_at);
-- Time spent on correctly answered images (ms). Added later, so also added to existing tables.
alter table public.runs add column if not exists elapsed_ms integer not null default 0;

-- Best streak per nickname. The leaderboard is the top 10 of this table.
create table if not exists public.scores (
  id           bigint generated always as identity primary key,
  nickname_key text not null unique,
  nickname     text not null,
  best         integer not null check (best > 0),
  achieved_at  timestamptz not null default now()
);
-- Total answer time of that best run (ms). Same streak: the faster run ranks higher.
-- Null for scores saved before times were recorded; those rank after timed ones.
alter table public.scores add column if not exists best_ms integer;
drop index if exists public.scores_rank_idx;
create index if not exists scores_rank_time_idx on public.scores (best desc, best_ms asc nulls last, achieved_at asc);

-- Keeps only the best run for each nickname, atomically: a higher streak,
-- or the same streak in less time.
drop function if exists public.submit_score(text, text, integer);
create or replace function public.submit_score(p_key text, p_name text, p_streak integer, p_ms integer)
returns void
language sql
security definer
set search_path = public
as $$
  insert into public.scores (nickname_key, nickname, best, best_ms, achieved_at)
  values (p_key, p_name, p_streak, p_ms, now())
  on conflict (nickname_key) do update
    set best = excluded.best, best_ms = excluded.best_ms, nickname = excluded.nickname, achieved_at = excluded.achieved_at
    where public.scores.best < excluded.best
       or (public.scores.best = excluded.best and coalesce(public.scores.best_ms, 2147483647) > excluded.best_ms);
$$;

-- The game pictures and their answers. Filled by `npm run images:upload`, which
-- also puts the picture files in the private storage bucket "game-images".
-- Keeping them here (not in Git) means the answers never appear in the repository.
create table if not exists public.images (
  id         text primary key check (id ~ '^[0-9a-f]{16}$'),
  label      text not null check (label in ('ai', 'real')),
  w          integer not null check (w > 0),
  h          integer not null check (h > 0),
  created_at timestamptz not null default now()
);

-- Nicknames the admin has blocked. name_key is the name lowercased with spaces,
-- dots, dashes and underscores removed, so "L.u c-ky" matches "lucky".
create table if not exists public.blocked_names (
  name_key   text primary key,
  nickname   text not null,
  created_at timestamptz not null default now()
);

-- For the admin dashboard: how often each picture was shown and answered right.
-- A finished run got its first `streak` pictures right; on 'wrong' or 'timeout'
-- the next picture is the one it missed. Unfinished runs are ignored.
create or replace function public.image_stats()
returns table (image_id text, shown bigint, correct bigint)
language sql
stable
security definer
set search_path = public
as $$
  select o.id, count(*), count(*) filter (where o.n <= r.streak)
  from public.runs r
  cross join lateral unnest(r.order_ids) with ordinality as o(id, n)
  where r.status <> 'playing'
    and o.n <= r.streak + case when r.status in ('wrong', 'timeout') then 1 else 0 end
  group by o.id;
$$;

-- For the admin dashboard: games and players today / last 7 days / all time
-- (days in India time), score milestones and games per day for the last 14 days.
create or replace function public.admin_stats()
returns json
language sql
stable
security definer
set search_path = public
as $$
  with t as (select (now() at time zone 'Asia/Kolkata')::date as d),
  r as (
    select nickname_key, streak, status, (created_at at time zone 'Asia/Kolkata')::date as day
    from public.runs
  )
  select json_build_object(
    'gamesToday',   count(r.nickname_key) filter (where r.day = t.d),
    'gamesWeek',    count(r.nickname_key) filter (where r.day > t.d - 7),
    'gamesAll',     count(r.nickname_key),
    'playersToday', count(distinct r.nickname_key) filter (where r.day = t.d),
    'playersWeek',  count(distinct r.nickname_key) filter (where r.day > t.d - 7),
    'playersAll',   count(distinct r.nickname_key),
    'avgStreak',    round(avg(r.streak) filter (where r.status <> 'playing'), 1),
    'reached5',     count(distinct r.nickname_key) filter (where r.streak >= 5),
    'reached10',    count(distinct r.nickname_key) filter (where r.streak >= 10),
    'perfect',      count(distinct r.nickname_key) filter (where r.status = 'win'),
    'perDay', (
      select json_agg(json_build_object('day', g.day, 'games', (select count(*) from r r2 where r2.day = g.day)) order by g.day)
      from (select (t.d - k) as day from generate_series(0, 13) k) g
    )
  )
  from t left join r on true
  group by t.d;
$$;

-- Lock everything down: only the server (service_role key) may read or write.
alter table public.runs enable row level security;
alter table public.scores enable row level security;
alter table public.images enable row level security;
alter table public.blocked_names enable row level security;
revoke all on public.runs, public.scores, public.images, public.blocked_names from anon, authenticated;
-- Newer Supabase projects don't grant table access to the API roles by default.
grant select, insert, update, delete on public.runs, public.scores, public.images, public.blocked_names to service_role;
revoke execute on function public.submit_score(text, text, integer, integer) from public, anon, authenticated;
grant execute on function public.submit_score(text, text, integer, integer) to service_role;
revoke execute on function public.image_stats() from public, anon, authenticated;
revoke execute on function public.admin_stats() from public, anon, authenticated;
grant execute on function public.image_stats() to service_role;
grant execute on function public.admin_stats() to service_role;
