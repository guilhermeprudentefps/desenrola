-- =====================================================================
-- 20261217000100 | Geo: centroides de bairro, localização comercial,
-- bairros atendidos, busca por raio, busca de lojas ranqueada (anual →
-- mensal → distância) e endereço completo na oportunidade pública.
--
-- STATUS: PROPOSTA EM REVISÃO — NÃO APLICADA. Fica em supabase/proposals/
-- (não é aplicada pelo fluxo normal de migrations). Validada só em PGlite
-- com dados sintéticos (supabase/tests/pglite-geo.test.mjs).
--
-- Regras aprovadas (DECISIONS, 2026-12-17):
--  * mapa público: lojas e motoboys pelo CENTROIDE DO BAIRRO; nunca GPS,
--    nunca endereço residencial; sem coordenada confiável → listagem sem
--    marcador e sem distância (nada é estimado);
--  * busca do lojista: motoboys disponíveis em até 30 km do estabelecimento;
--  * busca do motoboy: UF, cidade e vários bairros, filtrados no servidor;
--  * ranking: anual ativa → mensal ativa → distância crescente;
--  * selo "Assinante Anual" só com plano anual ativo (vigente);
--  * endereço comercial (+ retirada) visível a QUALQUER motoboy que abrir
--    uma oportunidade pública, sem exigir interesse ou contato.
--
-- NOVA EXPOSIÇÃO DE DADOS (documentada em docs/PROPOSTA-MAPAS-RANKING.md):
--  1. rua, número, complemento e CEP da loja (store_private) passam a ser
--     lidos por motoboys ativos, SOMENTE via get_opportunity_address() e
--     SOMENTE para oportunidade aberta e vigente de loja pública;
--  2. o plano (anual) de lojas públicas vira informação pública para
--     usuários autenticados (selo + ordem), via search_stores_ranked();
--  3. bairros atendidos do motoboy aparecem para lojistas com acesso pago.
-- Nenhuma política RLS existente é alterada. Nenhuma coluna existente muda.
--
-- Sem extensões novas (sem PostGIS/earthdistance): haversine em SQL.
--
-- BANCO COMPARTILHADO COM A PRODUÇÃO: aplicar dentro de UMA transação
-- (supabase db push já faz isso; no SQL Editor, envolver em begin/commit).
-- Os tempos-limite abaixo fazem a migration DESISTIR (e desfazer tudo) em vez
-- de enfileirar escritas da produção atrás de um bloqueio. Se falhar por
-- tempo-limite, basta tentar de novo em horário de menos uso.
-- =====================================================================

set lock_timeout = '5s';
set statement_timeout = '120s';

-- 1. Centroides de bairro (referência; sem dado pessoal) -------------------
-- Só o servidor escreve (service_role, via função). Clientes nunca leem a
-- tabela: as coordenadas saem apenas pelas RPCs, já filtradas.
create table private.neighborhood_centroids (
  state             text not null check (state ~ '^[A-Z]{2}$'),
  city              text not null check (char_length(trim(city)) between 2 and 80),
  neighborhood      text not null check (char_length(trim(neighborhood)) between 2 and 80),
  city_key          text generated always as (private.normalize_text(city)) stored,
  neighborhood_key  text generated always as (private.normalize_text(neighborhood)) stored,
  -- Limites do território brasileiro (inclui ilhas oceânicas). (0,0) é impossível aqui.
  lat               double precision not null check (lat between -34.0 and 5.5),
  lng               double precision not null check (lng between -74.1 and -28.5),
  source            text not null check (source in ('ibge_censo_2022', 'osm', 'manual_admin')),
  source_ref        text check (char_length(source_ref) <= 200),
  updated_at        timestamptz not null default now(),
  primary key (state, city_key, neighborhood_key)
);
alter table private.neighborhood_centroids enable row level security;
create index neighborhood_centroids_lat_lng_idx on private.neighborhood_centroids (lat, lng);

-- 2. Coordenada do endereço comercial (opcional; geocodificação aprovada) ----
-- Usada SÓ como origem de distância no servidor; nunca devolvida a terceiros
-- (o mapa público usa o centroide do bairro). Invalidada quando o endereço muda.
create table private.store_geo (
  store_id             uuid primary key references public.stores (id) on delete cascade,
  lat                  double precision not null check (lat between -34.0 and 5.5),
  lng                  double precision not null check (lng between -74.1 and -28.5),
  source               text not null check (source in ('nominatim', 'manual_admin')),
  address_fingerprint  text not null check (address_fingerprint ~ '^[0-9a-f]{32}$'),
  geocoded_at          timestamptz not null default now()
);
alter table private.store_geo enable row level security;

