-- =====================================================================
-- 1400 | PROPOSTA (em revisão): leitura controlada das filas pelos workers
--
-- O service_role não tem SELECT direto em provider_action_requests,
-- account_deletion_requests e account_deletion_files (decisão 03B: nenhum GRANT
-- de SELECT nessas tabelas). Os workers leem por estas funções, que:
--   * devolvem só as colunas necessárias para a próxima ação do worker;
--   * REIVINDICAM as tarefas com prazo (lease) e token, de forma segura sob
--     concorrência: FOR UPDATE SKIP LOCKED na fila + PK em private.worker_claims;
--   * exigem o token válido para listar os arquivos de uma exclusão.
--
-- Reivindicações ficam em private.worker_claims (sem grants, RLS ligada), e não
-- em colunas novas das filas: as tabelas aprovadas não mudam e o token não fica
-- visível a quem lê as filas pela RLS (admin).
--
-- Semântica:
--   * uma tarefa com reivindicação vigente (claimed_until > now()) não é entregue
--     a outro worker; vencido o prazo, pode ser reivindicada de novo (novo token);
--   * o token antigo deixa de valer assim que outro worker reivindica;
--   * as chamadas externas (provedor, Storage, Auth) acontecem FORA do banco:
--     devem ser idempotentes (ex.: chave de idempotência = id da ação), porque
--     um worker lento pode agir depois de vencido o prazo.
-- =====================================================================

create table private.worker_claims (
  queue          text not null check (queue in ('provider_action', 'account_deletion')),
  task_key       text not null check (char_length(task_key) between 1 and 80),
  claim_token    uuid not null,
  claimed_by     text not null check (char_length(claimed_by) between 1 and 80),
  claimed_at     timestamptz not null default now(),
  claimed_until  timestamptz not null,
  primary key (queue, task_key),
  check (claimed_until > claimed_at)
);
alter table private.worker_claims enable row level security;
-- Sem políticas e sem grants: só funções SECURITY DEFINER (dono postgres) acessam.

-- Validação comum dos parâmetros de reivindicação.
create function private.worker_claim_params_ok(p_worker text, p_limit integer, p_lease interval)
returns void
language plpgsql
immutable
set search_path = ''
as $$
begin
  if p_worker is null or char_length(trim(p_worker)) not between 1 and 80 then
    raise exception 'Identificação do worker inválida' using errcode = '22023';
  end if;
  if p_limit is null or p_limit not between 1 and 100 then
    raise exception 'Limite deve estar entre 1 e 100' using errcode = '22023';
  end if;
  if p_lease is null or p_lease < interval '30 seconds' or p_lease > interval '1 hour' then
    raise exception 'Prazo da reivindicação deve estar entre 30 segundos e 1 hora' using errcode = '22023';
  end if;
end;
$$;

-- ---------------------------------------------------------------------
-- Pedidos ao provedor (cancelar checkout, não renovar)
-- ---------------------------------------------------------------------
create function private.claim_provider_actions(p_worker text, p_limit integer default 10,
                                                p_lease interval default interval '5 minutes')
returns table (action_id bigint, claim_token uuid, action public.provider_action, provider text,
               provider_subscription_id text, checkout_key text, attempts integer)
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.worker_claim_params_ok(p_worker, p_limit, p_lease);
  return query
  with cand as (
    select r.id
      from public.provider_action_requests r
     where r.status = 'pendente'
       and not exists (select 1 from private.worker_claims c
                        where c.queue = 'provider_action' and c.task_key = r.id::text and c.claimed_until > now())
     order by r.requested_at, r.id
     limit p_limit
       for update of r skip locked
  ), claimed as (
    insert into private.worker_claims as w (queue, task_key, claim_token, claimed_by, claimed_until)
    select 'provider_action', cand.id::text, gen_random_uuid(), trim(p_worker), now() + p_lease from cand
    on conflict (queue, task_key) do update
      set claim_token = excluded.claim_token, claimed_by = excluded.claimed_by,
          claimed_at = now(), claimed_until = excluded.claimed_until
    returning w.task_key, w.claim_token
  )
  select r.id, cl.claim_token, r.action, s.provider, s.provider_subscription_id,
         s.idempotency_key, r.attempts
    from claimed cl
    join public.provider_action_requests r on r.id = cl.task_key::bigint
    join public.subscriptions s on s.id = r.subscription_id
   order by r.requested_at, r.id;
end;
$$;

