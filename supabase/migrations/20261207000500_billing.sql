-- =====================================================================
-- 0500 | Cobrança: planos, eventos do provedor, assinaturas com escopo
-- neutro (loja ou conta), cobertura por loja, conflitos, histórico,
-- pagamentos e fila de ações no provedor.
-- Escrita EXCLUSIVA do servidor (service_role) via funções em private.
-- Provedor: PENDENTE. Regras de cobrança/reembolso/cancelamento: PENDENTES.
-- =====================================================================

-- Catálogo oficial (spec §7). Mesmos recursos nos dois planos.
create table public.plans (
  code                     public.subscription_plan primary key,
  name                     text not null,
  price                    numeric(10, 2) not null check (price > 0),
  billing_interval_months  smallint not null check (billing_interval_months in (1, 12)),
  is_active                boolean not null default true,
  updated_at               timestamptz not null default now()
);
alter table public.plans enable row level security;

insert into public.plans (code, name, price, billing_interval_months) values
  ('mensal', 'Mensal', 59.99, 1),
  ('anual',  'Anual',  480.00, 12);

create trigger plans_set_updated_at
  before update on public.plans
  for each row execute function private.set_updated_at();

-- Webhooks recebidos: idempotência (unique) + rastreabilidade + ordenação.
create table public.payment_provider_events (
  id                 bigint generated always as identity primary key,
  provider           text not null,
  event_id           text not null,
  event_type         text not null,
  occurred_at        timestamptz not null,                          -- data segundo o provedor
  signature_verified boolean not null check (signature_verified),   -- só eventos autenticados
  payload            jsonb not null,                                -- retenção: PENDENTE
  received_at        timestamptz not null default now(),
  processed_at       timestamptz,
  processing_result  text,
  processing_error   text,
  unique (provider, event_id)
);
alter table public.payment_provider_events enable row level security;

create function private.provider_events_immutable()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.provider <> old.provider or new.event_id <> old.event_id or new.event_type <> old.event_type
     or new.occurred_at <> old.occurred_at or new.signature_verified <> old.signature_verified
     or new.payload <> old.payload or new.received_at <> old.received_at then
    raise exception 'Evento do provedor é imutável' using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger payment_provider_events_immutable
  before update on public.payment_provider_events
  for each row execute function private.provider_events_immutable();

-- Assinaturas. store_id NULL = escopo de conta (todas as lojas do assinante).
-- Qual escopo será vendido: PENDENTE (decisão comercial). O banco suporta ambos.
create table public.subscriptions (
  id                        uuid primary key default gen_random_uuid(),
  subscriber_id             uuid not null,
  subscriber_role           public.user_role not null default 'lojista' check (subscriber_role = 'lojista'),
  store_id                  uuid references public.stores (id) on delete restrict,
  scope_key                 text generated always as (
                              case when store_id is null then 'account:' || subscriber_id::text
                                   else 'store:' || store_id::text end) stored,
  plan                      public.subscription_plan not null references public.plans (code) on delete restrict,
  price                     numeric(10, 2) not null check (price > 0),
  status                    public.subscription_status not null default 'pendente',
  provider                  text not null check (char_length(provider) between 1 and 40),
  provider_customer_id      text,
  provider_subscription_id  text,
  idempotency_key           text not null unique check (char_length(idempotency_key) between 8 and 200),
  checkout_expires_at       timestamptz,          -- somente o prazo informado pelo provedor
  provider_state_at         timestamptz,          -- data (do provedor) do último estado aplicado
  last_event_id             bigint references public.payment_provider_events (id) on delete restrict,
  needs_review              boolean not null default false,
  current_period_start      timestamptz,
  current_period_end        timestamptz,
  cancel_at_period_end      boolean not null default false,
  canceled_at               timestamptz,
  created_at                timestamptz not null default now(),
  updated_at                timestamptz not null default now(),
  foreign key (subscriber_id, subscriber_role) references public.profiles (id, role) on delete restrict,
  unique (provider, provider_subscription_id),
  check (current_period_end is null or current_period_start is null or current_period_end > current_period_start),
  check (status <> 'ativa' or current_period_end is not null)
);
alter table public.subscriptions enable row level security;

-- Nunca duas cobranças abertas nem duas assinaturas correntes no mesmo escopo.
create unique index subscriptions_one_pending_per_scope
  on public.subscriptions (scope_key) where status = 'pendente';
create unique index subscriptions_one_current_per_scope
  on public.subscriptions (scope_key) where status in ('ativa', 'inadimplente');
create index subscriptions_subscriber_idx on public.subscriptions (subscriber_id, status);
create index subscriptions_plan_idx on public.subscriptions (plan);
create index subscriptions_store_idx on public.subscriptions (store_id) where store_id is not null;
create index subscriptions_last_event_idx on public.subscriptions (last_event_id) where last_event_id is not null;
create index subscriptions_review_idx on public.subscriptions (created_at) where needs_review;

create trigger subscriptions_set_updated_at
  before update on public.subscriptions
  for each row execute function private.set_updated_at();

-- Cobertura efetiva: uma linha por loja coberta. A PK impede sobreposição
-- entre escopos (conta × loja). Mantida SOMENTE por funções/gatilhos internos.
create table public.store_billing_coverage (
  store_id         uuid primary key references public.stores (id) on delete restrict,
  subscription_id  uuid not null references public.subscriptions (id) on delete restrict,
  covered_since    timestamptz not null default now()
);
alter table public.store_billing_coverage enable row level security;

