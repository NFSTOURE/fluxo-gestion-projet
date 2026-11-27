-- =====================================================================
-- Fluxo : création de comptes admin et suppression de comptes
-- À exécuter APRÈS supabase.sql et supabase-projets.sql.
-- Le script peut être relancé sans risque.
-- =====================================================================

-- 1. Table des secrets, invisible depuis le site ----------------------
create table if not exists public.app_secrets (
  key text primary key,
  value text not null
);
alter table public.app_secrets enable row level security;  -- aucune règle = aucun accès
revoke all on public.app_secrets from anon, authenticated;

-- ⚠️ Choisis TON code administrateur et exécute cette ligne séparément
--    (ne l'écris jamais dans un fichier publié sur GitHub) :
-- insert into public.app_secrets (key, value) values ('admin_code', 'ton-code-secret')
-- on conflict (key) do update set value = excluded.value;

-- 2. Inscription : rôle admin seulement avec le bon code --------------
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  given_code text := nullif(new.raw_user_meta_data->>'admin_code', '');
  real_code  text;
  new_role   text := 'member';
begin
  if given_code is not null then
    select value into real_code from public.app_secrets where key = 'admin_code';
    if real_code is null or given_code <> real_code then
      raise exception 'Code administrateur invalide';
    end if;
    new_role := 'admin';
  end if;

  insert into public.profiles (id, email, full_name, plan, role)
  values (
    new.id,
    new.email,
    new.raw_user_meta_data->>'full_name',
    case when new.raw_user_meta_data->>'plan' in ('decouverte','equipe','entreprise')
         then new.raw_user_meta_data->>'plan' else 'decouverte' end,
    new_role
  )
  on conflict (id) do nothing;

  -- Le code ne reste pas stocké dans les métadonnées du compte
  if new.raw_user_meta_data ? 'admin_code' then
    update auth.users set raw_user_meta_data = raw_user_meta_data - 'admin_code' where id = new.id;
  end if;
  return new;
end $$;

-- 3. Suppression d'un compte par un admin -----------------------------
-- Supprime l'utilisateur d'Authentication ; son profil, ses projets et
-- ses tâches partent avec (on delete cascade).
create or replace function public.admin_delete_user(target uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then
    raise exception 'Action réservée aux administrateurs.';
  end if;
  if target = auth.uid() then
    raise exception 'Vous ne pouvez pas supprimer votre propre compte.';
  end if;
  delete from auth.users where id = target;
  if not found then
    raise exception 'Utilisateur introuvable.';
  end if;
end $$;

revoke execute on function public.admin_delete_user(uuid) from public, anon;
grant execute on function public.admin_delete_user(uuid) to authenticated;
