-- =====================================================================
-- 1200 | service_role: sem TRUNCATE, TRIGGER e REFERENCES nas tabelas da aplicação
--
-- Motivo (diagnóstico 03B.1): no Supabase real, tabelas criadas por postgres em
-- public recebem, por privilégio padrão do projeto, TRUNCATE (D), REFERENCES (x),
-- TRIGGER (t) e MAINTAIN (m) para anon, authenticated e service_role.
-- A migration 0100 já remove tudo de anon/authenticated; o service_role mantinha
-- D, x, t e m. TRUNCATE não dispara gatilhos de linha, então contornaria as
-- proteções de imutabilidade por linha (ex.: payment_provider_events).
--
-- Escopo (decisão de 2026-12-08):
--   * revoga TRUNCATE, TRIGGER e REFERENCES do service_role nas tabelas e views
--     existentes de public e private;
--   * revoga os mesmos privilégios dos privilégios padrão de postgres (por
--     schema em public e private, e global), para tabelas futuras;
--   * NÃO concede DML; NÃO altera funções (SECURITY DEFINER preservadas);
--   * NÃO concede nada em private.
-- MAINTAIN (VACUUM/ANALYZE/REINDEX/REFRESH/LOCK) permanece: não lê nem altera dados.
--
-- Fora do alcance (verificado no fim desta migration ou na conferência 03B.2):
--   * objetos criados por outro papel (ex.: supabase_admin pelo painel) seguem
--     os privilégios padrão DESSE papel; por isso esta migration exige que
--     todas as tabelas e views de public/private pertençam a postgres;
--   * schemas gerenciados pelo Supabase (auth, storage, realtime…): esta
--     migration não altera nem verifica privilégios desses schemas. O Supabase
--     concede, por padrão de postgres EM storage, TRUNCATE/REFERENCES/TRIGGER a
--     anon/authenticated/service_role; isso é do Supabase e não afeta tabelas
--     criadas em public/private.
--
-- Abrangência da autoverificação (correção após falha na aplicação em
-- DESENROLA-TESTE, 2026-12-08): privilégios padrão de postgres são conferidos
-- somente no escopo GLOBAL (defaclnamespace = 0) e nos específicos de public e
-- private — exatamente os que definem os privilégios de tabelas futuras desses
-- dois schemas; privilégios de objetos, somente em public e private.
-- =====================================================================

-- Tabelas e views existentes ("all tables" inclui views).
revoke truncate, trigger, references on all tables in schema public  from service_role;
revoke truncate, trigger, references on all tables in schema private from service_role;

-- Tabelas futuras criadas por postgres.
-- Privilégios padrão por schema só removem o que foi concedido por schema;
-- o global cobre concessões feitas sem schema. Os três são necessários para
-- valer em qualquer projeto, independentemente de como o padrão foi configurado.
alter default privileges for role postgres in schema public
  revoke truncate, trigger, references on tables from service_role;
alter default privileges for role postgres in schema private
  revoke truncate, trigger, references on tables from service_role;
alter default privileges for role postgres
  revoke truncate, trigger, references on tables from service_role;

-- Autoverificação: aborta a migration (e desfaz a transação) se algo escapou.
-- PUBLIC (grantee = 0) vale para TODOS os papéis, inclusive os da API. Esta
-- migration NÃO revoga nada de PUBLIC automaticamente: uma revogação de PUBLIC
-- afeta papéis internos do Supabase e precisa de avaliação de impacto antes.
do $$
declare
  v_bad text;
