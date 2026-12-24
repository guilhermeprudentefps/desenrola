-- =====================================================================
-- PROPOSTA 20261224000100 | Teste gratuito global de 7 dias para lojistas
-- Status: EM REVISÃO. NÃO aplicada. A campanha nasce DESLIGADA (activated_at nulo):
-- aplicar esta migration não libera nada para ninguém. A ativação é um passo separado
-- (supabase/proposals/campaign/free_trial.activate.sql), com autorização própria.
--
-- Regra aprovada (2026-12-24):
--   - Ativação em T (relógio do banco, no momento da ativação).
--   - Lojista cadastrado ANTES de T: teste de T até T + 7 dias.
--   - Lojista cadastrado durante a janela de inscrição [T, T + 7 dias): teste do cadastro
--     até cadastro + 7 dias.
--   - Cadastro a partir de T + 7 dias: sem teste.
--   - "7 dias" = 168 horas exatas (interval '168 hours'), sem depender de fuso nem de horário
--     de verão. O teste termina sozinho: cada consulta compara com now(); não há tarefa agendada.
--   - Vale nos dois sites (homologação e produção): ambos usam o mesmo banco.
--   - Teste NÃO é assinatura: não cria linha em subscriptions/payments, não dá plano, não dá
--     selo nem prioridade anual (store_active_plan continua lendo só assinaturas).
--   - Continuam valendo: responsável com conta ATIVA, loja não excluída, sem pedido de
--     exclusão em andamento.
--
-- Pré-requisitos: migrations base 0100–1100 e a proposta 20261217000100_geo_ranking
-- (aplicada em 2026-12-24). Recria search_stores_ranked com a MESMA assinatura.
--
-- Conflito conhecido: 20261215000100_demo_access.sql (NÃO aplicada) também redefine
-- private.store_has_paid_access. Quem for aplicado por último substitui o outro.
-- Não aplicar a de demonstração depois desta sem antes reescrevê-la (ver docs).
-- =====================================================================

set lock_timeout = '5s';
set statement_timeout = '120s';

-- 1. Campanha (linha única) -----------------------------------------------------
create table private.free_trial_campaign (
  id            boolean primary key default true check (id),
  activated_at  timestamptz,
  stopped_at    timestamptz,
  created_at    timestamptz not null default now(),
  constraint free_trial_stop_after_activation check (stopped_at is null or (activated_at is not null and stopped_at >= activated_at))
);
alter table private.free_trial_campaign enable row level security;
-- Sem políticas: nenhum papel da API lê ou grava. Só o dono do banco (SQL autorizado).
revoke all on private.free_trial_campaign from public, anon, authenticated, service_role;
comment on table private.free_trial_campaign is
  'Teste gratuito global de 7 dias (168 h) para lojistas. activated_at nulo = desligado. Não é assinatura.';

insert into private.free_trial_campaign (id) values (true);

-- Duração única do teste e da janela de inscrição.
create function private.free_trial_length()
returns interval
language sql
immutable
set search_path = ''
as $$ select interval '168 hours' $$;

-- Trava de integridade: a ativação usa SEMPRE o relógio do banco, acontece uma vez só e não
-- volta atrás; a parada antecipada também é única e irreversível; a linha não é apagada.
create function private.free_trial_campaign_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' or tg_op = 'TRUNCATE' then
    raise exception 'A campanha de teste gratuito não pode ser apagada' using errcode = '42501';
  end if;
  if tg_op = 'INSERT' then
    if new.activated_at is not null or new.stopped_at is not null then
      raise exception 'A campanha nasce desligada' using errcode = '23514';
    end if;
    return new;
  end if;
  if new.id is distinct from old.id or new.created_at is distinct from old.created_at then
    raise exception 'Campos fixos da campanha' using errcode = '23514';
  end if;
  if old.activated_at is null then
    if new.activated_at is not null then
      new.activated_at := now();          -- nunca uma data informada à mão (nem passada, nem futura)
    end if;
  elsif new.activated_at is distinct from old.activated_at then
    raise exception 'A campanha já foi ativada; a data de ativação não muda' using errcode = '23514';
  end if;
  if old.stopped_at is null then
    if new.stopped_at is not null then
      if new.activated_at is null then
        raise exception 'Campanha não ativada não pode ser encerrada' using errcode = '23514';
      end if;
      new.stopped_at := now();
    end if;
  elsif new.stopped_at is distinct from old.stopped_at then
    raise exception 'O encerramento da campanha é irreversível' using errcode = '23514';
  end if;
  return new;
