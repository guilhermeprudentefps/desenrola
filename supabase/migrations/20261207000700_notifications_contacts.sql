-- =====================================================================
-- 0700 | Notificações e eventos de contato
-- =====================================================================
create table public.notifications (
  id                 uuid primary key default gen_random_uuid(),
  recipient_id       uuid not null references public.profiles (id) on delete restrict,
  type               public.notification_type not null,
  opportunity_id     uuid references public.opportunities (id) on delete restrict,
  store_id           uuid references public.stores (id) on delete restrict,
  title              text not null check (char_length(title) <= 120),
  body               text not null check (char_length(body) <= 500),
  -- Entrega push (worker do servidor; provedor de push: PENDENTE).
  delivery_status    public.delivery_status not null default 'pendente',
  delivery_attempts  smallint not null default 0 check (delivery_attempts >= 0),
  delivered_at       timestamptz,
  last_error         text,
  read_at            timestamptz,
  created_at         timestamptz not null default now(),
  check (type <> 'nova_oportunidade' or opportunity_id is not null)
);
alter table public.notifications enable row level security;

-- Um aviso por (motoboy, oportunidade).
create unique index notifications_once_per_opportunity
  on public.notifications (recipient_id, opportunity_id) where type = 'nova_oportunidade';
create index notifications_recipient_idx on public.notifications (recipient_id, created_at desc);
create index notifications_pending_idx on public.notifications (created_at) where delivery_status = 'pendente';
create index notifications_opportunity_idx on public.notifications (opportunity_id) where opportunity_id is not null;
create index notifications_store_idx on public.notifications (store_id) where store_id is not null;

-- Publicação: um único INSERT cria os avisos de TODOS os interessados ativos
-- elegíveis (conta ativa), sem ordenação nem prioridade.
create function private.notify_interested_couriers()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.notifications (recipient_id, type, opportunity_id, store_id, title, body)
  select i.courier_id, 'nova_oportunidade', new.id, new.store_id,
         'Nova oportunidade', s.name || ' publicou uma nova oportunidade.'
  from public.interests i
  join public.profiles p on p.id = i.courier_id and p.status = 'ativo'
  join public.stores s on s.id = new.store_id
  where i.store_id = new.store_id and i.removed_at is null
  on conflict do nothing;
  return null;
end;
$$;

create trigger opportunities_notify_interested
  after insert on public.opportunities
  for each row execute function private.notify_interested_couriers();

-- Tentativas de contato (cliques). NÃO são contratações.
create table public.contact_events (
  id                 uuid primary key default gen_random_uuid(),
  actor_id           uuid references public.profiles (id) on delete restrict,
  actor_store_id     uuid references public.stores (id) on delete restrict,   -- loja em nome da qual o lojista agiu
  target_kind        public.contact_target not null,
  target_courier_id  uuid references public.profiles (id) on delete restrict,
  target_store_id    uuid references public.stores (id) on delete restrict,
  opportunity_id     uuid references public.opportunities (id) on delete restrict,
  channel            public.contact_channel not null,
  context            public.contact_context not null,
  created_at         timestamptz not null default now(),
  check (
    (target_kind = 'motoboy' and target_store_id is null and target_courier_id is not null)
    or (target_kind = 'estabelecimento' and target_courier_id is null and target_store_id is not null)
  )
);
alter table public.contact_events enable row level security;

create index contact_events_actor_idx on public.contact_events (actor_id, created_at desc);
create index contact_events_actor_store_idx on public.contact_events (actor_store_id) where actor_store_id is not null;
create index contact_events_store_idx on public.contact_events (target_store_id, created_at desc) where target_store_id is not null;
create index contact_events_courier_idx on public.contact_events (target_courier_id, created_at desc) where target_courier_id is not null;
create index contact_events_opportunity_idx on public.contact_events (opportunity_id) where opportunity_id is not null;
create index contact_events_created_idx on public.contact_events (created_at desc);

-- Única forma de obter um número: valida publicação, permissão e limite
-- técnico (configurável), e registra o evento na mesma transação.
--  * Contato de loja: usuário ativo autenticado; loja precisa estar pública.
--  * Contato de motoboy: admin, ou lojista agindo por uma loja SUA com acesso pago.
create function public.request_contact(
  p_target_kind     public.contact_target,
  p_target_id       uuid,
  p_channel         public.contact_channel,
  p_context         public.contact_context,
  p_opportunity_id  uuid default null,
  p_actor_store_id  uuid default null
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := private.current_profile_id();
  v_role public.user_role := private.current_app_role();
  v_limit jsonb := private.setting('contact_rate_limit');
  v_number text;
begin
  if v_me is null then
    raise exception 'Acesso negado' using errcode = '42501';
  end if;

  if p_actor_store_id is not null and not private.owns_store(p_actor_store_id) then
    raise exception 'Loja de origem inválida' using errcode = '42501';
  end if;

  if v_limit is not null and (
    select count(*) from public.contact_events
    where actor_id = v_me
      and created_at > now() - make_interval(secs => (v_limit ->> 'window_seconds')::integer)
  ) >= (v_limit ->> 'max_events')::integer then
    raise exception 'Muitas solicitações de contato. Tente mais tarde.' using errcode = '53400';
  end if;

  if p_target_kind = 'estabelecimento' then
    if not private.store_is_public(p_target_id) then
      raise exception 'Contato não disponível' using errcode = 'P0002';
    end if;
    select case
             when p_channel = 'whatsapp' and s.show_whatsapp then sp.whatsapp
             when p_channel = 'telefone' and s.show_phone then sp.phone
           end
      into v_number
    from public.stores s
    left join public.store_private sp on sp.store_id = s.id
    where s.id = p_target_id;

    if p_opportunity_id is not null and not exists (
      select 1 from public.opportunities o
      where o.id = p_opportunity_id and o.store_id = p_target_id
        and o.status = 'aberta' and (o.expires_at is null or o.expires_at > now())
    ) then
      raise exception 'Oportunidade indisponível para contato' using errcode = '22023';
    end if;
  else
    if v_role = 'lojista' then
      if p_actor_store_id is null or not private.store_has_paid_access(p_actor_store_id) then
        raise exception 'Assinatura ativa necessária' using errcode = '42501';
      end if;
    elsif v_role <> 'admin' then
      raise exception 'Acesso negado' using errcode = '42501';
    end if;
    if p_opportunity_id is not null then
      raise exception 'Contexto de oportunidade não se aplica a motoboy' using errcode = '22023';
    end if;

    select case
             when p_channel = 'whatsapp' and c.show_whatsapp then p.phone
             when p_channel = 'telefone' and c.show_phone then p.phone
           end
      into v_number
    from public.courier_profiles c
    join public.profiles p on p.id = c.user_id and p.status = 'ativo'
    where c.user_id = p_target_id;
  end if;

  if v_number is null then
    raise exception 'Contato não disponível' using errcode = 'P0002';
  end if;

  insert into public.contact_events (actor_id, actor_store_id, target_kind, target_courier_id, target_store_id,
                                     opportunity_id, channel, context)
  values (v_me, p_actor_store_id, p_target_kind,
          case when p_target_kind = 'motoboy' then p_target_id end,
          case when p_target_kind = 'estabelecimento' then p_target_id end,
          p_opportunity_id, p_channel, p_context);
  return v_number;
end;
$$;
