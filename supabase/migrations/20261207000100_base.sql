-- =====================================================================
-- 0100 | Base: schemas, extensões, tipos, utilitários e privilégios padrão
-- =====================================================================
create schema if not exists extensions;
create extension if not exists unaccent with schema extensions;

-- Schema interno: NÃO deve constar em "Exposed schemas" da API do Supabase.
create schema private;
revoke all on schema private from public;
grant usage on schema private to anon, authenticated, service_role;

-- Nenhuma função nova recebe EXECUTE automático; tabelas novas não recebem
-- privilégios automáticos para anon/authenticated. Tudo é concedido explicitamente.
alter default privileges revoke execute on functions from public;
alter default privileges in schema public revoke execute on functions from anon, authenticated;
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke all on sequences from anon, authenticated;

-- Tipos -----------------------------------------------------------------
create type public.user_role            as enum ('motoboy', 'lojista', 'admin');
-- ativo ⇄ suspenso; ativo|suspenso → exclusao_pendente → excluido (sem volta)
create type public.account_status       as enum ('ativo', 'suspenso', 'exclusao_pendente', 'excluido');
create type public.deletion_stage       as enum ('aguardando_cancelamento', 'pendente', 'dados_anonimizados', 'arquivos_removidos', 'concluida');

create type public.opportunity_modality as enum ('fixo', 'freelancer');
create type public.opportunity_status   as enum ('aberta', 'expirada', 'encerrada');

create type public.subscription_plan    as enum ('mensal', 'anual');
create type public.subscription_status  as enum ('pendente', 'ativa', 'inadimplente', 'cancelada', 'expirada');
-- em_revisao: eventos conflitantes do provedor (ex.: confirmado × cancelado no mesmo instante);
-- nenhum dos dois é escolhido automaticamente. Saída só por resolução administrativa.
create type public.payment_status       as enum ('pendente', 'confirmado', 'falhou', 'estornado', 'cancelado', 'em_revisao');
create type public.provider_action      as enum ('cancelar_renovacao', 'cancelar_checkout');
create type public.provider_action_status as enum ('pendente', 'concluida', 'falhou');

create type public.contact_channel      as enum ('whatsapp', 'telefone');
create type public.contact_target       as enum ('motoboy', 'estabelecimento');
create type public.contact_context      as enum ('perfil', 'oportunidade', 'fila_interesse', 'busca');

create type public.notification_type    as enum ('nova_oportunidade', 'assinatura', 'cobranca', 'sistema');
create type public.delivery_status      as enum ('pendente', 'enviada', 'falhou', 'ignorada');

create type public.report_target        as enum ('motoboy', 'estabelecimento', 'oportunidade');
create type public.report_status        as enum ('aberta', 'em_analise', 'resolvida', 'descartada');

create type public.legal_document       as enum ('termos_uso', 'politica_privacidade');

-- Configurações técnicas (limites, políticas futuras). Valores nulos = desativado.
create table private.app_settings (
  key         text primary key,
  value       jsonb,
  description text not null,
  updated_at  timestamptz not null default now()
);
alter table private.app_settings enable row level security;

insert into private.app_settings (key, value, description) values
  ('contact_rate_limit',   null, 'Limite de pedidos de contato por ator: {"window_seconds": n, "max_events": n}. PENDENTE de aprovação.'),
  ('recovery_rate_limit',  null, 'Limite de pedidos de link de regularização: {"window_seconds": n, "max_events": n}. PENDENTE.'),
  ('checkout_pending_ttl', null, 'Prazo próprio para checkout pendente (intervalo). PENDENTE; hoje vale só o prazo do provedor.');

-- Utilitários -------------------------------------------------------------
-- Normalização para busca regional. IMMUTABLE para uso em colunas geradas.
create function private.normalize_text(value text)
returns text
language sql
immutable
parallel safe
set search_path = ''
as $$
  select lower(regexp_replace(trim(extensions.unaccent('extensions.unaccent'::regdictionary, coalesce(value, ''))), '\s+', ' ', 'g'))
$$;

create function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- Lê um limite {"window_seconds","max_events"} de app_settings (nulo = sem limite).
create function private.setting(p_key text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select value from private.app_settings where key = p_key
$$;