end;
$$;

create trigger free_trial_campaign_guard
  before insert or update or delete on private.free_trial_campaign
  for each row execute function private.free_trial_campaign_guard();
create trigger free_trial_campaign_no_truncate
  before truncate on private.free_trial_campaign
  for each statement execute function private.free_trial_campaign_guard();

-- Registro em audit_logs de ativação e encerramento.
create function private.free_trial_campaign_audit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.activated_at is null and new.activated_at is not null then
    perform private.audit(null, 'free_trial.activated', 'free_trial_campaign', 'global',
      jsonb_build_object('activated_at', new.activated_at, 'enrollment_ends_at', new.activated_at + private.free_trial_length()));
  end if;
  if old.stopped_at is null and new.stopped_at is not null then
    perform private.audit(null, 'free_trial.stopped', 'free_trial_campaign', 'global', jsonb_build_object('stopped_at', new.stopped_at));
  end if;
  return null;
end;
$$;

create trigger free_trial_campaign_audit
  after update on private.free_trial_campaign
  for each row execute function private.free_trial_campaign_audit();

-- 2. Janela individual ------------------------------------------------------------
-- Início e fim do teste de um LOJISTA (independe de now()). Nenhuma linha = sem direito.
-- profiles.created_at não é editável pelo usuário (GRANT só em full_name/phone) e nasce com
-- default now() no cadastro (handle_new_user): é o relógio do banco, não do navegador.
create function private.owner_free_trial(p_owner_id uuid)
returns table (starts_at timestamptz, ends_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select w.starts_at,
         least(w.starts_at + private.free_trial_length(), coalesce(c.stopped_at, 'infinity'::timestamptz))
  from private.free_trial_campaign c
  join public.profiles p on p.id = p_owner_id and p.role = 'lojista'
  cross join lateral (select greatest(c.activated_at, p.created_at) as starts_at) w
  where c.activated_at is not null
    and p.created_at < c.activated_at + private.free_trial_length()   -- janela de inscrição
    and (c.stopped_at is null or p.created_at < c.stopped_at)
$$;

-- Fim do teste se ele está valendo AGORA; nulo caso contrário.
create function private.owner_free_trial_until(p_owner_id uuid)
returns timestamptz
language sql
stable
security definer
set search_path = ''
as $$
  select t.ends_at from private.owner_free_trial(p_owner_id) t
  where t.starts_at <= now() and t.ends_at > now()
$$;

-- 3. Assinatura × teste: duas condições separadas ---------------------------------
-- Cobertura por assinatura 'ativa' no período (exatamente a condição anterior).
create function private.store_has_active_subscription(p_store_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.store_billing_coverage c
    join public.subscriptions s on s.id = c.subscription_id
    where c.store_id = p_store_id
      and s.status = 'ativa'
      and s.current_period_end > now()
  )
$$;

-- Acesso às funções pagas = (assinatura OU teste gratuito) E responsável ativo E loja não
-- excluída E sem exclusão em andamento. Todas as RLS, RPCs, Storage, contatos e a geo usam
-- esta função (direta ou via store_is_public / viewer_has_paid_access).
-- `create or replace` preserva os GRANTs existentes (authenticated).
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
    where st.id = p_store_id
      and st.deleted_at is null
      and not private.has_open_deletion_request(st.owner_id)
      and (
        private.store_has_active_subscription(st.id)
        or private.owner_free_trial_until(st.owner_id) is not null
      )
  )
