-- Run after 001_schema.sql. Existing data is preserved.
create table if not exists public.mi_meet_sync (
 email text primary key,
 project_id uuid not null references public.mi_projects(id) on delete cascade,
 enabled boolean not null default true,
 since_at timestamptz not null default now(),
 checked_at timestamptz,
 next_page text,
 error text,
 locked_until timestamptz
);
alter table public.mi_meet_sync enable row level security;
revoke all on public.mi_meet_sync from anon, authenticated;
grant all on public.mi_meet_sync to service_role;
