-- Fellowship Filter: public, read-only data.
-- Run once in the Supabase SQL editor of the fellowship-filter project
-- (NOT the Praxium project). Then run seed.sql.
--
-- That project is shared with the African AI Governance Tracker, so every
-- object here is prefixed fellowship_. Don't add unprefixed names.
--
-- Visitors read with the anon (publishable) key. They can SELECT published
-- rows and nothing else. You edit rows in the Table Editor, which uses your
-- dashboard login, not the anon key.

create table if not exists public.fellowship_opportunities (
  id            text primary key,
  name          text not null,
  sponsor       text not null,
  summary       text not null,
  url           text not null,
  tier          smallint check (tier between 1 and 4),          -- null = benefit not stated
  benefit       text not null,
  rules         jsonb not null default '{}'::jsonb,
  cycle         text,
  deadline      date,                                           -- shown only when verified
  amount        text,                                           -- shown only when verified
  verified      boolean not null default false,
  last_verified date,
  checked_on    date,
  source_url    text not null,
  published     boolean not null default true,
  updated_at    timestamptz not null default now(),
  constraint verified_needs_date check (not verified or last_verified is not null),
  constraint https_links check (url like 'https://%' and source_url like 'https://%')
);

create or replace function public.fellowship_touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

drop trigger if exists fellowship_opportunities_touch on public.fellowship_opportunities;
create trigger fellowship_opportunities_touch before update on public.fellowship_opportunities
  for each row execute function public.fellowship_touch_updated_at();

alter table public.fellowship_opportunities enable row level security;
alter table public.fellowship_opportunities force row level security;

-- Read-only for everyone. No insert, update or delete policy exists, so the
-- API refuses all writes from the anon and authenticated roles.
drop policy if exists "public read published" on public.fellowship_opportunities;
create policy "public read published" on public.fellowship_opportunities
  for select to anon, authenticated
  using (published);

revoke all on public.fellowship_opportunities from anon, authenticated;
grant select on public.fellowship_opportunities to anon, authenticated;
