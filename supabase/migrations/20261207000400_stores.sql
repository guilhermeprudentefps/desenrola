-- =====================================================================
-- 0400 | Estabelecimentos (um lojista pode ter várias lojas)
-- =====================================================================
create table public.stores (
  id                    uuid primary key default gen_random_uuid(),
  owner_id              uuid not null,
  owner_role            public.user_role not null default 'lojista' check (owner_role = 'lojista'),
  name                  text not null check (char_length(trim(name)) between 2 and 100),
  description           text check (char_length(description) <= 1000),
  logo_path             text,
  state                 text not null check (state ~ '^[A-Z]{2}$'),
  city                  text not null check (char_length(trim(city)) between 2 and 80),
  neighborhood          text not null check (char_length(trim(neighborhood)) between 2 and 80),
  city_key              text generated always as (private.normalize_text(city)) stored,
  neighborhood_key      text generated always as (private.normalize_text(neighborhood)) stored,
  is_searching          boolean not null default false,
  searching_changed_at  timestamptz not null default now(),
  -- Canais publicados; os números ficam em store_private.
  show_phone            boolean not null default false,
  show_whatsapp         boolean not null default false,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now(),
  deleted_at            timestamptz,
  anonymized_at         timestamptz,
  foreign key (owner_id, owner_role) references public.profiles (id, role) on delete restrict,
  constraint store_logo_path_owner check (
    logo_path is null
    or logo_path ~ ('^' || id::text || '/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|jpeg|png|webp)$')
  ),
  check (anonymized_at is null or deleted_at is not null)
);
alter table public.stores enable row level security;

create index stores_owner_idx on public.stores (owner_id);  -- integral: também apoia a FK
create index stores_region_idx on public.stores (state, city_key, neighborhood_key) where deleted_at is null;
create index stores_searching_idx on public.stores (state, city_key) where deleted_at is null and is_searching;

create function private.stores_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.owner_id <> old.owner_id then
    raise exception 'O responsável da loja é imutável' using errcode = '23514';
  end if;
  if old.deleted_at is not null and new.deleted_at is null then
    raise exception 'Loja excluída não pode ser restaurada' using errcode = '23514';
  end if;
  if old.anonymized_at is not null then
    raise exception 'Loja anonimizada não pode ser alterada' using errcode = '23514';
  end if;
  if new.is_searching is distinct from old.is_searching then
    new.searching_changed_at := now();
  end if;
  return new;
end;
$$;

create trigger stores_guard
  before update on public.stores
  for each row execute function private.stores_guard();
create trigger stores_set_updated_at
  before update on public.stores
  for each row execute function private.set_updated_at();

-- Dados PRIVADOS: contatos, endereço (público: PENDENTE) e CNPJ (opcional, único quando informado).
create table public.store_private (
  store_id       uuid primary key references public.stores (id) on delete cascade,
  phone          text check (phone ~ '^\+?[0-9]{10,15}$'),
  whatsapp       text check (whatsapp ~ '^\+?[0-9]{10,15}$'),
  cnpj           text check (cnpj ~ '^[0-9A-Z]{12}[0-9]{2}$'),
  street         text check (char_length(street) <= 120),
  street_number  text check (char_length(street_number) <= 20),
  complement     text check (char_length(complement) <= 80),
  postal_code    text check (postal_code ~ '^[0-9]{8}$'),
  updated_at     timestamptz not null default now()
);
alter table public.store_private enable row level security;

-- CNPJ opcional, mas único quando informado (NULL nunca conflita).
create unique index store_private_cnpj_unique on public.store_private (cnpj) where cnpj is not null;

create trigger store_private_set_updated_at
  before update on public.store_private
  for each row execute function private.set_updated_at();