create index store_billing_coverage_sub_idx on public.store_billing_coverage (subscription_id);

create table public.subscription_status_history (
  id               bigint generated always as identity primary key,
  subscription_id  uuid not null references public.subscriptions (id) on delete restrict,
  from_status      public.subscription_status,
  to_status        public.subscription_status not null,
  changed_at       timestamptz not null default now(),
  event_id         bigint references public.payment_provider_events (id) on delete restrict
);
alter table public.subscription_status_history enable row level security;

create index subscription_status_history_sub_idx on public.subscription_status_history (subscription_id, changed_at desc);
create index subscription_status_history_event_idx on public.subscription_status_history (event_id) where event_id is not null;

create table public.subscription_conflicts (
  id                           bigint generated always as identity primary key,
  subscription_id              uuid not null references public.subscriptions (id) on delete restrict,
  conflicting_subscription_id  uuid references public.subscriptions (id) on delete restrict,
  store_id                     uuid references public.stores (id) on delete restrict,
  kind                         text not null check (kind in
                                 ('cobertura_sobreposta', 'violacao_unicidade', 'exclusao_solicitada', 'loja_indisponivel')),
  event_id                     bigint references public.payment_provider_events (id) on delete restrict,
  detected_at                  timestamptz not null default now(),
  resolved_at                  timestamptz,
  resolved_by                  uuid references public.profiles (id) on delete restrict
);
alter table public.subscription_conflicts enable row level security;

create index subscription_conflicts_open_idx on public.subscription_conflicts (detected_at) where resolved_at is null;
create index subscription_conflicts_sub_idx on public.subscription_conflicts (subscription_id);
create index subscription_conflicts_other_idx on public.subscription_conflicts (conflicting_subscription_id) where conflicting_subscription_id is not null;
create index subscription_conflicts_store_idx on public.subscription_conflicts (store_id) where store_id is not null;
create index subscription_conflicts_event_idx on public.subscription_conflicts (event_id) where event_id is not null;
create index subscription_conflicts_resolver_idx on public.subscription_conflicts (resolved_by) where resolved_by is not null;

create table public.payments (
  id                   uuid primary key default gen_random_uuid(),
  subscription_id      uuid not null references public.subscriptions (id) on delete restrict,
  provider             text not null,
  provider_payment_id  text not null,
  amount               numeric(10, 2) not null check (amount >= 0),
  currency             char(3) not null default 'BRL' check (currency = 'BRL'),
  status               public.payment_status not null default 'pendente',
  due_at               timestamptz,
  paid_at              timestamptz,
  provider_state_at    timestamptz,
  confirmed_event_id   bigint references public.payment_provider_events (id) on delete restrict,
  last_event_id        bigint references public.payment_provider_events (id) on delete restrict,  -- evento que definiu o estado atual
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now(),
  unique (provider, provider_payment_id),
  check (status <> 'confirmado' or (paid_at is not null and confirmed_event_id is not null))
);
alter table public.payments enable row level security;

create index payments_subscription_idx on public.payments (subscription_id, created_at desc);
create index payments_confirmed_event_idx on public.payments (confirmed_event_id) where confirmed_event_id is not null;
create index payments_last_event_idx on public.payments (last_event_id) where last_event_id is not null;

create trigger payments_set_updated_at
  before update on public.payments
  for each row execute function private.set_updated_at();

-- Aplicação de cada evento a cada entidade (assinatura ou pagamento): torna a
-- reentrega idempotente sem depender do carimbo de tempo, e registra o resultado
-- de todo evento, inclusive os não aplicados (nada é descartado em silêncio).
-- Somente servidor (sem grant a anon/authenticated).
create table public.provider_event_applications (
  event_id     bigint not null references public.payment_provider_events (id) on delete restrict,
  entity_type  text not null check (entity_type in ('subscription', 'payment')),
  entity_key   text not null,   -- subscriptions.id ou payments.provider_payment_id
  result       text not null,
  applied_at   timestamptz not null default now(),
  primary key (event_id, entity_type, entity_key)
);
alter table public.provider_event_applications enable row level security;

create index provider_event_applications_entity_idx
  on public.provider_event_applications (entity_type, entity_key, applied_at desc);

-- Conflitos de estado de pagamento (eventos diferentes, mesmo occurred_at, estados
-- não comparáveis, ex.: confirmado × cancelado). Guarda OS DOIS eventos; o pagamento
-- fica 'em_revisao' até resolução administrativa (admin_resolve_payment_conflict).
-- Nenhuma regra comercial escolhe o vencedor.
create table public.payment_conflicts (
  id                 bigint generated always as identity primary key,
  payment_id         uuid not null references public.payments (id) on delete restrict,
  current_event_id   bigint references public.payment_provider_events (id) on delete restrict,
  current_status     public.payment_status not null,
  current_paid_at    timestamptz,
  event_id           bigint not null references public.payment_provider_events (id) on delete restrict,
  event_status       public.payment_status not null,
  event_paid_at      timestamptz,
  occurred_at        timestamptz not null,
  detected_at        timestamptz not null default now(),
  resolved_at        timestamptz,
  resolved_by        uuid references public.profiles (id) on delete restrict,
  resolution_status  public.payment_status,
  resolution_notes   text check (char_length(resolution_notes) <= 2000),
  check (current_status <> event_status),
  check ((resolved_at is null) = (resolution_status is null)),
  check ((resolved_at is null) = (resolved_by is null)),
  check (resolution_status is null or resolution_status = current_status or resolution_status = event_status)
);
alter table public.payment_conflicts enable row level security;

