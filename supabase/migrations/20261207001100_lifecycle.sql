-- =====================================================================
-- 1100 | Ciclo de vida: exclusão de conta por anonimização (idempotente e
-- retomável), anonimização de lojas e categorias de retenção (sem prazos).
--
-- Fluxo:
--  0. request_account_deletion()  (titular)
--     - cancela checkouts pendentes + pede ao provedor "cancelar_checkout";
--     - pede ao provedor a NÃO renovação ("cancelar_renovacao") das assinaturas correntes;
--     - com assinatura ativa/inadimplente: estágio 'aguardando_cancelamento'
--       (conta ativa só para leitura e gestão da assinatura; tudo que é pago
--       e a presença pública ficam bloqueados por has_open_deletion_request);
--     - sem assinatura: estágio 'pendente' + conta 'exclusao_pendente' (acesso revogado).
--  0b. Confirmação AUTENTICADA do provedor (apply_subscription_state) encerrando a
--      última assinatura → gatilho libera: 'pendente' + 'exclusao_pendente'.
--  1. Servidor bloqueia o login no Auth → mark_deletion_auth_banned().
--  2. anonymize_account()  (transação única; repetível).
--  3. Servidor remove arquivos pela API do Storage → mark_deletion_file();
--     sem pendências → 'arquivos_removidos' + conta 'excluido'.
--  4. Servidor apaga o usuário do Auth → FK zera auth_user_id → gatilho conclui.
-- =====================================================================

create table public.account_deletion_files (
  request_id  uuid not null references public.account_deletion_requests (id) on delete restrict,
  bucket      text not null check (bucket in ('courier-photos', 'store-media')),
  path        text not null,
  deleted_at  timestamptz,
  attempts    integer not null default 0 check (attempts >= 0),
  last_error  text,
  primary key (request_id, bucket, path)
);
alter table public.account_deletion_files enable row level security;

create index account_deletion_files_pending_idx on public.account_deletion_files (request_id) where deleted_at is null;

-- Categorias de retenção. Prazos NULOS = sem expurgo automático até decisão jurídica.
create table private.retention_policies (
  category          text primary key,
  description       text not null,
  legal_basis       text,
  retention_period  interval,
  approved_at       timestamptz
);
alter table private.retention_policies enable row level security;

insert into private.retention_policies (category, description) values
  ('contas_anonimizadas',     'Perfil pseudônimo após exclusão (profiles anonimizados)'),
  ('aceites_termos',          'Evidência de aceite de Termos/Política (terms_acceptances)'),
  ('eventos_contato',         'Tentativas de contato (contact_events)'),
  ('denuncias',               'Denúncias e decisões de moderação (reports, report_moderation)'),
  ('auditoria',               'Registros administrativos (audit_logs)'),
  ('assinaturas_pagamentos',  'Assinaturas, pagamentos e histórico de status (obrigações fiscais)'),
  ('eventos_provedor',        'Conteúdo bruto de webhooks (payment_provider_events.payload)'),
  ('historico_oportunidades', 'Oportunidades encerradas/expiradas e revisões'),
  ('filas_interesse',         'Histórico de entrada/saída da fila (interests)'),
  ('notificacoes',            'Notificações operacionais (apagadas na anonimização)'),
  ('solicitacoes_exclusao',   'Registro do processo de exclusão (account_deletion_requests/files)');