-- 3. Endereço de retirada da oportunidade (opcional) -------------------------
-- Tabela própria: não altera opportunities nem o gatilho de ciclo de vida.
-- Sem SELECT para anon e sem coluna em views públicas: sai só por
-- get_opportunity_address().
create table public.opportunity_pickups (
  opportunity_id  uuid primary key references public.opportunities (id) on delete cascade,
  pickup_address  text not null check (char_length(btrim(pickup_address)) between 5 and 200),
  updated_at      timestamptz not null default now()
);
alter table public.opportunity_pickups enable row level security;
create trigger opportunity_pickups_set_updated_at
  before update on public.opportunity_pickups
  for each row execute function private.set_updated_at();

-- 4. Bairros atendidos pelo motoboy (perfil profissional; não é endereço) ----
create function private.valid_neighborhood_list(p_list text[])
returns boolean
language sql
immutable
parallel safe
set search_path = ''
as $$
  select coalesce(cardinality(p_list), 0) <= 20
     and not exists (select 1 from unnest(p_list) x where x is null or char_length(btrim(x)) not between 2 and 80)
$$;

alter table public.courier_profiles
  add column served_neighborhoods text[] not null default '{}'
  constraint courier_served_neighborhoods_valid check (private.valid_neighborhood_list(served_neighborhoods));

-- 5. Funções auxiliares --------------------------------------------------------
-- Distância em km (haversine, esfera de raio médio 6.371,0088 km). NULL se faltar coordenada.
create function private.distance_km(a_lat double precision, a_lng double precision,
                                    b_lat double precision, b_lng double precision)
returns double precision
language sql
immutable
parallel safe
set search_path = ''
as $$
  select case when a_lat is null or a_lng is null or b_lat is null or b_lng is null then null
    else 2 * 6371.0088 * asin(least(1.0, sqrt(
      power(sin(radians(b_lat - a_lat) / 2), 2)
      + cos(radians(a_lat)) * cos(radians(b_lat)) * power(sin(radians(b_lng - a_lng) / 2), 2))))
  end
$$;

-- Plano ATIVO que cobre a loja (NULL = sem acesso pago = loja não pública).
-- Mesma condição de store_has_paid_access (assinatura 'ativa', período vigente,
-- responsável ativo, sem exclusão em andamento). cobertura tem PK store_id → ≤ 1 linha.
create function private.store_active_plan(p_store_id uuid)
returns public.subscription_plan
language sql
stable
security definer
set search_path = ''
as $$
  select s.plan
  from public.store_billing_coverage c
  join public.subscriptions s on s.id = c.subscription_id
  where c.store_id = p_store_id
    and s.status = 'ativa'
    and s.current_period_end > now()
    and private.store_has_paid_access(p_store_id)
$$;

