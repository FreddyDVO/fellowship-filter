-- Fellowship Finder: admin page (CSV uploads, edit, remove and restore).
-- Run once in the SQL editor of the shared "fellowship-filter" Supabase
-- project, AFTER schema.sql. Safe to re-run.
--
-- Visitors stay read-only. Only accounts listed in fellowship_admins can
-- read unpublished rows and insert or update rows (the CSV upload on
-- /fellowships/#admin). Nobody can delete through the API: Remove on the admin
-- page sets published = false.

create table if not exists public.fellowship_admins (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  added_at   timestamptz not null default now()
);
alter table public.fellowship_admins enable row level security;
alter table public.fellowship_admins force row level security;
-- No policies and no grants: the API can't read or change this table.
revoke all on public.fellowship_admins from anon, authenticated;

create or replace function public.fellowship_is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.fellowship_admins a where a.user_id = auth.uid());
$$;
revoke all on function public.fellowship_is_admin() from public, anon;
grant execute on function public.fellowship_is_admin() to authenticated;

drop policy if exists "admin read all" on public.fellowship_opportunities;
create policy "admin read all" on public.fellowship_opportunities
  for select to authenticated
  using ((select public.fellowship_is_admin()));

drop policy if exists "admin insert" on public.fellowship_opportunities;
create policy "admin insert" on public.fellowship_opportunities
  for insert to authenticated
  with check ((select public.fellowship_is_admin()));

drop policy if exists "admin update" on public.fellowship_opportunities;
create policy "admin update" on public.fellowship_opportunities
  for update to authenticated
  using ((select public.fellowship_is_admin()))
  with check ((select public.fellowship_is_admin()));

grant insert, update on public.fellowship_opportunities to authenticated;

-- Make yourself the admin. Create the user first in
-- Authentication > Users > Add user (email + password, auto confirm),
-- then replace the email below and run this line.
-- insert into public.fellowship_admins (user_id)
--   select id from auth.users where email = 'YOUR-EMAIL' on conflict do nothing;
