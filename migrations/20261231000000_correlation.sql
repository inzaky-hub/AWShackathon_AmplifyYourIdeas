-- Sira : sources -> preuves -> compétences
create table public.evidence (
  id          uuid primary key default gen_random_uuid(),
  owner_id    text not null default auth.uid() references auth."user"(id) on delete cascade,
  source      text not null check (source in ('note','project','github','linkedin','credly','cv','learning')),
  kind        text not null check (kind in ('practice','certification','declared','learning')),
  title       text not null,
  body        text not null default '',
  url         text,
  happened_on date,
  unique (id, owner_id)
);
create table public.skill (
  id       uuid primary key default gen_random_uuid(),
  owner_id text not null default auth.uid() references auth."user"(id) on delete cascade,
  name     text not null,
  aliases  text[] not null default '{}',
  unique (owner_id, name),
  unique (id, owner_id)
);
create table public.evidence_skill (
  evidence_id uuid not null,
  skill_id    uuid not null,
  owner_id    text not null default auth.uid(),
  quote       text not null,
  status      text not null default 'proposed' check (status in ('proposed','confirmed','rejected')),
  primary key (evidence_id, skill_id),
  foreign key (evidence_id, owner_id) references public.evidence (id, owner_id) on delete cascade,
  foreign key (skill_id, owner_id) references public.skill (id, owner_id) on delete cascade
);
create index on public.evidence (owner_id);
create index on public.evidence_skill (skill_id);

do $$
declare t text;
begin
  foreach t in array array['evidence','skill','evidence_skill'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('create policy own_select on public.%I for select to authenticated using (owner_id = (select auth.uid()))', t);
    execute format('create policy own_insert on public.%I for insert to authenticated with check (owner_id = (select auth.uid()))', t);
    execute format('create policy own_update on public.%I for update to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()))', t);
    execute format('create policy own_delete on public.%I for delete to authenticated using (owner_id = (select auth.uid()))', t);
  end loop;
end $$;
