-- סולם מילים: optional tables on the shared Supabase project (prefix sulam_, nothing else is touched).
-- The game itself runs on Realtime Broadcast + Presence (channels sulam-room-<CODE>); these tables are only an
-- anonymous registry: no names, no avatars, no IP addresses.
-- Every table: RLS on + explicit grants to anon / authenticated / service_role, in this same migration.

create table if not exists public.sulam_rooms (
  code        text primary key check (code ~ '^[A-HJ-NP-Z]{4}$'),
  settings    jsonb not null default '{}'::jsonb check (pg_column_size(settings) < 2048),
  players     smallint not null default 1 check (players between 0 and 5),
  phase       text not null default 'lobby' check (phase in ('lobby', 'playing', 'results')),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table if not exists public.sulam_daily_results (
  id          bigint generated always as identity primary key,
  day         date not null check (day between date '2026-01-01' and date '2100-01-01'),
  lang        text not null check (lang in ('he', 'en')),
  steps       smallint not null check (steps between 1 and 60),
  par         smallint not null check (par between 1 and 30),
  seconds     integer not null check (seconds between 0 and 86400),
  hints       smallint not null default 0 check (hints between 0 and 30),
  created_at  timestamptz not null default now()
);
create index if not exists sulam_daily_results_day_lang on public.sulam_daily_results (day, lang);

alter table public.sulam_rooms enable row level security;
alter table public.sulam_daily_results enable row level security;

-- rooms: anyone may register / update a room (upsert) and read it; nobody but service_role deletes
drop policy if exists sulam_rooms_select on public.sulam_rooms;
create policy sulam_rooms_select on public.sulam_rooms for select to anon, authenticated using (true);
drop policy if exists sulam_rooms_insert on public.sulam_rooms;
create policy sulam_rooms_insert on public.sulam_rooms for insert to anon, authenticated with check (true);
drop policy if exists sulam_rooms_update on public.sulam_rooms;
create policy sulam_rooms_update on public.sulam_rooms for update to anon, authenticated using (true) with check (true);

-- daily results: insert-only for clients, readable for aggregate stats
drop policy if exists sulam_daily_insert on public.sulam_daily_results;
create policy sulam_daily_insert on public.sulam_daily_results for insert to anon, authenticated with check (true);
drop policy if exists sulam_daily_select on public.sulam_daily_results;
create policy sulam_daily_select on public.sulam_daily_results for select to anon, authenticated using (true);

grant select, insert, update on public.sulam_rooms to anon, authenticated;
grant all on public.sulam_rooms to service_role;
grant select, insert on public.sulam_daily_results to anon, authenticated;
grant all on public.sulam_daily_results to service_role;
grant usage, select on sequence public.sulam_daily_results_id_seq to anon, authenticated, service_role;

-- housekeeping: rooms idle for more than a day are removed (when pg_cron is available)
do $$ begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('sulam-rooms-cleanup', '17 3 * * *', $c$delete from public.sulam_rooms where updated_at < now() - interval '1 day'$c$);
  end if;
end $$;