begin
  -- 0a) Privilégios padrão de postgres (global, public ou private) concedendo
  --     TRUNCATE, TRIGGER ou REFERENCES a PUBLIC. Padrões de outros schemas
  --     (storage, auth, realtime…) pertencem ao Supabase e ficam fora.
  select string_agg(format('%s:%s', coalesce(n.nspname, '(global)'), a.privilege_type), ', ' order by 1)
    into v_bad
    from pg_default_acl d
    left join pg_namespace n on n.oid = d.defaclnamespace
    cross join lateral aclexplode(d.defaclacl) a
   where d.defaclrole = 'postgres'::regrole
     and d.defaclobjtype = 'r'
     and (d.defaclnamespace = 0 or n.nspname in ('public', 'private'))
     and a.grantee = 0
     and a.privilege_type in ('TRUNCATE', 'TRIGGER', 'REFERENCES');
  if v_bad is not null then
    raise exception 'Privilégio padrão de postgres concedido a PUBLIC (todos os papéis) em tabelas futuras: %', v_bad
      using hint = 'Esta migration não revoga PUBLIC automaticamente. Avalie o impacto e remova a concessão (alter default privileges for role postgres [in schema …] revoke … on tables from public) antes de aplicar.',
            errcode = '42501';
  end if;

  -- 0b) Tabelas/views de public/private com TRUNCATE, TRIGGER ou REFERENCES concedido a PUBLIC.
  select string_agg(format('%I.%I:%s', n.nspname, c.relname, a.privilege_type), ', ' order by 1)
    into v_bad
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    cross join lateral aclexplode(coalesce(c.relacl, acldefault('r', c.relowner))) a
   where n.nspname in ('public', 'private')
     and c.relkind in ('r', 'p', 'v', 'm', 'f')
     and a.grantee = 0
     and a.privilege_type in ('TRUNCATE', 'TRIGGER', 'REFERENCES');
  if v_bad is not null then
    raise exception 'Tabela com privilégio concedido a PUBLIC (todos os papéis): %', v_bad
      using hint = 'Esta migration não revoga PUBLIC automaticamente. Avalie o impacto e revogue explicitamente antes de aplicar.',
            errcode = '42501';
  end if;

  -- 1) Nenhuma tabela/view de public/private concede D, t ou x a papéis da API.
  select string_agg(format('%I.%I→%s:%s', n.nspname, c.relname, r.rolname, p.priv), ', ')
    into v_bad
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    cross join (values ('anon'), ('authenticated'), ('service_role')) as r(rolname)
    cross join (values ('TRUNCATE'), ('TRIGGER'), ('REFERENCES')) as p(priv)
   where n.nspname in ('public', 'private')
     and c.relkind in ('r', 'p', 'v', 'm', 'f')
     and has_table_privilege(r.rolname, c.oid, p.priv);
  if v_bad is not null then
    raise exception 'Privilégio indevido em tabela: %', v_bad;
  end if;

  -- 2) Privilégios padrão de postgres (global, public ou private) não concedem
  --    D, t ou x a papéis da API. Os de storage e demais schemas gerenciados
  --    pelo Supabase ficam fora (não regem tabelas de public/private).
  select string_agg(format('%s/%s:%s', coalesce(n.nspname, '*'), a.grantee::regrole, a.privilege_type), ', ')
    into v_bad
    from pg_default_acl d
    left join pg_namespace n on n.oid = d.defaclnamespace
    cross join lateral aclexplode(d.defaclacl) a
   where d.defaclrole = 'postgres'::regrole
     and d.defaclobjtype = 'r'
     and (d.defaclnamespace = 0 or n.nspname in ('public', 'private'))
     and a.grantee in ('anon'::regrole, 'authenticated'::regrole, 'service_role'::regrole)
     and a.privilege_type in ('TRUNCATE', 'TRIGGER', 'REFERENCES');
  if v_bad is not null then
    raise exception 'Privilégio padrão indevido: %', v_bad;
  end if;

  -- 3) Todas as tabelas/views da aplicação pertencem a postgres (senão os
  --    privilégios padrão acima não as teriam coberto).
  select string_agg(format('%I.%I (%s)', n.nspname, c.relname, pg_get_userbyid(c.relowner)), ', ')
    into v_bad
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
   where n.nspname in ('public', 'private')
     and c.relkind in ('r', 'p', 'v', 'm', 'f')
     and c.relowner <> 'postgres'::regrole;
  if v_bad is not null then
    raise exception 'Tabela fora do dono esperado (postgres): %', v_bad;
  end if;

  -- 4) Aviso (não erro): service_role com DML direto depende do projeto; esta
  --    migration não concede nem revoga DML. No projeto diagnosticado não há.
  select string_agg(format('%I.%I', n.nspname, c.relname), ', ')
    into v_bad
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
   where n.nspname in ('public', 'private')
     and c.relkind in ('r', 'p')
     and (has_table_privilege('service_role', c.oid, 'SELECT') or has_table_privilege('service_role', c.oid, 'INSERT')
          or has_table_privilege('service_role', c.oid, 'UPDATE') or has_table_privilege('service_role', c.oid, 'DELETE'));
  if v_bad is not null then
    raise notice 'service_role tem DML direto (padrão do projeto, não desta migration) em: %', v_bad;
  end if;
end;
$$;
