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

-- Best streak per nickname. The leaderboard is the top 10 of this table.
create table if not exists public.scores (
  id           bigint generated always as identity primary key,
  nickname_key text not null unique,
  nickname     text not null,
  best         integer not null check (best > 0),
  achieved_at  timestamptz not null default now()
);
create index if not exists scores_rank_idx on public.scores (best desc, achieved_at asc);

-- Keeps only the best streak for each nickname, atomically.
create or replace function public.submit_score(p_key text, p_name text, p_streak integer)
returns void
language sql
security definer
set search_path = public
as $$
  insert into public.scores (nickname_key, nickname, best, achieved_at)
  values (p_key, p_name, p_streak, now())
  on conflict (nickname_key) do update
    set best = excluded.best, nickname = excluded.nickname, achieved_at = excluded.achieved_at
    where public.scores.best < excluded.best;
$$;

-- Lock everything down: only the server (service_role key) may read or write.
alter table public.runs enable row level security;
alter table public.scores enable row level security;
revoke all on public.runs, public.scores from anon, authenticated;
-- Newer Supabase projects don't grant table access to the API roles by default.
grant select, insert, update, delete on public.runs, public.scores to service_role;
revoke execute on function public.submit_score(text, text, integer) from public, anon, authenticated;
grant execute on function public.submit_score(text, text, integer) to service_role;