$$;

-- private.store_active_plan NÃO muda: continua devolvendo o plano só de assinatura 'ativa'
-- no período. Loja só em teste → NULL → sem selo e sem prioridade anual.

-- 4. Busca de lojas: elegibilidade pelo ACESSO; ordem pelo PLANO -----------------------
-- Antes: "plan is not null" (loja só em teste ficaria fora da busca). Agora: acesso pago
-- (assinatura ou teste) decide quem aparece; o plano anual decide só o selo e a ordem.
-- Ordem: anual ativa → demais (mensal e teste juntas) por distância → nome → id.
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
             private.store_has_paid_access(s.id) as has_access,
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
      where b.has_access
        and (not coalesce(p_only_open, true) or b.n_open > 0)
    )
    select e.id, e.name, e.description, e.logo_path, e.state, e.city, e.neighborhood,
           e.is_searching, e.show_phone, e.show_whatsapp,
           coalesce(e.plan = 'anual', false), round(e.d::numeric, 1), e.n_lat, e.n_lng, e.n_open, v_lat, v_lng, e.total
    from eligible e
    order by coalesce(e.plan = 'anual', false) desc, e.d asc nulls last, e.name, e.id
    limit least(greatest(coalesce(p_limit, 24), 1), 50)
    offset least(greatest(coalesce(p_offset, 0), 0), 5000);
end;
$$;

-- 5. Leitura para a interface ---------------------------------------------------------
-- Situação real das lojas DO PRÓPRIO titular: acesso, plano de assinatura (se houver) e fim
-- do teste gratuito (só quando o teste está valendo e é ele que garante ou acompanha o acesso).
-- Nome distinto de my_store_access (proposta de demonstração) para não colidir.
create function public.my_store_entitlements()
returns table (store_id uuid, has_paid_access boolean, active_plan public.subscription_plan, free_trial_ends_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select s.id,
         private.store_has_paid_access(s.id),
         private.store_active_plan(s.id),
         case when private.store_has_paid_access(s.id) then private.owner_free_trial_until(s.owner_id) end
  from public.stores s
  where s.owner_id = private.current_profile_id()
    and s.deleted_at is null
$$;

-- Mesma leitura para o ADMIN (lista de estabelecimentos), por ids, com teto.
create function public.admin_store_entitlements(p_store_ids uuid[])
returns table (store_id uuid, has_paid_access boolean, active_plan public.subscription_plan, free_trial_ends_at timestamptz)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not private.is_admin() then
    raise exception 'Acesso restrito à administração' using errcode = '42501';
  end if;
  if coalesce(cardinality(p_store_ids), 0) > 200 then
    raise exception 'Máximo de 200 lojas por consulta' using errcode = '22023';
  end if;
  return query
    select s.id,
           private.store_has_paid_access(s.id),
           private.store_active_plan(s.id),
           case when private.store_has_paid_access(s.id) then private.owner_free_trial_until(s.owner_id) end
    from public.stores s
    where s.id = any (p_store_ids);
end;
$$;

-- 6. Privilégios -------------------------------------------------------------------------
revoke execute on function
  private.free_trial_length(),
  private.free_trial_campaign_guard(),
  private.free_trial_campaign_audit(),
  private.owner_free_trial(uuid),
  private.owner_free_trial_until(uuid),
  private.store_has_active_subscription(uuid),
  public.my_store_entitlements(),
  public.admin_store_entitlements(uuid[])
from public, anon, authenticated, service_role;

-- As funções internas rodam dentro de store_has_paid_access (SECURITY DEFINER, dono postgres):
-- não precisam de EXECUTE para os papéis da API.
grant execute on function public.my_store_entitlements(), public.admin_store_entitlements(uuid[]) to authenticated;

reset lock_timeout;
reset statement_timeout;
