create table public.smartplan_projects (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  slot smallint not null check(slot between 1 and 10),
  unique(owner_id,slot),
  name text not null check(char_length(name) between 1 and 36),
  data jsonb not null check(jsonb_typeof(data)='object' and octet_length(data::text)<=6000000),
  revision uuid not null default gen_random_uuid()
);
alter table public.smartplan_projects enable row level security;
revoke all on public.smartplan_projects from anon, authenticated, public;
grant select,delete,insert(slot,name,data),update(name,data) on public.smartplan_projects to authenticated;
create policy own_projects on public.smartplan_projects for all to authenticated
using (owner_id=(select auth.uid())) with check (owner_id=(select auth.uid()));
create function public.smartplan_revision() returns trigger language plpgsql set search_path='' as $$
begin new.revision := gen_random_uuid(); return new; end;
$$;
create trigger bump_revision before update on public.smartplan_projects
for each row execute function public.smartplan_revision();
