-- =====================================================================
-- DOWN da proposta 20261224000100_free_trial. NÃO executar sem autorização.
-- Volta exatamente ao estado da geo (20261217000100): store_has_paid_access só por
-- assinatura e search_stores_ranked com elegibilidade por plano. Remove a campanha e as
-- funções novas. Não toca em assinaturas, lojas nem oportunidades.
-- Para só DESLIGAR (sem remover estrutura), use campaign/free_trial.stop.sql.
-- Depois do down, registrar a reversão no histórico (somente com autorização):
--   delete from supabase_migrations.schema_migrations where version = '20261224000100';
-- =====================================================================
begin;
set local lock_timeout = '5s';
set local statement_timeout = '120s';

-- Acesso pago: definição original (20261207000500_billing.sql), mesma assinatura e GRANTs.
create or replace function private.store_has_paid_access(p_store_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.stores st
    join public.profiles o on o.id = st.owner_id and o.status = 'ativo'
    join public.store_billing_coverage c on c.store_id = st.id
    join public.subscriptions s on s.id = c.subscription_id
    where st.id = p_store_id
      and st.deleted_at is null
      and s.status = 'ativa'
      and s.current_period_end > now()
      and not private.has_open_deletion_request(st.owner_id)
  )
$$;

-- Busca de lojas: definição da geo (copiada de 20261217000100_geo_ranking.sql).
create or replace function public.search_stores_ranked(p_state text, p_city text, p_neighborhoods text[] default null,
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

drop function public.admin_store_entitlements(uuid[]);
drop function public.my_store_entitlements();
drop function private.store_has_active_subscription(uuid);
drop function private.owner_free_trial_until(uuid);
drop function private.owner_free_trial(uuid);
drop table private.free_trial_campaign;            -- leva junto os gatilhos
drop function private.free_trial_campaign_audit();
drop function private.free_trial_campaign_guard();
drop function private.free_trial_length();

commit;
