-- =====================================================================
-- 0300 | Identidade: perfis (separados de auth.users), solicitações de
-- exclusão, motoboys, data de nascimento privada, termos
-- =====================================================================

-- Dados PRIVADOS da conta. Credenciais e e-mail ficam só no Supabase Auth.
-- id próprio: após anonimização o vínculo com auth.users é removido
-- (auth_user_id → NULL) e o histórico fica com um identificador pseudônimo.
create table public.profiles (
  id                 uuid primary key default gen_random_uuid(),
  auth_user_id       uuid unique references auth.users (id) on delete set null,
  role               public.user_role not null,
  full_name          text not null check (char_length(trim(full_name)) between 2 and 120),
  phone              text check (phone ~ '^\+?[0-9]{10,15}$'),
  phone_verified_at  timestamptz,
  status             public.account_status not null default 'ativo',
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  anonymized_at      timestamptz,
  unique (id, role),
  constraint profiles_phone_required   check (role = 'admin' or anonymized_at is not null or phone is not null),
  constraint profiles_anonymized_clean check (anonymized_at is null or (phone is null and phone_verified_at is null and status in ('exclusao_pendente', 'excluido'))),
  constraint profiles_excluded_is_anon check (status <> 'excluido' or anonymized_at is not null),
  -- Só conta já excluída (anonimizada) pode perder o vínculo com o Auth.
  constraint profiles_auth_link        check (auth_user_id is not null or status = 'excluido')
);
alter table public.profiles enable row level security;

create index profiles_role_status_idx on public.profiles (role, status);

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function private.set_updated_at();

-- Funções de identidade (usadas em RLS) -----------------------------------
-- Perfil do usuário autenticado, somente se ATIVO. Qualquer outro status
-- (suspenso, exclusao_pendente, excluido) perde todo acesso via RLS.
create function private.current_profile_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select id from public.profiles where auth_user_id = (select auth.uid()) and status = 'ativo'
$$;

create function private.current_app_role()
returns public.user_role
language sql
stable
security definer
set search_path = ''
as $$
  select role from public.profiles where auth_user_id = (select auth.uid()) and status = 'ativo'
$$;

create function private.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(private.current_app_role() = 'admin', false)
$$;

create function private.is_active_profile(p_profile_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.profiles where id = p_profile_id and status = 'ativo')
$$;

-- Máquina de estados e campos protegidos (vale para TODOS os papéis) ------
create function private.profiles_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status is distinct from old.status and not (
       (old.status = 'ativo' and new.status in ('suspenso', 'exclusao_pendente'))
    or (old.status = 'suspenso' and new.status in ('ativo', 'exclusao_pendente'))
    or (old.status = 'exclusao_pendente' and new.status = 'excluido')
  ) then
    raise exception 'Transição de conta não permitida: % → %', old.status, new.status using errcode = '23514';
  end if;

  if old.anonymized_at is not null and new.anonymized_at is distinct from old.anonymized_at then
    raise exception 'Anonimização é irreversível' using errcode = '23514';
  end if;

  if old.status = 'excluido' and (
       new.full_name is distinct from old.full_name or new.phone is distinct from old.phone
    or new.role is distinct from old.role
    or (new.auth_user_id is not null and new.auth_user_id is distinct from old.auth_user_id)
  ) then
    raise exception 'Conta excluída não pode ser alterada' using errcode = '23514';
  end if;

  -- Vínculo com o Auth: só pode ser removido, nunca trocado.
  if old.auth_user_id is not null and new.auth_user_id is not null and new.auth_user_id <> old.auth_user_id then
    raise exception 'Vínculo de autenticação não pode ser trocado' using errcode = '23514';
  end if;

  -- Telefone alterado perde a verificação.
  if new.phone is distinct from old.phone then
    new.phone_verified_at := null;
  end if;
  return new;
end;
$$;

create trigger profiles_guard
  before update on public.profiles
  for each row execute function private.profiles_guard();

-- Toda mudança de papel/status é auditada. Motivo via set_config('app.audit_reason', ..., true).
create function private.profiles_audit_changes()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.role is distinct from old.role or new.status is distinct from old.status then
    perform private.audit(
      private.current_profile_id(),
      'profile.account_change',
      'profile',
      new.id::text,
      jsonb_build_object(
        'role',   jsonb_build_object('de', old.role, 'para', new.role),
        'status', jsonb_build_object('de', old.status, 'para', new.status),
        'motivo', nullif(current_setting('app.audit_reason', true), '')
      )
    );
  end if;
  return null;
end;
$$;

create trigger profiles_audit
  after update on public.profiles
  for each row execute function private.profiles_audit_changes();

