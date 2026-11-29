-- Execute uma vez no SQL Editor do projeto Supabase.
-- Crie os usuários em Authentication e associe cada ID a um perfil abaixo.
create schema if not exists private;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 120),
  role text not null check (role in ('gestor','coordenacao','professor')),
  professor_id text,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.school_state (
  id text primary key check (id = 'main'),
  payload jsonb not null,
  revision bigint not null default 1 check (revision > 0),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
alter table public.school_state enable row level security;

create or replace function private.is_active_school_user()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.active)
$$;

create or replace function private.can_edit_school()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.active and p.role in ('gestor','coordenacao'))
$$;

revoke all on schema private from public, anon;
grant usage on schema private to authenticated;
grant execute on function private.is_active_school_user() to authenticated;
grant execute on function private.can_edit_school() to authenticated;

revoke all on public.profiles, public.school_state from anon, authenticated;
grant select on public.profiles to authenticated;
grant select, insert, update on public.school_state to authenticated;

drop policy if exists "school members read their own profile" on public.profiles;
create policy "school members read their own profile" on public.profiles
  for select to authenticated using (id = (select auth.uid()) and active);

drop policy if exists "active school members read shared state" on public.school_state;
create policy "active school members read shared state" on public.school_state
  for select to authenticated using (private.is_active_school_user());

drop policy if exists "managers initialize shared state" on public.school_state;
create policy "managers initialize shared state" on public.school_state
  for insert to authenticated with check (private.can_edit_school());

drop policy if exists "managers update shared state" on public.school_state;
create policy "managers update shared state" on public.school_state
  for update to authenticated using (private.can_edit_school()) with check (private.can_edit_school());

-- Conteúdo inicial de demonstração: um usuário gestor autorizado cria a linha
-- ao entrar pela primeira vez. Cadastros e horários podem ser importados depois.