-- Impressão digital do endereço comercial atual (para não usar geocodificação velha).
create function private.store_address_fingerprint(p_store_id uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select md5(concat_ws('|', s.state, s.city_key, s.neighborhood_key,
                       private.normalize_text(sp.street), private.normalize_text(sp.street_number), sp.postal_code))
  from public.stores s
  left join public.store_private sp on sp.store_id = s.id
  where s.id = p_store_id
$$;

-- Dono da oportunidade (para RLS de opportunity_pickups).
create function private.owns_opportunity(p_opportunity_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.opportunities o where o.id = p_opportunity_id and private.owns_store(o.store_id))
$$;

-- Pode editar a retirada: dono, acesso pago, oportunidade aberta e vigente, sem exclusão em andamento.
create function private.can_edit_opportunity(p_opportunity_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.opportunities o
    where o.id = p_opportunity_id
      and private.owns_store(o.store_id)
      and private.store_has_paid_access(o.store_id)
      and o.status = 'aberta' and (o.expires_at is null or o.expires_at > now())
      and not private.has_open_deletion_request(private.current_profile_id())
  )
$$;

-- 6. Funções do servidor (service_role) -----------------------------------------
-- Importação de centroides (IBGE/OSM/admin). Idempotente por (UF, cidade, bairro).
create function private.upsert_neighborhood_centroid(p_state text, p_city text, p_neighborhood text,
                                                     p_lat double precision, p_lng double precision,
                                                     p_source text, p_source_ref text default null)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into private.neighborhood_centroids as n (state, city, neighborhood, lat, lng, source, source_ref)
  values (upper(btrim(p_state)), btrim(p_city), btrim(p_neighborhood), p_lat, p_lng, p_source, p_source_ref)
  on conflict (state, city_key, neighborhood_key) do update
    set lat = excluded.lat, lng = excluded.lng, source = excluded.source,
        source_ref = excluded.source_ref, city = excluded.city, neighborhood = excluded.neighborhood, updated_at = now()
$$;

-- Lojas públicas com endereço completo e sem geocodificação válida (fila do worker,
-- que respeita 1 requisição/s no Nominatim). Só service_role.
create function private.stores_pending_geocode(p_limit integer default 20)
returns table (store_id uuid, street text, street_number text, postal_code text,
               neighborhood text, city text, state text, address_fingerprint text)
language sql
stable
security definer
set search_path = ''
as $$
  select s.id, sp.street, sp.street_number, sp.postal_code, s.neighborhood, s.city, s.state,
         private.store_address_fingerprint(s.id)
  from public.stores s
  join public.store_private sp on sp.store_id = s.id
  left join private.store_geo g on g.store_id = s.id
  where s.deleted_at is null
    and sp.street is not null and sp.street_number is not null
    and private.store_is_public(s.id)
    and (g.store_id is null or g.address_fingerprint <> private.store_address_fingerprint(s.id))
  order by s.created_at
  limit least(greatest(coalesce(p_limit, 20), 1), 100)
$$;

-- Grava a coordenada geocodificada SÓ se o endereço não mudou desde a leitura.
create function private.set_store_geocode(p_store_id uuid, p_lat double precision, p_lng double precision,
                                          p_source text, p_address_fingerprint text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_address_fingerprint is distinct from private.store_address_fingerprint(p_store_id) then
    raise exception 'Endereço da loja mudou desde a geocodificação' using errcode = '40001';
  end if;
  insert into private.store_geo (store_id, lat, lng, source, address_fingerprint)
  values (p_store_id, p_lat, p_lng, p_source, p_address_fingerprint)
  on conflict (store_id) do update
    set lat = excluded.lat, lng = excluded.lng, source = excluded.source,
        address_fingerprint = excluded.address_fingerprint, geocoded_at = now();
end;
$$;

-- 7. Gatilhos de integridade e LGPD -----------------------------------------------
-- Endereço mudou ou foi removido → coordenada comercial descartada.
create function private.store_geo_invalidate_from_private()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from private.store_geo where store_id = coalesce(new.store_id, old.store_id);
  return null;
end;
$$;
create trigger store_private_geo_invalidate
  after insert or delete or update of street, street_number, postal_code on public.store_private
  for each row execute function private.store_geo_invalidate_from_private();

-- Região mudou → coordenada descartada. Loja anonimizada → coordenada e
-- endereços de retirada das suas oportunidades removidos.
create function private.stores_geo_lifecycle()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.state is distinct from old.state or new.city is distinct from old.city
     or new.neighborhood is distinct from old.neighborhood or new.anonymized_at is distinct from old.anonymized_at then
    delete from private.store_geo where store_id = new.id;
  end if;
  if new.anonymized_at is not null and old.anonymized_at is null then
    delete from public.opportunity_pickups p using public.opportunities o
    where o.id = p.opportunity_id and o.store_id = new.id;
  end if;
  return null;
end;
$$;
create trigger stores_geo_lifecycle
  after update of state, city, neighborhood, anonymized_at on public.stores
  for each row execute function private.stores_geo_lifecycle();

-- 8. RPCs ----------------------------------------------------------------------------
-- 8.1 Motoboys DISPONÍVEIS em até 30 km da loja (funcionalidade paga; só o dono ou admin).
-- Origem: coordenada do endereço comercial (se geocodificado) ou centroide do bairro da loja.
-- Motoboy: centroide do bairro cadastrado. Sem coordenada (ou sem origem): só os da mesma
-- cidade da loja, na lista, sem distância. Nunca devolve data de nascimento, telefone ou endereço.
create function public.search_couriers_nearby(p_store_id uuid, p_radius_km double precision default 30,
                                              p_limit integer default 50)
returns table (
  user_id uuid, display_name text, age integer, photo_path text, skills text[],
  state text, city text, neighborhood text, served_neighborhoods text[],
  is_available boolean, availability_changed_at timestamptz, has_phone boolean, has_whatsapp boolean,
  distance_km numeric, lat double precision, lng double precision,
  origin_lat double precision, origin_lng double precision, origin_precision text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_store public.stores%rowtype;
  v_lat double precision;
  v_lng double precision;
  v_precision text;
  v_r double precision := least(greatest(coalesce(p_radius_km, 30), 1), 30);
  v_dlat double precision;
  v_dlng double precision;
begin
  select * into v_store from public.stores s where s.id = p_store_id and s.deleted_at is null;
  if not found or not ((private.owns_store(p_store_id) and private.store_has_paid_access(p_store_id)) or private.is_admin()) then
    raise exception 'Assinatura ativa necessária' using errcode = '42501';
  end if;

  select g.lat, g.lng, 'endereco' into v_lat, v_lng, v_precision from private.store_geo g where g.store_id = p_store_id;
  if v_lat is null then
    select n.lat, n.lng, 'bairro' into v_lat, v_lng, v_precision
    from private.neighborhood_centroids n
    where n.state = v_store.state and n.city_key = v_store.city_key and n.neighborhood_key = v_store.neighborhood_key;
  end if;
  -- Caixa de pré-filtro (usa o índice lat/lng), com folga; o corte exato é a haversine.
  v_dlat := v_r / 110.5;
  v_dlng := v_r / (110.5 * greatest(cos(radians(coalesce(v_lat, 0))), 0.01));

  return query
    with located as (
      select c.user_id, n.lat, n.lng, private.distance_km(v_lat, v_lng, n.lat, n.lng) as d
      from private.neighborhood_centroids n
      join public.courier_profiles c
        on c.state = n.state and c.city_key = n.city_key and c.neighborhood_key = n.neighborhood_key and c.is_available
      where v_lat is not null
        and n.lat between v_lat - v_dlat and v_lat + v_dlat
        and n.lng between v_lng - v_dlng and v_lng + v_dlng
    ), unlocated as (
      select c.user_id, n.lat, n.lng, null::double precision as d
      from public.courier_profiles c
      left join private.neighborhood_centroids n
        on n.state = c.state and n.city_key = c.city_key and n.neighborhood_key = c.neighborhood_key
      where c.is_available and c.state = v_store.state and c.city_key = v_store.city_key
        and (v_lat is null or n.lat is null)
    ), picked as (
      select * from located where d <= v_r
      union all
      select * from unlocated
    )
    select c.user_id, c.display_name, private.age_years(cp.birth_date), c.photo_path, c.skills,
           c.state, c.city, c.neighborhood, c.served_neighborhoods,
           c.is_available, c.availability_changed_at, c.show_phone, c.show_whatsapp,
           round(x.d::numeric, 1), x.lat, x.lng, v_lat, v_lng, v_precision
    from picked x
    join public.courier_profiles c on c.user_id = x.user_id
    join public.profiles p on p.id = c.user_id and p.status = 'ativo'
    left join public.courier_private cp on cp.user_id = c.user_id
    order by x.d asc nulls last, c.display_name, c.user_id
    limit least(greatest(coalesce(p_limit, 50), 1), 100);
end;
$$;

-- 8.2 Lojas públicas para a busca (UF, cidade, vários bairros), com selo e ranking.
-- Ordem: anual ativa → mensal ativa → distância crescente (nulos por último) → nome → id.
-- Distância: do centroide do bairro do MOTOBOY que chama até o centroide do bairro da LOJA.
-- A coordenada geocodificada do endereço NÃO entra aqui: medindo distâncias a partir de vários
-- bairros, daria para triangular o endereço de lojas sem oportunidade aberta (que não é público).
-- Posição devolvida (lat/lng) = centroide do bairro da loja (aproximada).
-- origin_lat/origin_lng = centroide do bairro do PRÓPRIO motoboy que chama (null para lojista/admin
-- ou bairro sem centroide): é o dado do próprio perfil, não de terceiros.
create function public.search_stores_ranked(p_state text, p_city text, p_neighborhoods text[] default null,
                                            p_only_open boolean default true, p_only_searching boolean default false,
                                            p_limit integer default 24, p_offset integer default 0)
returns table (
  id uuid, name text, description text, logo_path text, state text, city text, neighborhood text,
  is_searching boolean, show_phone boolean, show_whatsapp boolean,
  is_annual boolean, distance_km numeric, lat double precision, lng double precision,
  open_opportunities integer, origin_lat double precision, origin_lng double precision, total_count bigint
)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_me uuid := private.current_profile_id();
  v_keys text[];
  v_lat double precision;
  v_lng double precision;
begin
  if v_me is null then
    raise exception 'Sessão inválida' using errcode = '42501';
  end if;
  if coalesce(cardinality(p_neighborhoods), 0) > 10 then
    raise exception 'Selecione no máximo 10 bairros' using errcode = '22023';
  end if;
  select array_agg(distinct private.normalize_text(x)) into v_keys
  from unnest(p_neighborhoods) x where char_length(btrim(coalesce(x, ''))) > 0;

  if private.current_app_role() = 'motoboy' then
    select n.lat, n.lng into v_lat, v_lng
    from public.courier_profiles c
    join private.neighborhood_centroids n
      on n.state = c.state and n.city_key = c.city_key and n.neighborhood_key = c.neighborhood_key
    where c.user_id = v_me;
  end if;

  return query
    with base as (
      select s.id, s.name, s.description, s.logo_path, s.state, s.city, s.neighborhood,
             s.is_searching, s.show_phone, s.show_whatsapp, s.created_at,
             private.store_active_plan(s.id) as plan,
             (select count(*)::integer from public.opportunities o
               where o.store_id = s.id and o.status = 'aberta' and (o.expires_at is null or o.expires_at > now())) as n_open,
             n.lat as n_lat, n.lng as n_lng,
             private.distance_km(v_lat, v_lng, n.lat, n.lng) as d
      from public.stores s
      left join private.neighborhood_centroids n
        on n.state = s.state and n.city_key = s.city_key and n.neighborhood_key = s.neighborhood_key
      where s.deleted_at is null
        and s.state = upper(btrim(p_state))
        and s.city_key = private.normalize_text(p_city)
        and (v_keys is null or s.neighborhood_key = any (v_keys))
        and (not coalesce(p_only_searching, false) or s.is_searching)
    ), eligible as (
      select b.*, count(*) over () as total
      from base b
      where b.plan is not null
        and (not coalesce(p_only_open, true) or b.n_open > 0)
    )
    select e.id, e.name, e.description, e.logo_path, e.state, e.city, e.neighborhood,
           e.is_searching, e.show_phone, e.show_whatsapp,
           (e.plan = 'anual'), round(e.d::numeric, 1), e.n_lat, e.n_lng, e.n_open, v_lat, v_lng, e.total
    from eligible e
    order by (e.plan = 'anual') desc, e.d asc nulls last, e.name, e.id
    limit least(greatest(coalesce(p_limit, 24), 1), 50)
    offset least(greatest(coalesce(p_offset, 0), 0), 5000);
end;
$$;

-- 8.3 Endereço completo ao abrir uma oportunidade pública.
-- Motoboy ativo: oportunidade aberta e vigente de loja pública (sem exigir interesse/contato).
-- Dono da loja e admin: sempre. Qualquer outro caso: mesmo erro (não revela existência).
create function public.get_opportunity_address(p_opportunity_id uuid)
returns table (
  opportunity_id uuid, store_id uuid, store_name text,
  street text, street_number text, complement text, postal_code text,
  neighborhood text, city text, state text, pickup_address text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_o public.opportunities%rowtype;
  v_allowed boolean := false;
begin
  select * into v_o from public.opportunities o where o.id = p_opportunity_id;
  if found then
    v_allowed := private.is_admin()
      or private.owns_store(v_o.store_id)
      or (private.current_app_role() = 'motoboy'
          and private.store_is_public(v_o.store_id)
          and v_o.status = 'aberta'
          and (v_o.expires_at is null or v_o.expires_at > now()));
  end if;
  if not coalesce(v_allowed, false) then
    raise exception 'Oportunidade indisponível' using errcode = '42501';
  end if;
  return query
    select v_o.id, s.id, s.name, sp.street, sp.street_number, sp.complement, sp.postal_code,
           s.neighborhood, s.city, s.state, op.pickup_address
    from public.stores s
    left join public.store_private sp on sp.store_id = s.id
    left join public.opportunity_pickups op on op.opportunity_id = v_o.id
    where s.id = v_o.store_id;
end;
$$;

-- 9. Privilégios ---------------------------------------------------------------------
-- Funções novas: nada para PUBLIC (em private o padrão do Postgres concederia EXECUTE a PUBLIC).
revoke execute on function
  private.valid_neighborhood_list(text[]),
  private.distance_km(double precision, double precision, double precision, double precision),
  private.store_active_plan(uuid),
  private.store_address_fingerprint(uuid),
  private.owns_opportunity(uuid),
  private.can_edit_opportunity(uuid),
  private.upsert_neighborhood_centroid(text, text, text, double precision, double precision, text, text),
  private.stores_pending_geocode(integer),
  private.set_store_geocode(uuid, double precision, double precision, text, text),
  private.store_geo_invalidate_from_private(),
  private.stores_geo_lifecycle(),
  public.search_couriers_nearby(uuid, double precision, integer),
  public.search_stores_ranked(text, text, text[], boolean, boolean, integer, integer),
  public.get_opportunity_address(uuid)
from public, anon, authenticated;

-- Avaliadas na escrita/RLS pelo próprio usuário (CHECK e políticas).
grant execute on function
  private.valid_neighborhood_list(text[]),
  private.owns_opportunity(uuid),
  private.can_edit_opportunity(uuid)
to authenticated;
-- O CHECK de courier_profiles roda com os privilégios de QUEM grava: qualquer papel que
-- escreva em courier_profiles precisa executar a validação (função pura, sem leitura de dados).
-- Sem isto, uma escrita do servidor (service_role) em courier_profiles passaria a falhar.
grant execute on function private.valid_neighborhood_list(text[]) to service_role;

-- RPCs (lista fechada: +3). anon não executa nenhuma.
grant execute on function
  public.search_couriers_nearby(uuid, double precision, integer),
  public.search_stores_ranked(text, text, text[], boolean, boolean, integer, integer),
  public.get_opportunity_address(uuid)
to authenticated;

-- Servidor: importação de centroides e geocodificação (só por função).
grant execute on function
  private.upsert_neighborhood_centroid(text, text, text, double precision, double precision, text, text),
  private.stores_pending_geocode(integer),
  private.set_store_geocode(uuid, double precision, double precision, text, text),
  public.search_couriers_nearby(uuid, double precision, integer),
  public.search_stores_ranked(text, text, text[], boolean, boolean, integer, integer),
  public.get_opportunity_address(uuid)
to service_role;

-- Tabelas novas: zera o que os privilégios padrão do projeto concedem e concede o mínimo.
revoke all on private.neighborhood_centroids, private.store_geo, public.opportunity_pickups from anon, authenticated;
revoke truncate, trigger, references on private.neighborhood_centroids, private.store_geo, public.opportunity_pickups from service_role;
revoke select, insert, update, delete on private.neighborhood_centroids, private.store_geo, public.opportunity_pickups from service_role;

grant select, delete on public.opportunity_pickups to authenticated;
grant insert (opportunity_id, pickup_address) on public.opportunity_pickups to authenticated;
grant update (pickup_address) on public.opportunity_pickups to authenticated;

-- Coluna nova do perfil do motoboy: o próprio motoboy grava (RLS existente: só a própria linha).
grant insert (served_neighborhoods), update (served_neighborhoods) on public.courier_profiles to authenticated;

-- 10. RLS de opportunity_pickups -----------------------------------------------------
create policy opportunity_pickups_select on public.opportunity_pickups for select to authenticated
  using (private.owns_opportunity(opportunity_id) or (select private.is_admin()));
create policy opportunity_pickups_insert on public.opportunity_pickups for insert to authenticated
  with check (private.can_edit_opportunity(opportunity_id));
create policy opportunity_pickups_update on public.opportunity_pickups for update to authenticated
  using (private.can_edit_opportunity(opportunity_id))
  with check (private.can_edit_opportunity(opportunity_id));
create policy opportunity_pickups_delete on public.opportunity_pickups for delete to authenticated
  using (private.can_edit_opportunity(opportunity_id));

reset lock_timeout;
reset statement_timeout;