-- CNPJ (numérico e alfanumérico, IN RFB 2.119/2022 alterada pela IN RFB 2.229/2024).
-- Forma canônica: 14 posições; as 12 primeiras alfanuméricas (0–9, A–Z),
-- as 2 últimas (dígitos verificadores) numéricas; letras em MAIÚSCULAS.
-- Normalização: remove espaços externos e a pontuação da máscara (. / -),
-- converte letras para maiúsculas. Espaço interno ou qualquer outro caractere
-- (inclusive letras acentuadas) torna o documento inválido. Vazio vira NULL.
-- Dígitos verificadores pelo algoritmo oficial (Receita Federal / Serpro):
--   valor de cada caractere = código ASCII − 48  (0–9 → 0–9; A=17 … Z=42);
--   DV1: pesos 5,4,3,2,9,8,7,6,5,4,3,2 sobre as 12 primeiras posições;
--   DV2: pesos 6,5,4,3,2,9,8,7,6,5,4,3,2 sobre as 12 posições + DV1;
--   resto = soma mod 11; DV = 0 se resto < 2, senão 11 − resto.
-- Sequências de 14 caracteres iguais (ex.: 00000000000000) são rejeitadas.
create function private.store_private_normalize_cnpj()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_cnpj text;
  v_w1 integer[] := array[5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
  v_w2 integer[] := array[6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
  v_sum integer;
  v_dv1 integer;
  v_dv2 integer;
begin
  if new.cnpj is null then
    return new;
  end if;
  -- espaços externos e pontuação da máscara; nada mais é removido
  v_cnpj := regexp_replace(btrim(new.cnpj, E' \t\r\n'), '[./-]', '', 'g');
  if v_cnpj = '' then
    new.cnpj := null;
    return new;
  end if;
  -- só ASCII antes de upper(): impede que upper() transforme caractere
  -- não ASCII em letra válida
  if v_cnpj !~ '^[0-9A-Za-z]{12}[0-9]{2}$' then
    raise exception 'CNPJ inválido' using errcode = '22023';
  end if;
  v_cnpj := upper(v_cnpj);
  if v_cnpj !~ '^[0-9A-Z]{12}[0-9]{2}$' or v_cnpj = repeat(substr(v_cnpj, 1, 1), 14) then
    raise exception 'CNPJ inválido' using errcode = '22023';
  end if;

  v_sum := 0;
  for i in 1..12 loop
    v_sum := v_sum + (ascii(substr(v_cnpj, i, 1)) - 48) * v_w1[i];
  end loop;
  v_dv1 := case when v_sum % 11 < 2 then 0 else 11 - v_sum % 11 end;

  v_sum := 0;
  for i in 1..12 loop
    v_sum := v_sum + (ascii(substr(v_cnpj, i, 1)) - 48) * v_w2[i];
  end loop;
  v_sum := v_sum + v_dv1 * v_w2[13];
  v_dv2 := case when v_sum % 11 < 2 then 0 else 11 - v_sum % 11 end;

  if substr(v_cnpj, 13, 1)::integer <> v_dv1 or substr(v_cnpj, 14, 1)::integer <> v_dv2 then
    raise exception 'CNPJ inválido' using errcode = '22023';
  end if;

  new.cnpj := v_cnpj;
  return new;
end;
$$;

create trigger store_private_normalize_cnpj
  before insert or update of cnpj on public.store_private
  for each row execute function private.store_private_normalize_cnpj();

create table public.store_photos (
  id            uuid primary key default gen_random_uuid(),
  store_id      uuid not null references public.stores (id) on delete cascade,
  storage_path  text not null,
  position      smallint not null default 0 check (position between 0 and 19),
  created_at    timestamptz not null default now(),
  unique (store_id, storage_path),
  constraint store_photo_path_owner check (
    storage_path ~ ('^' || store_id::text || '/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|jpeg|png|webp)$')
  )
);
alter table public.store_photos enable row level security;

create index store_photos_store_idx on public.store_photos (store_id, position);

-- Dono atual de uma loja não excluída (lojista ativo).
create function private.owns_store(p_store_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.current_app_role() = 'lojista'
     and exists (
       select 1 from public.stores
       where id = p_store_id and owner_id = private.current_profile_id() and deleted_at is null
     )
$$;