create unique index payment_conflicts_one_open on public.payment_conflicts (payment_id) where resolved_at is null;
create index payment_conflicts_payment_idx on public.payment_conflicts (payment_id);
create index payment_conflicts_current_event_idx on public.payment_conflicts (current_event_id) where current_event_id is not null;
create index payment_conflicts_event_idx on public.payment_conflicts (event_id);
create index payment_conflicts_resolver_idx on public.payment_conflicts (resolved_by) where resolved_by is not null;

-- Ações a executar no provedor (fila de saída): cancelar renovação, cancelar checkout.
create table public.provider_action_requests (
  id               bigint generated always as identity primary key,
  subscription_id  uuid not null references public.subscriptions (id) on delete restrict,
  action           public.provider_action not null,
  status           public.provider_action_status not null default 'pendente',
  reason           text not null,
  requested_at     timestamptz not null default now(),
  attempts         integer not null default 0 check (attempts >= 0),
  last_error       text,
  completed_at     timestamptz,
  check ((status = 'concluida') = (completed_at is not null))
);
alter table public.provider_action_requests enable row level security;

create unique index provider_action_one_pending
  on public.provider_action_requests (subscription_id, action) where status = 'pendente';
create index provider_action_pending_idx on public.provider_action_requests (requested_at) where status = 'pendente';
create index provider_action_sub_idx on public.provider_action_requests (subscription_id);

-- Integridade das assinaturas (vale para todos os papéis, inclusive service_role)
create function private.subscriptions_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_owner uuid;
  v_deleted timestamptz;
begin
  if tg_op = 'INSERT' then
    if new.status <> 'pendente' then
      raise exception 'Assinatura nasce pendente' using errcode = '23514';
    end if;
    if not exists (select 1 from public.profiles where id = new.subscriber_id and status = 'ativo') then
      raise exception 'Assinante inativo' using errcode = '23514';
    end if;
    if private.has_open_deletion_request(new.subscriber_id) then
      raise exception 'Exclusão de conta em andamento' using errcode = '23514';
    end if;
    if new.store_id is not null then
      select owner_id, deleted_at into v_owner, v_deleted from public.stores where id = new.store_id;
      if v_owner is distinct from new.subscriber_id or v_deleted is not null then
        raise exception 'Assinante não é o responsável pela loja' using errcode = '23514';
      end if;
    end if;
    new.needs_review := false;
    new.provider_state_at := null;
    new.last_event_id := null;
    return new;
  end if;

  if new.subscriber_id <> old.subscriber_id or new.store_id is distinct from old.store_id
     or new.plan <> old.plan or new.price <> old.price or new.provider <> old.provider
     or new.idempotency_key <> old.idempotency_key or new.created_at <> old.created_at then
    raise exception 'Campos de identificação da assinatura são imutáveis' using errcode = '23514';
  end if;
  if old.provider_subscription_id is not null and new.provider_subscription_id is distinct from old.provider_subscription_id then
    raise exception 'provider_subscription_id não pode ser alterado' using errcode = '23514';
  end if;
  if new.status is distinct from old.status and coalesce(current_setting('app.billing_apply', true), '') <> 'on' then
    raise exception 'Status de assinatura só muda por evento do provedor (apply_subscription_state)' using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger subscriptions_guard
  before insert or update on public.subscriptions
  for each row execute function private.subscriptions_guard();

create function private.subscriptions_log_status()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' or new.status is distinct from old.status then
    insert into public.subscription_status_history (subscription_id, from_status, to_status, event_id)
    values (new.id, case when tg_op = 'UPDATE' then old.status end, new.status,
            case when tg_op = 'UPDATE' and new.last_event_id is distinct from old.last_event_id then new.last_event_id end);
  end if;
  return null;
end;
$$;

create trigger subscriptions_log_status
  after insert or update on public.subscriptions
  for each row execute function private.subscriptions_log_status();

-- Transições de pagamento permitidas (fonte única: gatilho e apply_payment_state).
-- Formam uma ordem parcial: pendente → falhou → {confirmado, cancelado}; confirmado → estornado.
-- 'em_revisao' não participa: entra e sai somente pelos fluxos de conflito/resolução.
create function private.payment_transition_allowed(p_from public.payment_status, p_to public.payment_status)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select (p_from = 'pendente' and p_to in ('confirmado', 'falhou', 'cancelado'))
      or (p_from = 'falhou' and p_to in ('confirmado', 'cancelado'))
      or (p_from = 'confirmado' and p_to = 'estornado')
$$;

-- p_to é alcançável a partir de p_from por uma ou mais transições permitidas.
-- Estados não comparáveis (nenhum alcança o outro): confirmado × cancelado e estornado × cancelado.
create function private.payment_status_reachable(p_from public.payment_status, p_to public.payment_status)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select (p_from = 'pendente' and p_to in ('falhou', 'confirmado', 'cancelado', 'estornado'))
      or (p_from = 'falhou' and p_to in ('confirmado', 'cancelado', 'estornado'))
      or (p_from = 'confirmado' and p_to = 'estornado')
$$;

