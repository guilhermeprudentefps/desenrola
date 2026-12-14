-- =====================================================================
-- 0800 | Denúncias, decisões internas de moderação e RPCs administrativas
-- Política de moderação/bloqueio: PENDENTE. Aqui apenas a estrutura.
-- =====================================================================

-- Visível ao denunciante (sem notas internas).
create table public.reports (
  id                     uuid primary key default gen_random_uuid(),
  reporter_id            uuid references public.profiles (id) on delete restrict,
  target_kind            public.report_target not null,
  target_courier_id      uuid references public.profiles (id) on delete restrict,
  target_store_id        uuid references public.stores (id) on delete restrict,
  target_opportunity_id  uuid references public.opportunities (id) on delete restrict,
  reason                 text not null check (char_length(trim(reason)) between 5 and 2000),
  status                 public.report_status not null default 'aberta',
  resolved_at            timestamptz,
  created_at             timestamptz not null default now(),
  updated_at             timestamptz not null default now(),
  check (
    (target_kind = 'motoboy' and target_courier_id is not null and target_store_id is null and target_opportunity_id is null)
    or (target_kind = 'estabelecimento' and target_store_id is not null and target_courier_id is null and target_opportunity_id is null)
    or (target_kind = 'oportunidade' and target_opportunity_id is not null and target_courier_id is null and target_store_id is null)
  )
);
alter table public.reports enable row level security;

create index reports_status_idx on public.reports (status, created_at desc);
create index reports_reporter_idx on public.reports (reporter_id, created_at desc);
create index reports_target_courier_idx on public.reports (target_courier_id) where target_courier_id is not null;
create index reports_target_store_idx on public.reports (target_store_id) where target_store_id is not null;
create index reports_target_opportunity_idx on public.reports (target_opportunity_id) where target_opportunity_id is not null;

create trigger reports_set_updated_at
  before update on public.reports
  for each row execute function private.set_updated_at();

create function private.reports_fill()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    new.reporter_id := private.current_profile_id();
    new.status := 'aberta';
    new.resolved_at := null;
    new.created_at := now();
  else
    if new.reporter_id is distinct from old.reporter_id or new.target_kind <> old.target_kind
       or new.reason <> old.reason or new.created_at <> old.created_at then
      raise exception 'Denúncia não pode ser alterada' using errcode = '23514';
    end if;
    new.resolved_at := case when new.status in ('resolvida', 'descartada') then coalesce(old.resolved_at, now()) else null end;
  end if;
  return new;
end;
$$;

create trigger reports_fill
  before insert or update on public.reports
  for each row execute function private.reports_fill();

-- Notas internas e decisão: SOMENTE administradores.
create table public.report_moderation (
  report_id   uuid primary key references public.reports (id) on delete restrict,
  notes       text check (char_length(notes) <= 4000),
  decided_by  uuid references public.profiles (id) on delete restrict,
  decided_at  timestamptz not null default now()
);
alter table public.report_moderation enable row level security;

create index report_moderation_decided_by_idx on public.report_moderation (decided_by);

-- Suspender/reativar conta (critérios: PENDENTE). Contas em exclusão não podem ser alteradas.
create function public.admin_set_account_status(p_profile_id uuid, p_status public.account_status, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.is_admin() then
    raise exception 'Acesso negado' using errcode = '42501';
  end if;
  if p_profile_id = private.current_profile_id() then
    raise exception 'Administrador não pode alterar a própria conta' using errcode = '42501';
  end if;
  if p_status not in ('ativo', 'suspenso') then
    raise exception 'Exclusão de conta segue fluxo próprio' using errcode = '22023';
  end if;
  if coalesce(trim(p_reason), '') = '' then
    raise exception 'Motivo obrigatório' using errcode = '22023';
  end if;

  perform set_config('app.audit_reason', p_reason, true);
  update public.profiles set status = p_status
   where id = p_profile_id and status in ('ativo', 'suspenso');
  if not found then
    raise exception 'Conta não encontrada ou em processo de exclusão' using errcode = 'P0002';
  end if;
end;
$$;

-- Decidir denúncia: atualiza status visível + notas internas, com auditoria.
create function public.admin_resolve_report(p_report_id uuid, p_status public.report_status, p_notes text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin uuid := private.current_profile_id();
begin
  if not private.is_admin() then
    raise exception 'Acesso negado' using errcode = '42501';
  end if;
  update public.reports set status = p_status where id = p_report_id;
  if not found then
    raise exception 'Denúncia não encontrada' using errcode = 'P0002';
  end if;
  insert into public.report_moderation (report_id, notes, decided_by, decided_at)
  values (p_report_id, p_notes, v_admin, now())
  on conflict (report_id) do update
    set notes = excluded.notes, decided_by = excluded.decided_by, decided_at = excluded.decided_at;
  perform private.audit(v_admin, 'report.decision', 'report', p_report_id::text,
          jsonb_build_object('status', p_status));
end;
$$;
