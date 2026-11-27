-- =====================================================================
-- Fluxo : abonnements, projets et tâches
-- À exécuter APRÈS supabase.sql (Supabase > SQL Editor > New query > Run).
-- Le script peut être relancé sans risque.
-- =====================================================================

-- 1. Abonnement sur chaque profil ------------------------------------
alter table public.profiles
  add column if not exists plan text not null default 'decouverte'
  check (plan in ('decouverte','equipe','entreprise'));

-- Le trigger d'inscription enregistre aussi l'offre choisie sur /signup
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, full_name, plan)
  values (
    new.id,
    new.email,
    new.raw_user_meta_data->>'full_name',
    case when new.raw_user_meta_data->>'plan' in ('decouverte','equipe','entreprise')
         then new.raw_user_meta_data->>'plan' else 'decouverte' end
  )
  on conflict (id) do nothing;
  return new;
end $$;

-- Un utilisateur change SON abonnement uniquement via cette fonction
-- (il ne peut pas modifier directement profiles, donc pas son rôle).
create or replace function public.choose_plan(new_plan text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then
    raise exception 'Vous devez être connecté.';
  end if;
  if new_plan not in ('decouverte','equipe','entreprise') then
    raise exception 'Abonnement inconnu : %', new_plan;
  end if;
  update public.profiles set plan = new_plan where id = auth.uid();
end $$;

revoke execute on function public.choose_plan(text) from public, anon;
grant execute on function public.choose_plan(text) to authenticated;

-- 2. Projets -----------------------------------------------------------
create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  description text,
  created_at timestamptz not null default now()
);
create index if not exists projects_owner_idx on public.projects(owner_id);

-- 3. Tâches ------------------------------------------------------------
create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  owner_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 200),
  status text not null default 'a_faire' check (status in ('a_faire','en_cours','termine')),
  due_date date,
  created_at timestamptz not null default now()
);
create index if not exists tasks_project_idx on public.tasks(project_id);
create index if not exists tasks_owner_idx on public.tasks(owner_id);

-- 4. Limite de l'offre Découverte : 3 projets maximum ------------------
create or replace function public.can_create_project() returns boolean
language sql security definer set search_path = public stable
as $$
  select coalesce((
    select case when p.plan = 'decouverte'
                then (select count(*) from public.projects where owner_id = auth.uid()) < 3
                else true end
    from public.profiles p where p.id = auth.uid()
  ), false)
$$;

-- 5. Sécurité (RLS) ----------------------------------------------------
alter table public.projects enable row level security;
alter table public.tasks enable row level security;

drop policy if exists "projets : lecture" on public.projects;
drop policy if exists "projets : création" on public.projects;
drop policy if exists "projets : modification" on public.projects;
drop policy if exists "projets : suppression" on public.projects;

create policy "projets : lecture" on public.projects for select
  using (owner_id = auth.uid() or public.is_admin());
create policy "projets : création" on public.projects for insert
  with check (owner_id = auth.uid() and public.can_create_project());
create policy "projets : modification" on public.projects for update
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "projets : suppression" on public.projects for delete
  using (owner_id = auth.uid());

drop policy if exists "tâches : lecture" on public.tasks;
drop policy if exists "tâches : création" on public.tasks;
drop policy if exists "tâches : modification" on public.tasks;
drop policy if exists "tâches : suppression" on public.tasks;

create policy "tâches : lecture" on public.tasks for select
  using (owner_id = auth.uid() or public.is_admin());
create policy "tâches : création" on public.tasks for insert
  with check (
    owner_id = auth.uid()
    and exists (select 1 from public.projects where id = project_id and owner_id = auth.uid())
  );
create policy "tâches : modification" on public.tasks for update
  using (owner_id = auth.uid())
  with check (
    owner_id = auth.uid()
    and exists (select 1 from public.projects where id = project_id and owner_id = auth.uid())
  );
create policy "tâches : suppression" on public.tasks for delete
  using (owner_id = auth.uid());

-- 6. Droits d'accès pour les utilisateurs connectés --------------------
-- Sur les projets Supabase récents, les tables créées en SQL ne sont pas
-- ouvertes automatiquement à l'API : sans ces lignes, on obtient
-- « permission denied for table ... ». Les règles RLS ci-dessus continuent
-- de filtrer ligne par ligne ce que chacun peut voir ou modifier.
grant usage on schema public to authenticated;

grant select on public.profiles to authenticated;
grant update (role, plan) on public.profiles to authenticated; -- seul l'admin passe la RLS

grant select, insert, update, delete on public.projects to authenticated;
grant select, insert, update, delete on public.tasks to authenticated;

grant execute on function public.is_admin() to authenticated;
grant execute on function public.can_create_project() to authenticated;
grant execute on function public.choose_plan(text) to authenticated;
