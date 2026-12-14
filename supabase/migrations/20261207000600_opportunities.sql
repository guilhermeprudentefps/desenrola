-- =====================================================================
-- 0600 | Oportunidades, republicação, histórico e fila de interesse
-- =====================================================================
create table public.opportunities (
  id                   uuid primary key default gen_random_uuid(),
  store_id             uuid not null references public.stores (id) on delete restrict,
  state                text not null check (state ~ '^[A-Z]{2}$'),
  city                 text not null check (char_length(trim(city)) between 2 and 80),
  neighborhood         text not null check (char_length(trim(neighborhood)) between 2 and 80),
  city_key             text generated always as (private.normalize_text(city)) stored,
  neighborhood_key     text generated always as (private.normalize_text(neighborhood)) stored,
  modality             public.opportunity_modality not null,
  shift                text not null check (char_length(trim(shift)) between 2 and 120),
  -- Remuneração obrigatória (texto) + valores estruturados opcionais (diária/km).
  remuneration         text not null check (char_length(trim(remuneration)) between 3 and 300),
  pay_daily            numeric(10, 2) check (pay_daily > 0),
  pay_per_km           numeric(10, 2) check (pay_per_km > 0),
  description          text check (char_length(description) <= 2000),
  status               public.opportunity_status not null default 'aberta',
  published_at         timestamptz not null default now(),
  expires_at           timestamptz,                 -- prazo padrão: PENDENTE
  closed_at            timestamptz,
  -- Republicação: sempre uma NOVA oportunidade ligada à anterior.
  republished_from     uuid references public.opportunities (id) on delete restrict,
  root_opportunity_id  uuid references public.opportunities (id) on delete restrict,
  created_by           uuid references public.profiles (id) on delete restrict,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now(),
  check (expires_at is null or expires_at > published_at),
  check ((status = 'encerrada') = (closed_at is not null)),
  check (republished_from is null or republished_from <> id),
  check ((republished_from is null) = (root_opportunity_id is null))
);
alter table public.opportunities enable row level security;

create index opportunities_open_region_idx
  on public.opportunities (state, city_key, neighborhood_key, published_at desc) where status = 'aberta';
create index opportunities_store_idx on public.opportunities (store_id, status, published_at desc);
create index opportunities_expiry_idx on public.opportunities (expires_at) where status = 'aberta' and expires_at is not null;
create index opportunities_republished_idx on public.opportunities (republished_from) where republished_from is not null;
create index opportunities_root_idx on public.opportunities (root_opportunity_id) where root_opportunity_id is not null;
create index opportunities_created_by_idx on public.opportunities (created_by);

-- Ciclo de vida, validado campo a campo (vale para todos os papéis):
--  * nasce 'aberta'; republicação exige anterior da mesma loja, efetivamente encerrada/expirada;
--  * status: somente aberta → encerrada | expirada, e só pelas funções oficiais
--    (close_opportunity / expire_due_opportunities / anonimização);
--  * conteúdo editável somente enquanto aberta e dentro do prazo;
--  * campos de servidor imutáveis.
-- SECURITY DEFINER: lê a oportunidade de origem por inteiro (colunas sem grant
-- ao cliente). Só roda como gatilho; a posse da loja é exigida pela RLS de insert.
create function private.opportunity_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_src public.opportunities%rowtype;
  v_content_changed boolean;
  v_anonymizing boolean := coalesce(current_setting('app.anonymizing', true), '') = 'on';