-- Conclusão exigindo o token: um worker com prazo vencido e já substituído não conclui.
create function private.complete_claimed_provider_action(p_action_id bigint, p_claim_token uuid,
                                                         p_success boolean, p_error text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from private.worker_claims
   where queue = 'provider_action' and task_key = p_action_id::text and claim_token = p_claim_token;
  if not found then
    raise exception 'Tarefa não reivindicada por este worker' using errcode = '55000';
  end if;
  perform private.complete_provider_action(p_action_id, p_success, left(p_error, 500));
end;
$$;

-- ---------------------------------------------------------------------
-- Exclusão de conta (bloqueio e remoção no Auth, limpeza de Storage)
-- Etapas tratadas pelo worker: 'pendente' (bloquear no Auth e anonimizar),
-- 'dados_anonimizados' (remover arquivos) e 'arquivos_removidos' (remover no Auth).
-- 'aguardando_cancelamento' depende do provedor e não é entregue.
-- ---------------------------------------------------------------------
create function private.claim_deletion_tasks(p_worker text, p_limit integer default 10,
                                              p_lease interval default interval '10 minutes')
returns table (request_id uuid, claim_token uuid, stage public.deletion_stage,
               auth_user_id uuid, auth_banned boolean, attempts integer)
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.worker_claim_params_ok(p_worker, p_limit, p_lease);
  return query
  with cand as (
    select r.id
      from public.account_deletion_requests r
     where r.completed_at is null
       and r.stage in ('pendente', 'dados_anonimizados', 'arquivos_removidos')
       and (r.next_attempt_at is null or r.next_attempt_at <= now())
       and not exists (select 1 from private.worker_claims c
                        where c.queue = 'account_deletion' and c.task_key = r.id::text and c.claimed_until > now())
     order by coalesce(r.next_attempt_at, r.requested_at), r.id
     limit p_limit
       for update of r skip locked
  ), claimed as (
    insert into private.worker_claims as w (queue, task_key, claim_token, claimed_by, claimed_until)
    select 'account_deletion', cand.id::text, gen_random_uuid(), trim(p_worker), now() + p_lease from cand
    on conflict (queue, task_key) do update
      set claim_token = excluded.claim_token, claimed_by = excluded.claimed_by,
          claimed_at = now(), claimed_until = excluded.claimed_until
    returning w.task_key, w.claim_token
  )
  select r.id, cl.claim_token, r.stage,
         -- o id do Auth só é entregue nas etapas que precisam dele
         case when r.stage in ('pendente', 'arquivos_removidos') then p.auth_user_id end,
         r.auth_banned_at is not null, r.attempts
    from claimed cl
    join public.account_deletion_requests r on r.id = cl.task_key::uuid
    join public.profiles p on p.id = r.profile_id
   order by coalesce(r.next_attempt_at, r.requested_at), r.id;
end;
$$;

-- Arquivos pendentes de uma exclusão: exige token vigente e etapa de limpeza.
create function private.list_deletion_files(p_request_id uuid, p_claim_token uuid, p_limit integer default 100)
returns table (bucket text, path text)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if p_limit is null or p_limit not between 1 and 1000 then
    raise exception 'Limite deve estar entre 1 e 1000' using errcode = '22023';
  end if;
  if not exists (select 1 from private.worker_claims c
                  where c.queue = 'account_deletion' and c.task_key = p_request_id::text
                    and c.claim_token = p_claim_token and c.claimed_until > now()) then
    raise exception 'Tarefa não reivindicada por este worker ou prazo vencido' using errcode = '55000';
  end if;
  if not exists (select 1 from public.account_deletion_requests r
                  where r.id = p_request_id and r.completed_at is null and r.stage = 'dados_anonimizados') then
    raise exception 'A exclusão não está na etapa de limpeza de arquivos' using errcode = '55000';
  end if;
  return query
    select f.bucket, f.path
      from public.account_deletion_files f
     where f.request_id = p_request_id and f.deleted_at is null
     order by f.bucket, f.path
     limit p_limit;
end;
$$;

-- Libera a reivindicação ao terminar uma etapa (sem esperar o prazo vencer).
create function private.release_deletion_task(p_request_id uuid, p_claim_token uuid)
returns boolean
language sql
security definer
set search_path = ''
as $$
  with d as (
    delete from private.worker_claims
     where queue = 'account_deletion' and task_key = p_request_id::text and claim_token = p_claim_token
    returning 1
  )
  select exists (select 1 from d)
$$;

-- Somente o servidor executa.
revoke execute on function private.worker_claim_params_ok(text, integer, interval),
  private.claim_provider_actions(text, integer, interval),
  private.complete_claimed_provider_action(bigint, uuid, boolean, text),
  private.claim_deletion_tasks(text, integer, interval),
  private.list_deletion_files(uuid, uuid, integer),
  private.release_deletion_task(uuid, uuid)
  from public, anon, authenticated;
grant execute on function private.claim_provider_actions(text, integer, interval),
  private.complete_claimed_provider_action(bigint, uuid, boolean, text),
  private.claim_deletion_tasks(text, integer, interval),
  private.list_deletion_files(uuid, uuid, integer),
  private.release_deletion_task(uuid, uuid)
  to service_role;