create function private.payments_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    if new.status = 'em_revisao' then
      raise exception 'Pagamento não nasce em revisão' using errcode = '23514';
    end if;
    return new;
  end if;

  if new.subscription_id <> old.subscription_id or new.provider <> old.provider
     or new.provider_payment_id <> old.provider_payment_id or new.amount <> old.amount
     or new.currency <> old.currency then
    raise exception 'Campos de identificação do pagamento são imutáveis' using errcode = '23514';
  end if;
  if new.status is distinct from old.status then
    if old.status = 'em_revisao' or new.status = 'em_revisao' then
      -- Entrada (conflito) e saída (resolução administrativa) só pelos fluxos oficiais.
      if coalesce(current_setting('app.payment_review', true), '') <> 'on' then
        raise exception 'Revisão de pagamento só pelos fluxos oficiais' using errcode = '42501';
      end if;
    elsif not private.payment_transition_allowed(old.status, new.status) then
      raise exception 'Transição de pagamento não permitida: % → %', old.status, new.status using errcode = '23514';
    end if;
  end if;
  return new;
end;
$$;

create trigger payments_guard
  before insert or update on public.payments
  for each row execute function private.payments_guard();

-- Acesso pago e visibilidade ----------------------------------------------
-- Lojas cobertas por uma assinatura: a loja (escopo loja) ou todas as lojas
-- não excluídas do assinante (escopo conta).
create function private.subscription_target_stores(p_subscription_id uuid)
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select s.store_id from public.subscriptions s
  where s.id = p_subscription_id and s.store_id is not null
  union
  select st.id from public.subscriptions s
  join public.stores st on st.owner_id = s.subscriber_id and st.deleted_at is null
  where s.id = p_subscription_id and s.store_id is null
$$;

-- Acesso pago: cobertura por assinatura 'ativa' no período (sem carência),
-- responsável ativo e sem exclusão em andamento.
create function private.store_has_paid_access(p_store_id uuid)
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

-- Loja visível publicamente (mesma regra do acesso pago, por decisão aprovada).
create function private.store_is_public(p_store_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.store_has_paid_access(p_store_id)
$$;

-- O usuário atual tem ao menos uma loja com acesso pago?
create function private.viewer_has_paid_access()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.stores st
    where st.owner_id = private.current_profile_id()
      and st.deleted_at is null
      and private.store_has_paid_access(st.id)
  )
$$;

-- Registro de evento autenticado (chamar SOMENTE após validar a assinatura do webhook).
create function private.record_provider_event(p_provider text, p_event_id text, p_event_type text,
                                              p_occurred_at timestamptz, p_payload jsonb)
returns table (event_pk bigint, already_processed boolean)
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.payment_provider_events (provider, event_id, event_type, occurred_at, signature_verified, payload)
  values (p_provider, p_event_id, p_event_type, p_occurred_at, true, p_payload)
  on conflict (provider, event_id) do nothing;

  return query
    select e.id, e.processed_at is not null
    from public.payment_provider_events e
    where e.provider = p_provider and e.event_id = p_event_id;
end;
$$;