begin
  if tg_op = 'INSERT' then
    if new.status <> 'aberta' then
      raise exception 'Oportunidade deve ser criada como aberta' using errcode = '23514';
    end if;
    new.published_at := now();
    new.closed_at := null;
    new.created_by := private.current_profile_id();
    new.root_opportunity_id := null;
    if new.republished_from is not null then
      select * into v_src from public.opportunities where id = new.republished_from;
      if not found or v_src.store_id <> new.store_id then
        raise exception 'Republicação deve partir de oportunidade da mesma loja' using errcode = '23514';
      end if;
      if v_src.status = 'aberta' and (v_src.expires_at is null or v_src.expires_at > now()) then
        raise exception 'Somente oportunidades encerradas ou expiradas podem ser republicadas' using errcode = '23514';
      end if;
      new.root_opportunity_id := coalesce(v_src.root_opportunity_id, v_src.id);
    end if;
    return new;
  end if;

  -- UPDATE ----------------------------------------------------------------
  if new.store_id <> old.store_id or new.published_at <> old.published_at or new.created_at <> old.created_at
     or new.republished_from is distinct from old.republished_from
     or new.root_opportunity_id is distinct from old.root_opportunity_id
     or (new.created_by is distinct from old.created_by and new.created_by is not null) then
    raise exception 'Campos de servidor da oportunidade são imutáveis' using errcode = '23514';
  end if;

  if new.status is distinct from old.status then
    if not (old.status = 'aberta' and new.status in ('encerrada', 'expirada')) then
      raise exception 'Transição não permitida: % → % (republicar cria nova oportunidade)', old.status, new.status using errcode = '23514';
    end if;
    if coalesce(current_setting('app.opportunity_transition', true), '') <> 'on' then
      raise exception 'Status só muda pelas operações oficiais' using errcode = '42501';
    end if;
  end if;

  v_content_changed :=
       new.state is distinct from old.state or new.city is distinct from old.city
    or new.neighborhood is distinct from old.neighborhood or new.modality is distinct from old.modality
    or new.shift is distinct from old.shift or new.remuneration is distinct from old.remuneration
    or new.pay_daily is distinct from old.pay_daily or new.pay_per_km is distinct from old.pay_per_km
    or new.description is distinct from old.description or new.expires_at is distinct from old.expires_at;

  if v_content_changed and not v_anonymizing and (
       old.status <> 'aberta' or (old.expires_at is not null and old.expires_at <= now())
  ) then
    raise exception 'Oportunidade encerrada ou expirada não pode ser editada' using errcode = '23514';
  end if;

  if v_anonymizing and v_content_changed and (
       new.state is distinct from old.state or new.city is distinct from old.city
    or new.neighborhood is distinct from old.neighborhood or new.modality is distinct from old.modality
    or new.shift is distinct from old.shift or new.pay_daily is distinct from old.pay_daily
    or new.pay_per_km is distinct from old.pay_per_km or new.expires_at is distinct from old.expires_at
  ) then
    raise exception 'Anonimização só pode remover textos livres' using errcode = '23514';
  end if;

  new.closed_at := case
    when new.status = 'encerrada' and old.status <> 'encerrada' then now()
    else old.closed_at
  end;
  return new;
end;
$$;

create trigger opportunities_guard
  before insert or update on public.opportunities
  for each row execute function private.opportunity_guard();
create trigger opportunities_set_updated_at
  before update on public.opportunities
  for each row execute function private.set_updated_at();

-- Histórico de alterações relevantes (não registra a própria anonimização).
create table public.opportunity_revisions (
  id              bigint generated always as identity primary key,
  opportunity_id  uuid not null references public.opportunities (id) on delete restrict,
  changed_by      uuid references public.profiles (id) on delete restrict,
  changed_at      timestamptz not null default now(),
  changes         jsonb not null  -- {"campo": {"de": ..., "para": ...}}
);
alter table public.opportunity_revisions enable row level security;

create index opportunity_revisions_opp_idx on public.opportunity_revisions (opportunity_id, changed_at desc);
create index opportunity_revisions_changed_by_idx on public.opportunity_revisions (changed_by);

create function private.opportunity_log_revision()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ignore text[] := array['updated_at', 'city_key', 'neighborhood_key'];
  v_old jsonb := to_jsonb(old) - v_ignore;
  v_new jsonb := to_jsonb(new) - v_ignore;
  v_diff jsonb := '{}'::jsonb;
  k text;
