-- =====================================================================
-- 1300 | PROPOSTA (em revisão): payment_provider_events protegida contra TRUNCATE
--
-- Equivalente à proteção de audit_logs (gatilho BEFORE TRUNCATE por comando),
-- que vale também para o DONO da tabela (postgres) e para superusuário.
--
-- Reforço adicional proposto: ENABLE ALWAYS nos gatilhos de imutabilidade das
-- duas tabelas. Sem ele, quem pode definir session_replication_role = replica
-- (no Supabase, o papel postgres pode, via supautils) desliga gatilhos comuns
-- e contornaria a proteção. Com ENABLE ALWAYS, o gatilho dispara em qualquer
-- valor de session_replication_role.
--
-- Limite que permanece: o dono pode remover ou desativar o gatilho
-- (DROP/ALTER TABLE … DISABLE TRIGGER). Isso exige DDL deliberado, fica
-- registrado no histórico de migrations e é verificado pelo catálogo nos testes.
-- =====================================================================

create function private.provider_events_no_truncate()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'Eventos do provedor são imutáveis: TRUNCATE não é permitido' using errcode = '42501';
end;
$$;
revoke execute on function private.provider_events_no_truncate() from public, anon, authenticated;

create trigger payment_provider_events_no_truncate
  before truncate on public.payment_provider_events
  for each statement execute function private.provider_events_no_truncate();

-- Disparo independente de session_replication_role (eventos do provedor e auditoria).
alter table public.payment_provider_events enable always trigger payment_provider_events_no_truncate;
alter table public.payment_provider_events enable always trigger payment_provider_events_immutable;
alter table public.audit_logs enable always trigger audit_logs_no_truncate;
alter table public.audit_logs enable always trigger audit_logs_no_update_delete;