-- Cadastro: cria o perfil a partir dos metadados do Auth.
-- user_metadata serve SOMENTE aqui, no cadastro. Nunca para autorização.
-- 'admin' nunca vem do cliente. Sem papel nos metadados: nenhum perfil.
create function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_role_text text := new.raw_user_meta_data ->> 'role';
begin
  if v_role_text is null then
    return new;
  end if;
  if v_role_text not in ('motoboy', 'lojista') then
    raise exception 'Papel de cadastro inválido' using errcode = '22023';
  end if;

  insert into public.profiles (auth_user_id, role, full_name, phone)
  values (
    new.id,
    v_role_text::public.user_role,
    new.raw_user_meta_data ->> 'full_name',
    new.raw_user_meta_data ->> 'phone'
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

-- Solicitações de exclusão (criada aqui porque as regras de acesso de
-- cobrança e visibilidade dependem dela). Fluxo completo em 1100_lifecycle.
create table public.account_deletion_requests (
  id                  uuid primary key default gen_random_uuid(),
  profile_id          uuid not null references public.profiles (id) on delete restrict,
  stage               public.deletion_stage not null,
  requested_at        timestamptz not null default now(),
  access_revoked_at   timestamptz,
  auth_banned_at      timestamptz,
  db_anonymized_at    timestamptz,
  storage_cleaned_at  timestamptz,
  auth_deleted_at     timestamptz,
  completed_at        timestamptz,
  attempts            integer not null default 0 check (attempts >= 0),
  next_attempt_at     timestamptz,
  last_error          text,
  check ((stage = 'concluida') = (completed_at is not null))
);
alter table public.account_deletion_requests enable row level security;

create unique index account_deletion_one_open
  on public.account_deletion_requests (profile_id) where completed_at is null;
create index account_deletion_profile_idx on public.account_deletion_requests (profile_id);
create index account_deletion_retry_idx
  on public.account_deletion_requests (next_attempt_at) where completed_at is null;

create function private.has_open_deletion_request(p_profile_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.account_deletion_requests
    where profile_id = p_profile_id and completed_at is null
  )
$$;

-- Perfil profissional do motoboy. Lido por lojistas SOMENTE via RPCs pagas.
-- Sem endereço residencial; sem idade armazenada (ver courier_private).
create table public.courier_profiles (
  user_id                  uuid primary key,
  role                     public.user_role not null default 'motoboy' check (role = 'motoboy'),
  display_name             text not null check (char_length(trim(display_name)) between 2 and 80),
  photo_path               text,
  skills                   text[] not null default '{}' check (cardinality(skills) <= 20),
  state                    text not null check (state ~ '^[A-Z]{2}$'),
  city                     text not null check (char_length(trim(city)) between 2 and 80),
  neighborhood             text not null check (char_length(trim(neighborhood)) between 2 and 80),
  city_key                 text generated always as (private.normalize_text(city)) stored,
  neighborhood_key         text generated always as (private.normalize_text(neighborhood)) stored,
  is_available             boolean not null default false,
  availability_changed_at  timestamptz not null default now(),
  show_phone               boolean not null default false,
  show_whatsapp            boolean not null default false,
  created_at               timestamptz not null default now(),
  updated_at               timestamptz not null default now(),
  foreign key (user_id, role) references public.profiles (id, role) on delete restrict,
  -- Caminho sempre na pasta do próprio motoboy, nome gerado pelo servidor.
  constraint courier_photo_path_owner check (
    photo_path is null
    or photo_path ~ ('^' || user_id::text || '/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|jpeg|png|webp)$')
  )
);
alter table public.courier_profiles enable row level security;

create index courier_profiles_region_idx
  on public.courier_profiles (state, city_key, neighborhood_key);
create index courier_profiles_available_idx
  on public.courier_profiles (state, city_key, neighborhood_key) where is_available;

create function private.courier_profiles_touch()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.user_id <> old.user_id then
    raise exception 'user_id é imutável' using errcode = '23514';
  end if;
  if new.is_available is distinct from old.is_available then
    new.availability_changed_at := now();
  end if;
  return new;
end;
$$;

create trigger courier_profiles_touch
  before update on public.courier_profiles
  for each row execute function private.courier_profiles_touch();
create trigger courier_profiles_set_updated_at
  before update on public.courier_profiles
  for each row execute function private.set_updated_at();

-- Data de nascimento: PRIVADA (dono e admin). Idade mínima: PENDENTE.
create table public.courier_private (
  user_id     uuid primary key references public.courier_profiles (user_id) on delete cascade,
  birth_date  date not null check (birth_date >= date '1900-01-01'),
  updated_at  timestamptz not null default now()
);
alter table public.courier_private enable row level security;

create function private.courier_private_validate()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.birth_date > current_date then
    raise exception 'Data de nascimento no futuro' using errcode = '23514';
  end if;
  if tg_op = 'UPDATE' and new.user_id <> old.user_id then
    raise exception 'user_id é imutável' using errcode = '23514';
  end if;
  new.updated_at := now();
  return new;
end;
$$;

create trigger courier_private_validate
  before insert or update on public.courier_private
  for each row execute function private.courier_private_validate();

create function private.age_years(p_birth_date date)
returns integer
language sql
stable
set search_path = ''
as $$
  select extract(year from age(current_date, p_birth_date))::integer
$$;

-- Termos e Política: versões válidas + aceites (evidência preservada).
create table public.legal_document_versions (
  document      public.legal_document not null,
  version       text not null check (char_length(version) between 1 and 40),
  effective_at  timestamptz not null,
  content_url   text,
  is_current    boolean not null default false,
  created_at    timestamptz not null default now(),
  primary key (document, version)
);
alter table public.legal_document_versions enable row level security;

create unique index legal_document_one_current
  on public.legal_document_versions (document) where is_current;

create table public.terms_acceptances (
  id           uuid primary key default gen_random_uuid(),
  profile_id   uuid not null references public.profiles (id) on delete restrict,
  document     public.legal_document not null,
  version      text not null,
  accepted_at  timestamptz not null default now(),
  foreign key (document, version) references public.legal_document_versions (document, version) on delete restrict,
  unique (profile_id, document, version)
);
alter table public.terms_acceptances enable row level security;

create index terms_acceptances_version_idx on public.terms_acceptances (document, version);