-- Anonimização de loja: remove identidade comercial/pessoal e contatos;
-- preserva região e histórico comercial necessário.
create function private.anonymize_store(p_store_id uuid, p_request_id uuid default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_store public.stores%rowtype;
begin
  select * into v_store from public.stores where id = p_store_id for update;
  if not found then
    raise exception 'Loja inexistente' using errcode = 'P0002';
  end if;
  if v_store.anonymized_at is not null then
    return;
  end if;
  if exists (
    select 1 from public.subscriptions
    where store_id = p_store_id and status in ('ativa', 'inadimplente', 'pendente')
  ) then
    raise exception 'Loja com assinatura própria vigente, inadimplente ou pendente' using errcode = '55000';
  end if;

  -- Arquivos a remover pelo servidor (antes de apagar as referências).
  if p_request_id is not null then
    insert into public.account_deletion_files (request_id, bucket, path)
    select p_request_id, 'store-media', o.name
      from storage.objects o
     where o.bucket_id = 'store-media' and (storage.foldername(o.name))[1] = p_store_id::text
    union
    select p_request_id, 'store-media', v_store.logo_path where v_store.logo_path is not null
    union
    select p_request_id, 'store-media', f.storage_path from public.store_photos f where f.store_id = p_store_id
    on conflict do nothing;
  end if;

  -- Oportunidades abertas são encerradas pela transição oficial.
  perform set_config('app.opportunity_transition', 'on', true);
  update public.opportunities set status = 'encerrada' where store_id = p_store_id and status = 'aberta';
  perform set_config('app.opportunity_transition', 'off', true);

  perform set_config('app.anonymizing', 'on', true);
  -- Textos livres podem conter dados pessoais: removidos (campos estruturados ficam).
  update public.opportunities
     set description = null, remuneration = '[removido]'
   where store_id = p_store_id and (description is not null or remuneration <> '[removido]');
  update public.opportunity_revisions r
     set changes = r.changes - 'description' - 'remuneration'
   where r.opportunity_id in (select id from public.opportunities where store_id = p_store_id);

  update public.interests set removed_at = now() where store_id = p_store_id and removed_at is null;
  delete from public.notifications where store_id = p_store_id;  -- textos citam o nome da loja
  delete from public.store_photos where store_id = p_store_id;
  delete from public.store_private where store_id = p_store_id;  -- contatos, endereço, CNPJ

  update public.stores
     set name = 'Estabelecimento removido', description = null, logo_path = null,
         is_searching = false, show_phone = false, show_whatsapp = false,
         deleted_at = coalesce(deleted_at, now()), anonymized_at = now()
   where id = p_store_id;
  perform set_config('app.anonymizing', 'off', true);

  perform private.audit(null, 'store.anonymized', 'store', p_store_id::text,
          jsonb_build_object('request', p_request_id));
end;
$$;

-- Conclui a etapa de Storage quando não há arquivos pendentes.
create function private.complete_storage_cleanup(p_request_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_req public.account_deletion_requests%rowtype;
begin
  select * into v_req from public.account_deletion_requests where id = p_request_id for update;
  if not found or v_req.db_anonymized_at is null then
    return false;
  end if;
  if v_req.storage_cleaned_at is not null then
    return true;
  end if;
  if exists (select 1 from public.account_deletion_files where request_id = p_request_id and deleted_at is null) then
    return false;
  end if;

  update public.account_deletion_requests
     set storage_cleaned_at = now(), stage = 'arquivos_removidos'
   where id = p_request_id;
  perform set_config('app.audit_reason', 'exclusao_de_conta', true);
  update public.profiles set status = 'excluido' where id = v_req.profile_id and status = 'exclusao_pendente';
  return true;
end;
$$;

-- Passo 2: anonimização no banco (transação única, repetível).
create function private.anonymize_account(p_request_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_req public.account_deletion_requests%rowtype;
  v_profile public.profiles%rowtype;
  v_store uuid;
begin
  select * into v_req from public.account_deletion_requests where id = p_request_id for update;
  if not found then
    raise exception 'Solicitação inexistente' using errcode = 'P0002';
  end if;
  if v_req.db_anonymized_at is not null then
    return 'ja_anonimizado';
  end if;
  if v_req.stage <> 'pendente' then
    raise exception 'Solicitação não liberada para anonimização (estágio %)', v_req.stage using errcode = '55000';
  end if;

  select * into v_profile from public.profiles where id = v_req.profile_id for update;
  if v_profile.status <> 'exclusao_pendente' then
    raise exception 'Conta não está em exclusão pendente' using errcode = '55000';
  end if;
  if exists (
    select 1 from public.subscriptions
    where subscriber_id = v_profile.id and status in ('ativa', 'inadimplente', 'pendente')
  ) then
    raise exception 'Há assinaturas não encerradas pelo provedor' using errcode = '55000';
  end if;

  -- Arquivos do motoboy (antes de apagar as referências).
  insert into public.account_deletion_files (request_id, bucket, path)
  select p_request_id, 'courier-photos', o.name
    from storage.objects o
   where o.bucket_id = 'courier-photos' and (storage.foldername(o.name))[1] = v_profile.id::text
  union
  select p_request_id, 'courier-photos', c.photo_path
    from public.courier_profiles c where c.user_id = v_profile.id and c.photo_path is not null
  on conflict do nothing;

  for v_store in select id from public.stores where owner_id = v_profile.id and anonymized_at is null loop
    perform private.anonymize_store(v_store, p_request_id);
  end loop;

  delete from public.notifications where recipient_id = v_profile.id;
  update public.interests set removed_at = now() where courier_id = v_profile.id and removed_at is null;
  delete from public.courier_private where user_id = v_profile.id;
  delete from public.courier_profiles where user_id = v_profile.id;

  update public.profiles
     set full_name = 'Conta excluída', phone = null, phone_verified_at = null, anonymized_at = now()
   where id = v_profile.id;

  update public.account_deletion_requests
     set db_anonymized_at = now(), stage = 'dados_anonimizados', last_error = null
   where id = p_request_id;

  perform private.audit(null, 'account.anonymized', 'profile', v_profile.id::text,
          jsonb_build_object('request', p_request_id));
  perform private.complete_storage_cleanup(p_request_id);
  return 'anonimizado';
end;
$$;

-- Passo 3: resultado da remoção de cada arquivo (servidor). "Não encontrado" = sucesso.
create function private.mark_deletion_file(p_request_id uuid, p_bucket text, p_path text,
                                           p_success boolean, p_error text default null)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.account_deletion_files
     set deleted_at = case when p_success then coalesce(deleted_at, now()) else deleted_at end,
         attempts = attempts + 1,
         last_error = case when p_success then null else p_error end
   where request_id = p_request_id and bucket = p_bucket and path = p_path;
  return private.complete_storage_cleanup(p_request_id);
end;
$$;

-- Passo 1: bloqueio do login no Auth registrado pelo servidor.
create function private.mark_deletion_auth_banned(p_request_id uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.account_deletion_requests
     set auth_banned_at = coalesce(auth_banned_at, now())
   where id = p_request_id and completed_at is null
$$;

-- Falha em qualquer etapa (para retomada). Próxima tentativa definida pelo worker.
create function private.record_deletion_failure(p_request_id uuid, p_error text, p_next_attempt_at timestamptz)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.account_deletion_requests
     set attempts = attempts + 1, last_error = p_error, next_attempt_at = p_next_attempt_at
   where id = p_request_id and completed_at is null
$$;

-- Passo 4: quando o Auth apaga o usuário, a FK zera auth_user_id → conclui.
create function private.profiles_auth_unlinked()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.auth_user_id is not null and new.auth_user_id is null then
    update public.account_deletion_requests
       set auth_deleted_at = now(), completed_at = now(), stage = 'concluida'
     where profile_id = new.id and completed_at is null;
    perform private.audit(null, 'account.auth_unlinked', 'profile', new.id::text, '{}'::jsonb);
  end if;
  return null;
end;
$$;

create trigger profiles_auth_unlinked
  after update of auth_user_id on public.profiles
  for each row execute function private.profiles_auth_unlinked();

-- Passo 0: solicitação pelo titular (idempotente).
create function public.request_account_deletion()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_profile public.profiles%rowtype;
  v_req public.account_deletion_requests%rowtype;
  v_blocking integer;
  v_stage public.deletion_stage;
begin
  select * into v_profile from public.profiles where auth_user_id = (select auth.uid());
  if not found then
    raise exception 'Acesso negado' using errcode = '42501';
  end if;

  select * into v_req from public.account_deletion_requests
   where profile_id = v_profile.id and completed_at is null;
  if found then
    return jsonb_build_object('request_id', v_req.id, 'stage', v_req.stage, 'reused', true);
  end if;
  if v_profile.status not in ('ativo', 'suspenso') then
    raise exception 'Conta não elegível para nova solicitação' using errcode = '55000';
  end if;

  perform pg_advisory_xact_lock(hashtextextended('billing:' || v_profile.id::text, 0));

  -- Checkouts pendentes: cancelados aqui e encerrados no provedor pelo servidor.
  perform set_config('app.billing_apply', 'on', true);
  with canceled as (
    update public.subscriptions set status = 'cancelada', canceled_at = now()
     where subscriber_id = v_profile.id and status = 'pendente'
    returning id
  )
  insert into public.provider_action_requests (subscription_id, action, reason)
  select id, 'cancelar_checkout', 'exclusao_de_conta' from canceled
  on conflict do nothing;
  perform set_config('app.billing_apply', 'off', true);

  -- Não renovação no provedor (sem cancelamento imediato nem reembolso presumidos).
  insert into public.provider_action_requests (subscription_id, action, reason)
  select id, 'cancelar_renovacao', 'exclusao_de_conta'
    from public.subscriptions
   where subscriber_id = v_profile.id and status in ('ativa', 'inadimplente') and not cancel_at_period_end
  on conflict do nothing;

  select count(*) into v_blocking from public.subscriptions
   where subscriber_id = v_profile.id and status in ('ativa', 'inadimplente', 'pendente');

  if v_blocking > 0 then
    v_stage := 'aguardando_cancelamento';
    insert into public.account_deletion_requests (profile_id, stage)
    values (v_profile.id, v_stage) returning * into v_req;
  else
    v_stage := 'pendente';
    insert into public.account_deletion_requests (profile_id, stage, access_revoked_at)
    values (v_profile.id, v_stage, now()) returning * into v_req;
    perform set_config('app.audit_reason', 'solicitacao_de_exclusao', true);
    update public.profiles set status = 'exclusao_pendente' where id = v_profile.id;
  end if;

  perform private.audit(v_profile.id, 'account.deletion_requested', 'profile', v_profile.id::text,
          jsonb_build_object('request', v_req.id, 'stage', v_stage));
  return jsonb_build_object('request_id', v_req.id, 'stage', v_stage, 'reused', false);
end;
$$;

-- Acompanhamento pelo titular (funciona também após a revogação do acesso).
create function public.get_my_deletion_request()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
           'request_id', r.id,
           'stage', r.stage,
           'requested_at', r.requested_at,
           'completed_at', r.completed_at,
           'blocking_subscriptions', coalesce((
             select jsonb_agg(jsonb_build_object(
                      'id', s.id, 'plan', s.plan, 'status', s.status,
                      'scope', case when s.store_id is null then 'conta' else 'loja' end,
                      'current_period_end', s.current_period_end,
                      'cancel_at_period_end', s.cancel_at_period_end))
             from public.subscriptions s
             where s.subscriber_id = r.profile_id and s.status in ('ativa', 'inadimplente', 'pendente')
           ), '[]'::jsonb)
         )
  from public.account_deletion_requests r
  join public.profiles p on p.id = r.profile_id
  where p.auth_user_id = (select auth.uid())
  order by r.requested_at desc
  limit 1
$$;

-- Passo 0b: confirmação autenticada do provedor libera a anonimização.
-- O status de assinaturas só muda por apply_subscription_state (guard + flag).
create function private.subscriptions_release_deletion()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_req public.account_deletion_requests%rowtype;
begin
  if new.status in ('cancelada', 'expirada') and new.status is distinct from old.status then
    select * into v_req from public.account_deletion_requests
     where profile_id = new.subscriber_id and stage = 'aguardando_cancelamento' and completed_at is null
     for update;
    if found and not exists (
      select 1 from public.subscriptions
      where subscriber_id = new.subscriber_id and status in ('ativa', 'inadimplente', 'pendente')
    ) then
      update public.account_deletion_requests
         set stage = 'pendente', access_revoked_at = now()
       where id = v_req.id;
      perform set_config('app.audit_reason', 'cancelamento_confirmado_pelo_provedor', true);
      update public.profiles set status = 'exclusao_pendente'
       where id = new.subscriber_id and status in ('ativo', 'suspenso');
      perform private.audit(null, 'account.deletion_released', 'profile', new.subscriber_id::text,
              jsonb_build_object('request', v_req.id, 'subscription', new.id, 'event', new.last_event_id));
    end if;
  end if;
  return null;
end;
$$;

create trigger subscriptions_release_deletion
  after update of status on public.subscriptions
  for each row execute function private.subscriptions_release_deletion();

-- Privilégios desta migration ---------------------------------------------------
grant execute on function public.request_account_deletion(), public.get_my_deletion_request() to authenticated;
grant execute on all functions in schema private, public to service_role;

grant select on public.account_deletion_files to authenticated;  -- RLS: admin
create policy deletion_files_admin on public.account_deletion_files for select to authenticated
  using ((select private.is_admin()));
