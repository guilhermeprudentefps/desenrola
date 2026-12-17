-- ROLLBACK da proposta 20261217000100_geo_ranking (mapas, raio de 30 km, ranking anual, endereço
-- público da oportunidade). NÃO APLICADO. Só executar com autorização, e só se a migration tiver
-- sido aplicada. Fica numa subpasta para que os testes (que leem só `supabase/proposals/*.sql`)
-- não o executem junto.
--
-- PREFIRA PRIMEIRO o desligamento sem perda de dados: 20261217000100_geo_ranking.disable.sql.
-- Este arquivo REMOVE a estrutura. Antes de remover, ARQUIVA os dados criados pelos usuários
-- (bairros atendidos, endereços de retirada, coordenadas e centroides) no schema
-- `geo_rollback_archive`, que não é exposto pela API (sem USAGE para anon/authenticated/
-- service_role). Nada se perde; reaplicar a migration e copiar de volta é possível.
-- Apagar o arquivo é uma decisão separada e posterior (LGPD: ele contém endereços).
--
-- Ordem: RPCs públicas → gatilhos → tabelas → coluna → funções auxiliares. Nada mais é tocado:
-- políticas, funções e privilégios pré-existentes ficam como estavam.

begin;

set local lock_timeout = '5s';
set local statement_timeout = '120s';

-- 0. Arquivo dos dados (fora de public/private; acesso só do dono do banco). Cada execução
--    grava um retrato próprio (sufixo com data e hora), sem sobrescrever retratos anteriores.
--    Só arquiva o que ainda existe: rodar de novo depois de um rollback completo não falha.
create schema if not exists geo_rollback_archive;
revoke all on schema geo_rollback_archive from public, anon, authenticated, service_role;

do $$
declare
  v_suffix text := to_char(clock_timestamp(), 'YYYYMMDD_HH24MISS');
  v_t text;
begin
  if exists (select 1 from pg_attribute where attrelid = 'public.courier_profiles'::regclass
             and attname = 'served_neighborhoods' and not attisdropped) then
    v_t := 'served_neighborhoods_' || v_suffix;
    execute format('create table geo_rollback_archive.%I as select user_id, served_neighborhoods from public.courier_profiles where cardinality(served_neighborhoods) > 0', v_t);
    execute format('alter table geo_rollback_archive.%I enable row level security', v_t);
  end if;
  if to_regclass('public.opportunity_pickups') is not null then
    v_t := 'opportunity_pickups_' || v_suffix;
    execute format('create table geo_rollback_archive.%I as select * from public.opportunity_pickups', v_t);
    execute format('alter table geo_rollback_archive.%I enable row level security', v_t);
  end if;
  if to_regclass('private.store_geo') is not null then
    v_t := 'store_geo_' || v_suffix;
    execute format('create table geo_rollback_archive.%I as select * from private.store_geo', v_t);
    execute format('alter table geo_rollback_archive.%I enable row level security', v_t);
  end if;
  if to_regclass('private.neighborhood_centroids') is not null then
    v_t := 'neighborhood_centroids_' || v_suffix;
    execute format('create table geo_rollback_archive.%I as select * from private.neighborhood_centroids', v_t);
    execute format('alter table geo_rollback_archive.%I enable row level security', v_t);
  end if;
end;
$$;
revoke all on all tables in schema geo_rollback_archive from public, anon, authenticated, service_role;

-- 1. RPCs públicas (a aplicação volta sozinha ao caminho anterior: sem mapa, sem selo, sem endereço).
drop function if exists public.search_couriers_nearby(uuid, double precision, integer);
drop function if exists public.search_stores_ranked(text, text, text[], boolean, boolean, integer, integer);
drop function if exists public.get_opportunity_address(uuid);

-- 2. Gatilhos em tabelas existentes (antes das funções que eles chamam).
drop trigger if exists store_private_geo_invalidate on public.store_private;
drop trigger if exists stores_geo_lifecycle on public.stores;

-- 3. Tabelas novas (políticas, índices e gatilhos próprios caem junto).
drop table if exists public.opportunity_pickups;
drop table if exists private.store_geo;
drop table if exists private.neighborhood_centroids;

-- 4. Coluna nova em courier_profiles (o CHECK e os GRANTs de coluna caem junto).
alter table public.courier_profiles drop column if exists served_neighborhoods;

-- 5. Funções auxiliares (agora sem dependentes).
drop function if exists private.store_geo_invalidate_from_private();
drop function if exists private.stores_geo_lifecycle();
drop function if exists private.set_store_geocode(uuid, double precision, double precision, text, text);
drop function if exists private.stores_pending_geocode(integer);
drop function if exists private.upsert_neighborhood_centroid(text, text, text, double precision, double precision, text, text);
drop function if exists private.can_edit_opportunity(uuid);
drop function if exists private.owns_opportunity(uuid);
drop function if exists private.store_address_fingerprint(uuid);
drop function if exists private.store_active_plan(uuid);
drop function if exists private.distance_km(double precision, double precision, double precision, double precision);
drop function if exists private.valid_neighborhood_list(text[]);

commit;