-- Início de checkout (servidor, após identificar o usuário pela sessão).
create function private.begin_checkout(p_subscriber_id uuid, p_store_id uuid, p_plan public.subscription_plan,
                                       p_provider text, p_idempotency_key text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_existing public.subscriptions%rowtype;
  v_scope text := case when p_store_id is null then 'account:' || p_subscriber_id::text else 'store:' || p_store_id::text end;
  v_superseded uuid[];
  v_id uuid;
begin
  perform pg_advisory_xact_lock(hashtextextended('billing:' || p_subscriber_id::text, 0));

  select * into v_existing from public.subscriptions where idempotency_key = p_idempotency_key;
  if found then
    if v_existing.subscriber_id <> p_subscriber_id or v_existing.store_id is distinct from p_store_id or v_existing.plan <> p_plan then
      raise exception 'Chave de idempotência reutilizada com outros dados' using errcode = '22023';
    end if;
    return jsonb_build_object('subscription_id', v_existing.id, 'reused', true, 'superseded', '[]'::jsonb);
  end if;

  if private.has_open_deletion_request(p_subscriber_id) then
    raise exception 'Exclusão de conta em andamento' using errcode = '42501';
  end if;
  if exists (select 1 from public.subscriptions where scope_key = v_scope and status in ('ativa', 'inadimplente')) then
    raise exception 'Este escopo já possui assinatura vigente ou inadimplente; use a regularização' using errcode = '55000';
  end if;
  if p_store_id is not null then
    if exists (select 1 from public.store_billing_coverage where store_id = p_store_id) then
      raise exception 'Loja já coberta por outra assinatura' using errcode = '55000';
    end if;
  elsif exists (
    select 1 from public.store_billing_coverage c
    join public.stores st on st.id = c.store_id
    where st.owner_id = p_subscriber_id and st.deleted_at is null
  ) then
    raise exception 'Há lojas já cobertas por assinatura própria' using errcode = '55000';
  end if;

  -- Substitui checkout pendente anterior do mesmo escopo (servidor encerra a sessão no provedor).
  perform set_config('app.billing_apply', 'on', true);
  with superseded as (
    update public.subscriptions set status = 'cancelada', canceled_at = now()
    where scope_key = v_scope and status = 'pendente'
    returning id
  )
  select coalesce(array_agg(id), '{}') into v_superseded from superseded;
  perform set_config('app.billing_apply', 'off', true);

  insert into public.provider_action_requests (subscription_id, action, reason)
  select unnest(v_superseded), 'cancelar_checkout', 'substituido_por_novo_checkout'
  on conflict do nothing;

  insert into public.subscriptions (subscriber_id, store_id, plan, price, provider, idempotency_key)
  select p_subscriber_id, p_store_id, p.code, p.price, p_provider, p_idempotency_key
  from public.plans p where p.code = p_plan and p.is_active
  returning id into v_id;

  if v_id is null then
    raise exception 'Plano indisponível' using errcode = '22023';
  end if;

  perform private.audit(p_subscriber_id, 'subscription.checkout_started', 'subscription', v_id::text,
          jsonb_build_object('scope', split_part(v_scope, ':', 1), 'plan', p_plan, 'superseded', to_jsonb(v_superseded)));
  return jsonb_build_object('subscription_id', v_id, 'reused', false, 'superseded', to_jsonb(v_superseded));
end;
$$;

-- Reivindica a aplicação de um evento a uma entidade ANTES de alterar qualquer estado.
-- A PK (event_id, entity_type, entity_key) é o árbitro da idempotência, inclusive sob
-- concorrência: uma segunda transação com o mesmo par espera a primeira no índice e,
-- se ela confirmar, recebe conflito (false = reentrega). Se a primeira abortar, a
-- reivindicação dela some junto e a segunda prossegue.
create function private.claim_provider_event(p_event_id bigint, p_entity_type text, p_entity_key text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.provider_event_applications (event_id, entity_type, entity_key, result)
  values (p_event_id, p_entity_type, p_entity_key, 'em_processamento')
  on conflict (event_id, entity_type, entity_key) do nothing;
  return found;
end;
$$;

-- Grava o resultado final da aplicação reivindicada e marca o evento como processado.
-- Chamado na mesma transação da reivindicação (nenhum 'em_processamento' é confirmado).
create function private.finish_provider_event(p_event_id bigint, p_entity_type text, p_entity_key text, p_result text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.provider_event_applications
     set result = p_result, applied_at = now()
   where event_id = p_event_id and entity_type = p_entity_type and entity_key = p_entity_key;
  if not found then
    raise exception 'Aplicação de evento não reivindicada' using errcode = '55000';
  end if;
  update public.payment_provider_events
     set processed_at = now(), processing_result = p_result
   where id = p_event_id;
  return p_result;
end;
$$;

-- Ordenação de eventos (critério comum a assinaturas e pagamentos):
--  1. reivindicação (claim_provider_event) falha: evento já aplicado a esta entidade
--     → 'ignorado_repetido' (idempotência; o resultado original é preservado)
--  2. occurred_at anterior ao último estado         → 'ignorado_antigo'
--  3. occurred_at IGUAL ao último estado (empate)   → regra própria de cada entidade:
--       pagamentos: transição permitida aplica; estado anterior na ordem → 'ignorado_empate';
--         estados NÃO comparáveis (confirmado × cancelado; estornado × cancelado) →
--         'conflito_revisao': pagamento 'em_revisao' + payment_conflicts + auditoria;
--       assinaturas: mesmo status aplica; status diferente NÃO é escolhido em silêncio:
--         'empate_revisao' + needs_review + auditoria (precedência entre status: PENDENTE).
--  4. occurred_at posterior                         → aplica (pagamentos: só transição permitida).
-- Todo resultado fica em provider_event_applications e no próprio evento.

-- Aplica estado vindo de evento AUTENTICADO do provedor. Idempotente, ignora
-- eventos antigos e ativa SEM cobertura parcial: a ativação ocorre em bloco
-- protegido (subtransação); conflito desfaz só o bloco e é registrado de forma
-- persistente na transação principal.
create function private.apply_subscription_state(
  p_subscription_id           uuid,
  p_event_pk                  bigint,
  p_new_status                public.subscription_status,
  p_period_start              timestamptz default null,
  p_period_end                timestamptz default null,
  p_cancel_at_period_end      boolean default null,
  p_provider_subscription_id  text default null,
  p_provider_customer_id      text default null,
  p_checkout_expires_at       timestamptz default null
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_event public.payment_provider_events%rowtype;
  v_sub public.subscriptions%rowtype;
  v_subscriber uuid;
  v_was_current boolean;
  v_is_current boolean;
  v_kind text;
  v_conflict_sub uuid;
  v_conflict_store uuid;
  v_result text;
begin
  select * into v_event from public.payment_provider_events where id = p_event_pk;
  if not found then
    raise exception 'Evento inexistente' using errcode = 'P0002';
  end if;

  select subscriber_id into v_subscriber from public.subscriptions where id = p_subscription_id;
  if v_subscriber is null then
    raise exception 'Assinatura inexistente' using errcode = 'P0002';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('billing:' || v_subscriber::text, 0));
  select * into v_sub from public.subscriptions where id = p_subscription_id for update;

  if v_sub.provider <> v_event.provider then
    raise exception 'Evento de outro provedor' using errcode = '22023';
  end if;

  -- 1. Reivindicação (idempotência pela PK, também sob concorrência).
  if not private.claim_provider_event(v_event.id, 'subscription', v_sub.id::text) then
    return 'ignorado_repetido';
  end if;

  -- 2. Evento mais antigo que o último estado aplicado.
  if v_sub.provider_state_at is not null and v_event.occurred_at < v_sub.provider_state_at then
    return private.finish_provider_event(v_event.id, 'subscription', v_sub.id::text, 'ignorado_antigo');
  end if;

  -- 3. Empate de occurred_at com outro evento e status diferente: revisão manual.
  if v_sub.provider_state_at is not null and v_event.occurred_at = v_sub.provider_state_at
     and p_new_status <> v_sub.status then
    update public.subscriptions set needs_review = true where id = v_sub.id;
    perform private.audit(null, 'subscription.event_tie', 'subscription', v_sub.id::text,
            jsonb_build_object('event', v_event.id, 'current_status', v_sub.status,
                               'event_status', p_new_status, 'occurred_at', v_event.occurred_at));
    return private.finish_provider_event(v_event.id, 'subscription', v_sub.id::text, 'empate_revisao');
  end if;

  v_was_current := v_sub.status in ('ativa', 'inadimplente');
  v_is_current := p_new_status in ('ativa', 'inadimplente');

  perform set_config('app.billing_apply', 'on', true);

  if v_is_current and not v_was_current then
    -- Pré-checagem explícita (caminho normal, sem exceção)
    if private.has_open_deletion_request(v_sub.subscriber_id) then
      v_kind := 'exclusao_solicitada';
    elsif v_sub.store_id is not null and exists (
      select 1 from public.stores where id = v_sub.store_id and deleted_at is not null
    ) then
      v_kind := 'loja_indisponivel';
      v_conflict_store := v_sub.store_id;
    else
      select c.subscription_id, c.store_id into v_conflict_sub, v_conflict_store
        from public.store_billing_coverage c
       where c.store_id in (select private.subscription_target_stores(v_sub.id))
         and c.subscription_id <> v_sub.id
       limit 1;
      if v_conflict_sub is not null then
        v_kind := 'cobertura_sobreposta';
      end if;
    end if;

    if v_kind is null then
      begin
        insert into public.store_billing_coverage (store_id, subscription_id)
        select t, v_sub.id from private.subscription_target_stores(v_sub.id) t;

        update public.subscriptions
           set status = p_new_status,
               current_period_start = coalesce(p_period_start, current_period_start),
               current_period_end = coalesce(p_period_end, current_period_end),
               cancel_at_period_end = coalesce(p_cancel_at_period_end, cancel_at_period_end),
               provider_subscription_id = coalesce(provider_subscription_id, p_provider_subscription_id),
               provider_customer_id = coalesce(p_provider_customer_id, provider_customer_id),
               provider_state_at = v_event.occurred_at,
               last_event_id = v_event.id,
               needs_review = false
         where id = v_sub.id;
      exception when unique_violation then
        v_kind := 'violacao_unicidade';
      end;
    end if;

    if v_kind is not null then
      update public.subscriptions
         set needs_review = true,
             provider_subscription_id = coalesce(provider_subscription_id, p_provider_subscription_id),
             provider_customer_id = coalesce(p_provider_customer_id, provider_customer_id),
             provider_state_at = v_event.occurred_at,
             last_event_id = v_event.id
       where id = v_sub.id;
      insert into public.subscription_conflicts (subscription_id, conflicting_subscription_id, store_id, kind, event_id)
      values (v_sub.id, v_conflict_sub, v_conflict_store, v_kind, v_event.id);
      perform private.audit(null, 'subscription.activation_conflict', 'subscription', v_sub.id::text,
              jsonb_build_object('kind', v_kind, 'conflicting_subscription', v_conflict_sub,
                                 'store', v_conflict_store, 'event', v_event.id));
      v_result := 'conflito';
    else
      v_result := 'aplicado';
    end if;
  else
    if v_was_current and not v_is_current then
      delete from public.store_billing_coverage where subscription_id = v_sub.id;
    end if;
    update public.subscriptions
       set status = p_new_status,
           current_period_start = coalesce(p_period_start, current_period_start),
           current_period_end = coalesce(p_period_end, current_period_end),
           cancel_at_period_end = coalesce(p_cancel_at_period_end, cancel_at_period_end),
           canceled_at = case when p_new_status = 'cancelada' and v_sub.status <> 'cancelada' then now() else canceled_at end,
           provider_subscription_id = coalesce(provider_subscription_id, p_provider_subscription_id),
           provider_customer_id = coalesce(p_provider_customer_id, provider_customer_id),
           checkout_expires_at = coalesce(p_checkout_expires_at, checkout_expires_at),
           provider_state_at = v_event.occurred_at,
           last_event_id = v_event.id
     where id = v_sub.id;
    v_result := 'aplicado';
  end if;

  perform set_config('app.billing_apply', 'off', true);
  return private.finish_provider_event(v_event.id, 'subscription', v_sub.id::text, v_result);
end;
$$;

-- Pagamentos a partir de eventos autenticados. Mesmo critério de ordenação das
-- assinaturas (bloco acima). Particularidades:
--  * lock por pagamento (provedor + id) ANTES da leitura: serializa entregas
--    simultâneas, inclusive do primeiro evento de um pagamento ainda inexistente;
--  * reivindicação pela PK antes de qualquer alteração (idempotência);
--  * empate entre estados não comparáveis → conflito para revisão manual: o
--    pagamento fica 'em_revisao' e nenhum dos dois estados é escolhido;
--  * pagamento em revisão não recebe novos estados até a resolução ('retido_revisao');
--  * transição proibida num evento posterior não aborta o webhook ('transicao_invalida').
create function private.apply_payment_state(
  p_event_pk             bigint,
  p_subscription_id      uuid,
  p_provider_payment_id  text,
  p_amount               numeric,
  p_status               public.payment_status,
  p_paid_at              timestamptz default null,
  p_due_at               timestamptz default null
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_event public.payment_provider_events%rowtype;
  v_pay public.payments%rowtype;
  v_exists boolean;
  v_conflict bigint;
begin
  select * into v_event from public.payment_provider_events where id = p_event_pk;
  if not found then
    raise exception 'Evento inexistente' using errcode = 'P0002';
  end if;
  if p_status = 'em_revisao' then
    raise exception 'Estado de pagamento inválido para evento do provedor' using errcode = '22023';
  end if;

  perform pg_advisory_xact_lock(hashtextextended('payment:' || v_event.provider || ':' || p_provider_payment_id, 0));
  select * into v_pay from public.payments
   where provider = v_event.provider and provider_payment_id = p_provider_payment_id
   for update;
  v_exists := found;

  -- 1. Reivindicação (idempotência pela PK, também sob concorrência).
  if not private.claim_provider_event(v_event.id, 'payment', p_provider_payment_id) then
    return 'ignorado_repetido';
  end if;

  if not v_exists then
    insert into public.payments (subscription_id, provider, provider_payment_id, amount, status,
                                 paid_at, due_at, provider_state_at, confirmed_event_id, last_event_id)
    values (p_subscription_id, v_event.provider, p_provider_payment_id, p_amount, p_status,
            p_paid_at, p_due_at, v_event.occurred_at,
            case when p_status = 'confirmado' then v_event.id end, v_event.id);
    return private.finish_provider_event(v_event.id, 'payment', p_provider_payment_id, 'aplicado');
  end if;

  -- 2. Evento mais antigo que o último estado aplicado.
  if v_pay.provider_state_at is not null and v_event.occurred_at < v_pay.provider_state_at then
    return private.finish_provider_event(v_event.id, 'payment', p_provider_payment_id, 'ignorado_antigo');
  end if;

  -- Pagamento em revisão: nada é aplicado até a resolução administrativa.
  if v_pay.status = 'em_revisao' then
    perform private.audit(null, 'payment.event_held', 'payment', v_pay.id::text,
            jsonb_build_object('event', v_event.id, 'event_status', p_status, 'occurred_at', v_event.occurred_at));
    return private.finish_provider_event(v_event.id, 'payment', p_provider_payment_id, 'retido_revisao');
  end if;

  -- 3/4. Mesmo status (atualiza dados) ou transição permitida: aplica.
  if p_status = v_pay.status or private.payment_transition_allowed(v_pay.status, p_status) then
    update public.payments
       set status = p_status,
           paid_at = coalesce(p_paid_at, paid_at),
           due_at = coalesce(p_due_at, due_at),
           provider_state_at = greatest(v_event.occurred_at, provider_state_at),
           confirmed_event_id = case when p_status = 'confirmado' and status <> 'confirmado' then v_event.id else confirmed_event_id end,
           last_event_id = v_event.id
     where id = v_pay.id;
    return private.finish_provider_event(v_event.id, 'payment', p_provider_payment_id, 'aplicado');
  end if;

  -- 3. Empate com transição não aplicável.
  if v_event.occurred_at = v_pay.provider_state_at then
    -- Estado anterior na ordem (ex.: pendente chegando depois de confirmado): já superado.
    if private.payment_status_reachable(p_status, v_pay.status) then
      return private.finish_provider_event(v_event.id, 'payment', p_provider_payment_id, 'ignorado_empate');
    end if;
    -- Estados não comparáveis (ex.: confirmado × cancelado): conflito, sem escolher.
    if not private.payment_status_reachable(v_pay.status, p_status) then
      insert into public.payment_conflicts (payment_id, current_event_id, current_status, current_paid_at,
                                            event_id, event_status, event_paid_at, occurred_at)
      values (v_pay.id, v_pay.last_event_id, v_pay.status, v_pay.paid_at,
              v_event.id, p_status, p_paid_at, v_event.occurred_at)
      returning id into v_conflict;
      perform set_config('app.payment_review', 'on', true);
      update public.payments set status = 'em_revisao' where id = v_pay.id;
      perform set_config('app.payment_review', 'off', true);
      perform private.audit(null, 'payment.state_conflict', 'payment', v_pay.id::text,
              jsonb_build_object('conflict', v_conflict,
                                 'current_event', v_pay.last_event_id, 'current_status', v_pay.status,
                                 'event', v_event.id, 'event_status', p_status,
                                 'occurred_at', v_event.occurred_at));
      return private.finish_provider_event(v_event.id, 'payment', p_provider_payment_id, 'conflito_revisao');
    end if;
  end if;

  -- 4. Evento posterior (ou empate) com transição proibida: registrado, sem alterar.
  return private.finish_provider_event(v_event.id, 'payment', p_provider_payment_id, 'transicao_invalida');
end;
$$;

-- Resolução ADMINISTRATIVA de conflito de pagamento. O administrador, depois de
-- conferir a situação real no provedor, escolhe UM dos dois estados registrados no
-- conflito; nenhuma regra automática decide. Justificativa obrigatória (fica no
-- conflito; a auditoria guarda a decisão sem o texto livre). O banco não comunica
-- nada ao provedor.
create function public.admin_resolve_payment_conflict(p_conflict_id bigint, p_status public.payment_status, p_notes text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin uuid := private.current_profile_id();
  v_c public.payment_conflicts%rowtype;
  v_chosen_event bigint;
  v_paid_at timestamptz;
begin
  if not private.is_admin() then
    raise exception 'Acesso negado' using errcode = '42501';
  end if;
  if coalesce(trim(p_notes), '') = '' then
    raise exception 'Justificativa obrigatória' using errcode = '22023';
  end if;

  select * into v_c from public.payment_conflicts where id = p_conflict_id for update;
  if not found or v_c.resolved_at is not null then
    raise exception 'Conflito não encontrado ou já resolvido' using errcode = 'P0002';
  end if;
  if p_status is distinct from v_c.current_status and p_status is distinct from v_c.event_status then
    raise exception 'A decisão deve ser um dos estados em conflito' using errcode = '22023';
  end if;

  v_chosen_event := case when p_status = v_c.current_status then v_c.current_event_id else v_c.event_id end;
  v_paid_at := case when p_status = v_c.current_status then v_c.current_paid_at else v_c.event_paid_at end;
  if p_status = 'confirmado' and (v_chosen_event is null or v_paid_at is null) then
    raise exception 'Confirmação sem evento ou data de pagamento registrados: conferir no provedor' using errcode = '55000';
  end if;

  perform pg_advisory_xact_lock(hashtextextended('payment:' || (select provider || ':' || provider_payment_id from public.payments where id = v_c.payment_id), 0));
  perform set_config('app.payment_review', 'on', true);
  update public.payments
     set status = p_status,
         paid_at = case when p_status = 'confirmado' then v_paid_at else paid_at end,
         confirmed_event_id = case when p_status = 'confirmado' then v_chosen_event else confirmed_event_id end,
         last_event_id = coalesce(v_chosen_event, last_event_id)
   where id = v_c.payment_id and status = 'em_revisao';
  if not found then
    raise exception 'Pagamento não está em revisão' using errcode = '55000';
  end if;
  perform set_config('app.payment_review', 'off', true);

  update public.payment_conflicts
     set resolved_at = now(), resolved_by = v_admin, resolution_status = p_status, resolution_notes = p_notes
   where id = p_conflict_id;
  perform private.audit(v_admin, 'payment.conflict_resolved', 'payment', v_c.payment_id::text,
          jsonb_build_object('conflict', p_conflict_id, 'status', p_status, 'event', v_chosen_event));
end;
$$;

-- Ações no provedor: conclusão informada pelo worker do servidor.
create function private.complete_provider_action(p_action_id bigint, p_success boolean, p_error text default null)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.provider_action_requests
     set status = case when p_success then 'concluida'::public.provider_action_status else 'falhou'::public.provider_action_status end,
         completed_at = case when p_success then now() end,
         attempts = attempts + 1,
         last_error = case when p_success then null else p_error end
   where id = p_action_id and status <> 'concluida'
$$;

-- Regularização de inadimplência: MESMA assinatura, sem novo checkout.
-- Devolve os identificadores para o servidor obter, no provedor, o link da
-- fatura em aberto ou a sessão do portal do cliente.
create function public.request_recovery(p_subscription_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := private.current_profile_id();
  v_sub public.subscriptions%rowtype;
  v_limit jsonb := private.setting('recovery_rate_limit');
begin
  if v_me is null then
    raise exception 'Acesso negado' using errcode = '42501';
  end if;
  select * into v_sub from public.subscriptions where id = p_subscription_id and subscriber_id = v_me;
  if not found then
    raise exception 'Acesso negado' using errcode = '42501';
  end if;
  if private.has_open_deletion_request(v_me) then
    raise exception 'Exclusão de conta em andamento' using errcode = '42501';
  end if;
  if v_sub.status <> 'inadimplente' then
    raise exception 'Assinatura não está inadimplente' using errcode = '55000';
  end if;
  if v_limit is not null and (
    select count(*) from public.audit_logs
    where actor_id = v_me and action = 'subscription.recovery_requested'
      and created_at > now() - make_interval(secs => (v_limit ->> 'window_seconds')::integer)
  ) >= (v_limit ->> 'max_events')::integer then
    raise exception 'Muitas solicitações. Tente mais tarde.' using errcode = '53400';
  end if;

  perform private.audit(v_me, 'subscription.recovery_requested', 'subscription', v_sub.id::text, '{}'::jsonb);
  return jsonb_build_object(
    'subscription_id', v_sub.id,
    'provider', v_sub.provider,
    'provider_subscription_id', v_sub.provider_subscription_id,
    'provider_customer_id', v_sub.provider_customer_id
  );
end;
$$;

-- Lojas novas herdam a cobertura da assinatura de conta corrente.
create function private.stores_billing_on_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_sub uuid;
begin
  perform pg_advisory_xact_lock(hashtextextended('billing:' || new.owner_id::text, 0));
  select id into v_sub from public.subscriptions
   where subscriber_id = new.owner_id and store_id is null and status in ('ativa', 'inadimplente');
  if v_sub is not null then
    insert into public.store_billing_coverage (store_id, subscription_id) values (new.id, v_sub);
  end if;
  return null;
end;
$$;

create trigger stores_billing_on_insert
  after insert on public.stores
  for each row execute function private.stores_billing_on_insert();

-- Exclusão lógica de loja: libera cobertura de conta; bloqueia se a loja tem
-- assinatura própria corrente ou pendente.
create function private.stores_billing_on_delete()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.deleted_at is null and new.deleted_at is not null then
    perform pg_advisory_xact_lock(hashtextextended('billing:' || new.owner_id::text, 0));
    if exists (
      select 1 from public.subscriptions
      where store_id = new.id and status in ('ativa', 'inadimplente', 'pendente')
    ) then
      raise exception 'Loja com assinatura própria vigente, inadimplente ou pendente não pode ser excluída' using errcode = '55000';
    end if;
    delete from public.store_billing_coverage where store_id = new.id;
  end if;
  return null;
end;
$$;

create trigger stores_billing_on_delete
  after update of deleted_at on public.stores
  for each row execute function private.stores_billing_on_delete();