begin
  if coalesce(current_setting('app.anonymizing', true), '') = 'on' then
    return null;
  end if;
  for k in select jsonb_object_keys(v_new) loop
    if (v_new -> k) is distinct from (v_old -> k) then
      v_diff := v_diff || jsonb_build_object(k, jsonb_build_object('de', v_old -> k, 'para', v_new -> k));
    end if;
  end loop;
  if v_diff <> '{}'::jsonb then
    insert into public.opportunity_revisions (opportunity_id, changed_by, changes)
    values (new.id, private.current_profile_id(), v_diff);
  end if;
  return null;
end;
$$;

create trigger opportunities_log_revision
  after update on public.opportunities
  for each row execute function private.opportunity_log_revision();

-- Encerrar: dono da loja, SEM exigir assinatura (decisão aprovada).
create function public.close_opportunity(p_opportunity_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_store uuid;
begin
  select store_id into v_store from public.opportunities where id = p_opportunity_id and status = 'aberta';
  if v_store is null or not private.owns_store(v_store) then
    raise exception 'Oportunidade não encontrada ou já indisponível' using errcode = 'P0002';
  end if;
  perform set_config('app.opportunity_transition', 'on', true);
  update public.opportunities set status = 'encerrada' where id = p_opportunity_id;
  perform set_config('app.opportunity_transition', 'off', true);
end;
$$;

-- Expiração por prazo (servidor). Agendamento: PENDENTE.
create function private.expire_due_opportunities()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count integer;
begin
  perform set_config('app.opportunity_transition', 'on', true);
  update public.opportunities
     set status = 'expirada'
   where status = 'aberta' and expires_at is not null and expires_at <= now();
  get diagnostics v_count = row_count;
  perform set_config('app.opportunity_transition', 'off', true);
  return v_count;
end;
$$;

-- Fila de interesse: vínculo motoboy ↔ loja. Sair = removed_at; voltar = novo registro.
create table public.interests (
  id                     uuid primary key default gen_random_uuid(),
  store_id               uuid not null references public.stores (id) on delete restrict,
  courier_id             uuid not null,
  courier_role           public.user_role not null default 'motoboy' check (courier_role = 'motoboy'),
  source_opportunity_id  uuid references public.opportunities (id) on delete restrict,
  created_at             timestamptz not null default now(),
  removed_at             timestamptz,
  check (removed_at is null or removed_at >= created_at),
  foreign key (courier_id, courier_role) references public.profiles (id, role) on delete restrict
);
alter table public.interests enable row level security;

create unique index interests_one_active_per_store
  on public.interests (store_id, courier_id) where removed_at is null;
create index interests_store_idx on public.interests (store_id, created_at);
create index interests_courier_idx on public.interests (courier_id, created_at desc);
create index interests_source_opportunity_idx on public.interests (source_opportunity_id) where source_opportunity_id is not null;

create function private.interest_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    new.created_at := now();
    new.removed_at := null;
    if new.source_opportunity_id is not null and not exists (
      select 1 from public.opportunities o where o.id = new.source_opportunity_id and o.store_id = new.store_id
    ) then
      raise exception 'Oportunidade de origem não pertence ao estabelecimento' using errcode = '23514';
    end if;
    return new;
  end if;

  if new.store_id <> old.store_id or new.courier_id <> old.courier_id or new.created_at <> old.created_at
     or (new.source_opportunity_id is distinct from old.source_opportunity_id and new.source_opportunity_id is not null) then
    raise exception 'Somente a saída da fila é permitida' using errcode = '23514';
  end if;
  if old.removed_at is not null then
    if new.removed_at is distinct from old.removed_at then
      raise exception 'Interesse já encerrado' using errcode = '23514';
    end if;
    return new;
  end if;
  new.removed_at := case when new.removed_at is not null then now() else null end;
  return new;
end;
$$;

create trigger interests_guard
  before insert or update on public.interests
  for each row execute function private.interest_guard();
