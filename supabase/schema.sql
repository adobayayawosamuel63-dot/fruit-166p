-- ============================================================
--  Fruit — schéma Supabase (Postgres + RLS)
--  À coller dans Supabase > SQL Editor > New query > Run
-- ============================================================

create extension if not exists pgcrypto;

-- ---------- Profils ----------
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null default '',
  email text,
  role text not null default 'user' check (role in ('admin', 'user')),
  created_at timestamptz not null default now()
);

-- Migration pour les bases déjà créées avant l'ajout de l'email.
alter table public.profiles add column if not exists email text;

alter table public.profiles enable row level security;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin');
$$;

-- Le tout premier inscrit devient administrateur.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  first_user boolean;
begin
  select not exists (select 1 from public.profiles) into first_user;
  insert into public.profiles (id, full_name, email, role)
  values (
    new.id,
    coalesce(nullif(new.raw_user_meta_data ->> 'full_name', ''), split_part(new.email, '@', 1)),
    new.email,
    case when first_user then 'admin' else 'user' end
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Complète l'email des profils créés avant l'ajout de la colonne.
update public.profiles p
set email = u.email
from auth.users u
where p.id = u.id and p.email is null;

create or replace function public.protect_profile_role()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.role is distinct from old.role then
    -- Anti-verrouillage : personne ne peut retirer son propre rôle.
    if new.id = auth.uid() then
      raise exception 'Vous ne pouvez pas modifier votre propre rôle.';
    end if;
    -- Seul un administrateur déjà en place peut promouvoir / rétrograder.
    if not public.is_admin() then
      raise exception 'Seul un administrateur peut changer les rôles.';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists protect_profile_role on public.profiles;
create trigger protect_profile_role
  before update on public.profiles
  for each row execute function public.protect_profile_role();

drop policy if exists "profiles_select" on public.profiles;
create policy "profiles_select" on public.profiles
  for select to authenticated using (true);

drop policy if exists "profiles_insert_self" on public.profiles;
create policy "profiles_insert_self" on public.profiles
  for insert to authenticated with check (id = auth.uid());

drop policy if exists "profiles_update_self" on public.profiles;
create policy "profiles_update_self" on public.profiles
  for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

-- Un administrateur peut modifier les autres profils (promotion / rétrogradation).
-- Le trigger protect_profile_role empêche tout changement de rôle par un non-admin
-- et tout changement de son propre rôle, y compris pour un admin.
drop policy if exists "profiles_admin_update" on public.profiles;
create policy "profiles_admin_update" on public.profiles
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

-- ---------- Types d'événements ----------
create table if not exists public.event_types (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  created_at timestamptz not null default now()
);

alter table public.event_types enable row level security;

insert into public.event_types (name)
values ('M''anam'), ('Fête')
on conflict (name) do nothing;

drop policy if exists "event_types_select" on public.event_types;
create policy "event_types_select" on public.event_types
  for select to authenticated using (true);

drop policy if exists "event_types_admin_write" on public.event_types;
create policy "event_types_admin_write" on public.event_types
  for insert to authenticated with check (public.is_admin());

drop policy if exists "event_types_admin_delete" on public.event_types;
create policy "event_types_admin_delete" on public.event_types
  for delete to authenticated using (public.is_admin());

-- ---------- Fruits ----------
create table if not exists public.fruits (
  id uuid primary key default gen_random_uuid(),
  vrai_nom text not null,
  nom_symbolique text not null,
  genre text not null check (genre in ('Homme', 'Femme')),
  parrain_nom text not null default '',
  date_rencontre date not null default current_date,
  heure_rencontre time not null default '00:00',
  owner_id uuid references public.profiles (id) on delete set null default auth.uid(),
  owner_nom text not null default '',
  niveau smallint not null default 1 check (niveau between 1 and 5),
  fiche_remplie boolean not null default false,
  gs_rempli boolean not null default false,
  fiche_info_validee boolean not null default false,
  created_at timestamptz not null default now()
);

-- Migration pour les bases déjà créées avant l'ajout de la date de rencontre.
alter table public.fruits add column if not exists date_rencontre date not null default current_date;
alter table public.fruits add column if not exists heure_rencontre time not null default '00:00';

alter table public.fruits enable row level security;

drop policy if exists "fruits_select" on public.fruits;
create policy "fruits_select" on public.fruits
  for select to authenticated using (true);

drop policy if exists "fruits_insert" on public.fruits;
create policy "fruits_insert" on public.fruits
  for insert to authenticated with check (owner_id = auth.uid());

drop policy if exists "fruits_update" on public.fruits;
create policy "fruits_update" on public.fruits
  for update to authenticated using (true) with check (true);

drop policy if exists "fruits_delete_admin" on public.fruits;
create policy "fruits_delete_admin" on public.fruits
  for delete to authenticated using (public.is_admin());

-- ---------- Rendez-vous ----------
create table if not exists public.rdvs (
  id uuid primary key default gen_random_uuid(),
  fruit_id uuid not null references public.fruits (id) on delete cascade,
  numero_rdv smallint not null default 1,
  date_rdv date not null,
  heure_rdv time not null,
  lieu text not null default '',
  type_evenement text not null default '',
  est_confirme boolean not null default false,
  statut_presence text not null default 'À venir'
    check (statut_presence in ('À venir', 'Réalisé', 'Raté')),
  note text,
  created_at timestamptz not null default now()
);

-- Migration pour les bases déjà créées avant l'ajout du motif de RDV raté.
alter table public.rdvs add column if not exists note text;

create index if not exists rdvs_fruit_id_idx on public.rdvs (fruit_id);

alter table public.rdvs enable row level security;

drop policy if exists "rdvs_select" on public.rdvs;
create policy "rdvs_select" on public.rdvs
  for select to authenticated using (true);

drop policy if exists "rdvs_insert" on public.rdvs;
create policy "rdvs_insert" on public.rdvs
  for insert to authenticated with check (true);

drop policy if exists "rdvs_update" on public.rdvs;
create policy "rdvs_update" on public.rdvs
  for update to authenticated using (true) with check (true);
