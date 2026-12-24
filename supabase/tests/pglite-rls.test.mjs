/**
 * Teste PROVISÓRIO das migrations + RLS sem Supabase (Postgres 17 em WASM via PGlite).
 * Stubs mínimos de auth/storage/papéis do Supabase. Não substitui pgTAP no Supabase real
 * (Fase 03B), nem testes de concorrência real (PGlite tem uma única conexão).
 *
 * Execução (fora do projeto, para não adicionar dependência):
 *   mkdir pgt && cd pgt && npm i @electric-sql/pglite@0.6.2
 *   cp <repo>/supabase/tests/pglite-rls.test.mjs . && node pglite-rls.test.mjs <repo>/supabase/migrations
 */
import { PGlite } from "@electric-sql/pglite";
import { unaccent } from "@electric-sql/pglite/contrib/unaccent";
import fs from "node:fs";
import path from "node:path";

// argv[2] = pasta de migrations; argv[3..] = pastas extras (ex.: supabase/proposals, SQL em revisão).
// Os arquivos de todas as pastas são aplicados juntos, na ordem do nome (timestamp).
const dirs = process.argv.slice(2);
const db = new PGlite({ extensions: { unaccent } });
let pass = 0, fail = 0;
const failures = [];
const log = (ok, name, extra = "") => { if (ok) pass++; else { fail++; failures.push(name); } console.log(`  ${ok ? "✓" : "✗"} ${name}${extra ? " " + extra : ""}`); };
const q = async (sql, p) => (await db.query(sql, p)).rows;
const one = async (sql, p) => (await q(sql, p))[0];
async function ok(name, fn) { try { const r = await fn(); if (r === false) throw new Error("assert false"); log(true, name); } catch (e) { log(false, name, "→ " + e.message); } }
// Executa como um papel numa transação SEMPRE desfeita; devolve "ok" ou a mensagem de erro.
async function tryAs(role, sql, params = []) {
  await db.exec(`reset role; select set_config('request.jwt.claim.sub', '', false);`);
  try { await db.exec(`begin; set local role ${role};`); await db.query(sql, params); await db.exec("rollback"); return "ok"; }
  catch (e) { await db.exec("rollback").catch(() => {}); return e.message; }
}
// Executa vários comandos (db.exec) como postgres numa transação SEMPRE desfeita.
async function execRolledBack(...parts) {
  await db.exec(`reset role; select set_config('request.jwt.claim.sub', '', false);`);
  try { await db.exec("begin"); for (const sql of parts) await db.exec(sql); await db.exec("rollback"); return "ok"; }
  catch (e) { await db.exec("rollback").catch(() => {}); return e.message; }
}
// Bloqueio em duas camadas: service_role nem tem o privilégio; e nem o DONO das tabelas
// (postgres) contorna o gatilho/CHECK. Mais forte do que testar só o service_role.
async function deniedLayers(name, sql, params, re) {
  const r1 = await tryAs("service_role", sql, params);
  log(/permission denied/.test(r1), `${name} — service_role sem privilégio`, `(${r1.slice(0, 70)})`);
  const r2 = await tryAs("postgres", sql, params);
  log(re.test(r2), `${name} — nem o dono (postgres) contorna`, `(${r2.slice(0, 70)})`);
}
async function denied(name, fn, re = /.*/) {
  try { await fn(); log(false, name, "→ deveria falhar"); }
  catch (e) { if (re.test(e.message)) log(true, name, `(${e.message.slice(0, 80)})`); else log(false, name, "→ erro inesperado: " + e.message); }
}
// Sessões
async function su() { await db.exec(`reset role; select set_config('request.jwt.claim.sub', '', false);`); }
async function as(authId) { await db.exec(`reset role; select set_config('request.jwt.claim.sub', '${authId}', false); set role authenticated;`); }
async function anon() { await db.exec(`reset role; select set_config('request.jwt.claim.sub', '', false); set role anon;`); }
async function svc() { await db.exec(`reset role; select set_config('request.jwt.claim.sub', '', false); set role service_role;`); }

// ---------------------------------------------------------------- Stubs Supabase
await db.exec(`
  create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
  create schema auth;
  create table auth.users (id uuid primary key, email text, raw_user_meta_data jsonb default '{}');
  create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  create schema storage;
  create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
  create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text, owner uuid);
  alter table storage.objects enable row level security;
  create function storage.foldername(name text) returns text[] language sql immutable
    as $$ select (string_to_array(name, '/'))[1:array_length(string_to_array(name, '/'), 1) - 1] $$;
  grant usage on schema public, auth, storage to anon, authenticated, service_role;
  grant execute on function auth.uid(), storage.foldername(text) to anon, authenticated, service_role;
  grant select, insert, update, delete on storage.objects to authenticated, anon;
  grant all on storage.objects to service_role;
  create schema if not exists extensions;
  grant usage on schema extensions to anon, authenticated, service_role;
  -- Privilégios padrão OBSERVADOS no Supabase real (diagnóstico 03B.1, catálogo do projeto):
  --   tabelas criadas por postgres em public: anon/authenticated/service_role = D x t m
  --   (TRUNCATE, REFERENCES, TRIGGER, MAINTAIN), sem SELECT/INSERT/UPDATE/DELETE;
  --   sequências e funções de public: somente postgres.
  alter default privileges for role postgres in schema public grant truncate, references, trigger, maintain on tables to anon, authenticated, service_role;
  alter default privileges for role postgres in schema public revoke all on sequences from public;
  alter default privileges for role postgres in schema public revoke execute on functions from public;
  -- Schema gerenciado storage (aplicação em DESENROLA-TESTE, 2026-12-08): o Supabase concede, por
  -- padrão de postgres EM storage, todos os privilégios de tabela (inclui D x t) aos papéis da API.
  -- A migration 12 não pode falhar por isso nem alterar esses privilégios.
  alter default privileges for role postgres in schema storage grant all on tables to anon, authenticated, service_role;
  alter default privileges for role postgres in schema storage grant all on sequences to anon, authenticated, service_role;
  alter default privileges for role postgres in schema storage grant all on functions to anon, authenticated, service_role;
  set check_function_bodies = on;
`);

// ---------------------------------------------------------------- Migrations
console.log("\n== Migrations (ordem, check_function_bodies, RLS a cada passo)");
const allFiles = dirs.flatMap((d) => fs.readdirSync(d).filter((f) => f.endsWith(".sql")).map((f) => path.join(d, f)))
  .sort((a, b) => path.basename(a).localeCompare(path.basename(b)));
// O teste gratuito (20261224000100) e a demonstração (20261215000100) redefinem a mesma função
// (private.store_has_paid_access): aplicadas juntas, a última apaga a regra da outra. Com o
// teste gratuito presente, a demonstração fica de fora (não aplicada no banco; ver docs).
const trialPresent = allFiles.some((f) => path.basename(f).startsWith("20261224000100"));
const files = trialPresent ? allFiles.filter((f) => !path.basename(f).startsWith("20261215000100")) : allFiles;
if (trialPresent && files.length !== allFiles.length) console.log("  (20261215000100_demo_access ignorada: conflita com 20261224000100_free_trial)");
console.log("  arquivos: " + files.map((f) => path.basename(f)).join(", "));
const tableMigration = new Map();
for (const [i, fp] of files.entries()) {
  const f = path.basename(fp);
  try {
    await db.exec(fs.readFileSync(fp, "utf8"));
    const noRls = await q(`select n.nspname||'.'||c.relname t from pg_class c join pg_namespace n on n.oid=c.relnamespace
                           where n.nspname in ('public','private') and c.relkind='r' and not c.relrowsecurity`);
    for (const r of await q(`select n.nspname||'.'||c.relname t from pg_class c join pg_namespace n on n.oid=c.relnamespace
                             where n.nspname in ('public','private') and c.relkind='r'`)) if (!tableMigration.has(r.t)) tableMigration.set(r.t, i);
    log(noRls.length === 0, `${f} aplicada; RLS em todas as tabelas`, noRls.length ? "→ sem RLS: " + noRls.map((x) => x.t).join(",") : "");
  } catch (e) { log(false, `${f}`, "→ " + e.message); console.log(`\nRESULTADO: ${pass} passaram, ${fail} falharam`); process.exit(1); }
}
// service_role NÃO recebe DML fictício: o stub reproduz o Supabase real (ver privilégios padrão acima).

await ok("T8 FKs apontam para tabelas de migrations anteriores ou da mesma", async () => {
  const fks = await q(`select cn.nspname||'.'||c.relname src, rn.nspname||'.'||r.relname dst from pg_constraint k
    join pg_class c on c.oid=k.conrelid join pg_namespace cn on cn.oid=c.relnamespace
    join pg_class r on r.oid=k.confrelid join pg_namespace rn on rn.oid=r.relnamespace
    where k.contype='f' and cn.nspname in ('public','private') and rn.nspname in ('public','private')`);
  const bad = fks.filter((x) => tableMigration.get(x.dst) > tableMigration.get(x.src));
  if (bad.length) throw new Error(JSON.stringify(bad));
  // ciclos (exceto auto-referência)
  const g = new Map(); for (const { src, dst } of fks) if (src !== dst) (g.get(src) ?? g.set(src, new Set()).get(src)).add(dst);
  const seen = new Set(), stack = new Set();
  const dfs = (n) => { if (stack.has(n)) throw new Error("ciclo em " + n); if (seen.has(n)) return; seen.add(n); stack.add(n); for (const m of g.get(n) ?? []) dfs(m); stack.delete(n); };
  for (const n of g.keys()) dfs(n);
});
await ok("Todas as FKs têm índice de apoio", async () => {
  const r = await q(`select c.relname tbl, k.conname from pg_constraint k join pg_class c on c.oid=k.conrelid join pg_namespace n on n.oid=c.relnamespace
    where k.contype='f' and n.nspname='public' and not exists (
      select 1 from pg_index i where i.indrelid=k.conrelid and (i.indkey::int2[])[0] = k.conkey[1] and (i.indpred is null
        or pg_get_expr(i.indpred, i.indrelid) = '(' || (select attname from pg_attribute where attrelid=k.conrelid and attnum=k.conkey[1]) || ' IS NOT NULL)'))`);
  // coluna líder; índice integral ou parcial só por "col IS NOT NULL" (serve à busca da FK)
  if (r.length) throw new Error(r.map((x) => x.tbl + "." + x.conname).join(", "));
});
await ok("Nenhuma coluna de senha/hash em public", async () => (await q(`select 1 from information_schema.columns where table_schema='public' and column_name ~* '(password|senha|hash)'`)).length === 0);

// ---------------------------------------------------------------- Schema privado
console.log("\n== Schema privado e funções expostas");
const ALLOW = ["admin_resolve_payment_conflict", "admin_resolve_report", "admin_set_account_status", "close_opportunity", "get_courier_card", "get_my_deletion_request",
  "list_my_stores", "request_account_deletion", "request_contact", "request_recovery", "search_couriers",
  // Acesso de demonstração: RPC do titular (só as próprias lojas), só se a migration estiver presente.
  ...(files.some((f) => path.basename(f).startsWith("20261215000100")) ? ["my_store_access"] : []),
  // Proposta de mapas/ranking (20261217000100): 3 RPCs novas, só se o arquivo estiver presente.
  ...(files.some((f) => path.basename(f).startsWith("20261217000100")) ? ["get_opportunity_address", "search_couriers_nearby", "search_stores_ranked"] : []),
  // Teste gratuito (20261224000100): leitura do próprio titular e do admin.
  ...(files.some((f) => path.basename(f).startsWith("20261224000100")) ? ["admin_store_entitlements", "my_store_entitlements"] : [])].sort();
await ok("Funções de public executáveis por anon/authenticated = lista fechada", async () => {
  const r = await q(`select distinct p.proname from pg_proc p join pg_namespace n on n.oid=p.pronamespace
    where n.nspname='public' and (has_function_privilege('authenticated', p.oid, 'execute') or has_function_privilege('anon', p.oid, 'execute'))`);
  const got = r.map((x) => x.proname).sort();
  if (JSON.stringify(got) !== JSON.stringify(ALLOW)) throw new Error("obtido: " + got.join(","));
});
await ok("anon não executa nenhuma RPC de public", async () => (await q(`select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and has_function_privilege('anon', p.oid, 'execute')`)).length === 0);
await ok("Funções de gatilho sem EXECUTE para anon/authenticated", async () => (await q(`select p.proname from pg_proc p join pg_namespace n on n.oid=p.pronamespace
    where n.nspname in ('public','private') and p.prorettype='trigger'::regtype and (has_function_privilege('authenticated', p.oid, 'execute') or has_function_privilege('anon', p.oid, 'execute'))`)).length === 0);
await ok("Funções internas (anonimização, cobrança, expiração) sem EXECUTE para authenticated", async () => (await q(`select p.proname from pg_proc p join pg_namespace n on n.oid=p.pronamespace
    where n.nspname='private' and p.proname in ('anonymize_account','anonymize_store','begin_checkout','apply_subscription_state','apply_payment_state','expire_due_opportunities','audit','record_provider_event','mark_deletion_file','finish_provider_event','payment_transition_allowed','claim_provider_event','payment_status_reachable')
    and has_function_privilege('authenticated', p.oid, 'execute')`)).length === 0);
await ok("Nenhuma tabela de private acessível a anon/authenticated", async () => (await q(`select c.relname from pg_class c join pg_namespace n on n.oid=c.relnamespace
    where n.nspname='private' and c.relkind='r' and (has_table_privilege('authenticated', c.oid, 'select') or has_table_privilege('anon', c.oid, 'select'))`)).length === 0);
await ok("Função nova criada depois não recebe EXECUTE automático", async () => {
  await su(); await db.exec(`create function public.zz_probe() returns int language sql as 'select 1'`);
  const r = await one(`select has_function_privilege('authenticated', 'public.zz_probe()', 'execute') a, has_function_privilege('anon', 'public.zz_probe()', 'execute') b`);
  await db.exec(`drop function public.zz_probe()`); return !r.a && !r.b;
});
// ---------------------------------------------------------------- Privilégios por papel (Supabase real + migration 12)
console.log("\n== Privilégios por papel: anon, authenticated, service_role (migration 12)");
const APP_ROLES = ["anon", "authenticated", "service_role"];
const relsOf = async (schemas, kinds = "'r','p','v','m','f'") => (await q(`select n.nspname||'.'||c.relname t, c.relkind k from pg_class c join pg_namespace n on n.oid=c.relnamespace
  where n.nspname = any($1) and c.relkind in (${kinds}) order by 1`, [schemas]));
await su();
const PUB_TABLES = (await relsOf(["public"], "'r','p'")).map((r) => r.t);
const PRIV_TABLES = (await relsOf(["private"], "'r','p'")).map((r) => r.t);
const HAS_FILE = (prefix) => files.some((f) => path.basename(f).startsWith(prefix));
const EXPECTED_PRIV = ["private.app_settings", "private.retention_policies", ...(HAS_FILE("20261208000300") ? ["private.worker_claims"] : []),
  ...(HAS_FILE("20261215000100") ? ["private.demo_access_grants"] : []),
  ...(HAS_FILE("20261217000100") ? ["private.neighborhood_centroids", "private.store_geo"] : []),
  ...(HAS_FILE("20261224000100") ? ["private.free_trial_campaign"] : [])].sort();
await ok(`inventário: ${PUB_TABLES.length} tabelas em public, ${PRIV_TABLES.length} em private (exatas), 2 views`, async () =>
  PUB_TABLES.length === 28 + (HAS_FILE("20261217000100") ? 1 : 0) && JSON.stringify(PRIV_TABLES) === JSON.stringify(EXPECTED_PRIV) && (await relsOf(["public"], "'v'")).length === 2);
for (const t of ["public.audit_logs", "public.payment_provider_events", "public.provider_event_applications", "public.payments",
  "public.payment_conflicts", "public.subscription_status_history", "public.account_deletion_requests", "public.account_deletion_files"]) {
  await ok(`service_role NÃO executa TRUNCATE em ${t}`, async () => /permission denied/.test(await tryAs("service_role", `truncate ${t}`)));
}
await ok("service_role NÃO executa TRUNCATE em nenhuma tabela de public nem de private", async () => {
  const bad = [];
  for (const t of [...PUB_TABLES, ...PRIV_TABLES]) if (!/permission denied/.test(await tryAs("service_role", `truncate ${t}`))) bad.push(t);
  if (bad.length) throw new Error(bad.join(", ")); return true;
});
await ok("anon e authenticated NÃO executam TRUNCATE em nenhuma tabela de public nem de private", async () => {
  const bad = [];
  for (const role of ["anon", "authenticated"]) for (const t of [...PUB_TABLES, ...PRIV_TABLES])
    if (!/permission denied/.test(await tryAs(role, `truncate ${t}`))) bad.push(`${role}:${t}`);
  if (bad.length) throw new Error(bad.join(", ")); return true;
});
await ok("service_role NÃO cria gatilho em tabela de public (sem privilégio TRIGGER)", async () =>
  /permission denied/.test(await tryAs("service_role", `create trigger zz_t before update on public.payments for each row execute function private.set_updated_at()`)));
await ok("nenhum papel da API tem TRUNCATE, TRIGGER ou REFERENCES em tabela/view de public ou private", async () => {
  const r = await q(`select n.nspname||'.'||c.relname||':'||r.r||':'||p.p x from pg_class c join pg_namespace n on n.oid=c.relnamespace
    cross join unnest($1::text[]) r(r) cross join unnest(array['TRUNCATE','TRIGGER','REFERENCES']) p(p)
    where n.nspname in ('public','private') and c.relkind in ('r','p','v','m','f') and has_table_privilege(r.r, c.oid, p.p)`, [APP_ROLES]);
  if (r.length) throw new Error(r.map((x) => x.x).join(", ")); return true;
});
await ok("service_role sem DML direto (SELECT/INSERT/UPDATE/DELETE) em public e private: nenhum DML amplo concedido", async () => {
  const r = await q(`select n.nspname||'.'||c.relname||':'||p.p x from pg_class c join pg_namespace n on n.oid=c.relnamespace
    cross join unnest(array['SELECT','INSERT','UPDATE','DELETE']) p(p)
    where n.nspname in ('public','private') and c.relkind in ('r','p','v','m','f') and has_table_privilege('service_role', c.oid, p.p)`);
  if (r.length) throw new Error(r.map((x) => x.x).join(", ")); return true;
});
await ok("service_role: privilégio efetivo em tabela/view de public é exatamente MAINTAIN; em private, nenhum", async () => {
  const r = await q(`select n.nspname||'.'||c.relname t, n.nspname s, array_agg(a.privilege_type order by a.privilege_type) ps
    from pg_class c join pg_namespace n on n.oid=c.relnamespace cross join lateral aclexplode(coalesce(c.relacl, acldefault('r', c.relowner))) a
    where n.nspname in ('public','private') and c.relkind in ('r','p','v','m','f') and a.grantee='service_role'::regrole group by 1,2`);
  const bad = r.filter((x) => x.s === "private" || x.ps.join() !== "MAINTAIN");
  if (bad.length) throw new Error(bad.map((x) => `${x.t}=${x.ps}`).join(", "));
  return r.length === PUB_TABLES.length + 2;
});
// Escopo: padrão GLOBAL e os de public/private (os que regem tabelas futuras da aplicação).
// Padrões de schemas gerenciados pelo Supabase (storage etc.) são do Supabase e ficam fora.
await ok("privilégios padrão de postgres (tabelas): sem TRUNCATE/TRIGGER/REFERENCES nem DML para papéis da API — global, public e private", async () => {
  const r = await q(`select coalesce(n.nspname,'*')||'/'||a.grantee::regrole||':'||a.privilege_type x from pg_default_acl d
    left join pg_namespace n on n.oid=d.defaclnamespace cross join lateral aclexplode(d.defaclacl) a
    where d.defaclrole='postgres'::regrole and d.defaclobjtype='r' and (d.defaclnamespace = 0 or n.nspname in ('public','private'))
      and a.grantee = any(array['anon','authenticated','service_role']::regrole[])
      and a.privilege_type in ('TRUNCATE','TRIGGER','REFERENCES','SELECT','INSERT','UPDATE','DELETE')`);
  if (r.length) throw new Error(r.map((x) => x.x).join(", ")); return true;
});
await ok("tabela FUTURA criada por postgres em public: service_role só MAINTAIN; anon/authenticated nada", async () => {
  await su(); await db.exec(`create table public.zz_future (id int primary key); alter table public.zz_future enable row level security;`);
  const r = await one(`select
      has_table_privilege('service_role','public.zz_future','TRUNCATE') st, has_table_privilege('service_role','public.zz_future','TRIGGER') stg,
      has_table_privilege('service_role','public.zz_future','REFERENCES') sr, has_table_privilege('service_role','public.zz_future','SELECT') ss,
      has_table_privilege('service_role','public.zz_future','MAINTAIN') sm,
      has_table_privilege('anon','public.zz_future','TRUNCATE,TRIGGER,REFERENCES,SELECT,INSERT,UPDATE,DELETE,MAINTAIN') a,
      has_table_privilege('authenticated','public.zz_future','TRUNCATE,TRIGGER,REFERENCES,SELECT,INSERT,UPDATE,DELETE,MAINTAIN') u`);
  await db.exec(`drop table public.zz_future`);
  return !r.st && !r.stg && !r.sr && !r.ss && r.sm && !r.a && !r.u;
});
await ok("tabela FUTURA criada por postgres em private: nenhum papel da API tem privilégio", async () => {
  await su(); await db.exec(`create table private.zz_future (id int primary key); alter table private.zz_future enable row level security;`);
  const r = await q(`select r from unnest($1::text[]) r where has_table_privilege(r, 'private.zz_future', 'TRUNCATE,TRIGGER,REFERENCES,SELECT,INSERT,UPDATE,DELETE,MAINTAIN')`, [APP_ROLES]);
  await db.exec(`drop table private.zz_future`); return r.length === 0;
});
await ok("tabelas e views de public/private pertencem a postgres (cobertas pelos privilégios padrão)", async () =>
  (await q(`select 1 from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname in ('public','private')
     and c.relkind in ('r','p','v','m','f') and c.relowner <> 'postgres'::regrole`)).length === 0);
await ok("migration 12 preserva as funções SECURITY DEFINER e o EXECUTE do servidor", async () => {
  const r = await one(`select count(*) filter (where p.prosecdef)::int d,
      bool_and(has_function_privilege('service_role', p.oid, 'execute')) filter (where p.proname in
        ('begin_checkout','apply_subscription_state','apply_payment_state','record_provider_event','claim_provider_event','finish_provider_event',
         'complete_provider_action','expire_due_opportunities','anonymize_account','anonymize_store','mark_deletion_file','mark_deletion_auth_banned',
         'record_deletion_failure','complete_storage_cleanup')) e
    from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname in ('public','private')`);
  // nº de SECURITY DEFINER no catálogo = nº de funções (nome + argumentos) declaradas assim nos arquivos.
  // `create or replace` de uma função existente conta uma vez só (ex.: 20261215000100_demo_access).
  const sources = files.map((fp) => fs.readFileSync(fp, "utf8")).join("\n");
  const secdef = new Set();
  for (const m of sources.matchAll(/create\s+(?:or\s+replace\s+)?function\s+([\w.]+)\s*\(([^)]*)\)([\s\S]*?)\$\$/gi)) {
    if (/^\s*security definer\s*$/im.test(m[3])) secdef.add(`${m[1].toLowerCase()}(${m[2].replace(/\s+/g, " ").trim().toLowerCase()})`);
  }
  const declared = secdef.size;
  if (r.d !== declared) throw new Error(`catálogo ${r.d} ≠ arquivos ${declared}`);
  return r.e === true;
});
// Allowlist EXATA de RPCs por papel, com assinatura (não só contagem nem só nome).
const RPC_SIGS = ["admin_resolve_payment_conflict(p_conflict_id bigint, p_status payment_status, p_notes text)",
  "admin_resolve_report(p_report_id uuid, p_status report_status, p_notes text)",
  "admin_set_account_status(p_profile_id uuid, p_status account_status, p_reason text)",
  "close_opportunity(p_opportunity_id uuid)", "get_courier_card(p_user_id uuid)", "get_my_deletion_request()",
  "list_my_stores()", "request_account_deletion()", "request_contact(p_target_kind contact_target, p_target_id uuid, p_channel contact_channel, p_context contact_context, p_opportunity_id uuid, p_actor_store_id uuid)", "request_recovery(p_subscription_id uuid)", "search_couriers(p_state text, p_city text, p_neighborhood text, p_only_available boolean, p_limit integer, p_offset integer)",
  ...(HAS_FILE("20261215000100") ? ["my_store_access()"] : []),
  ...(HAS_FILE("20261217000100") ? ["get_opportunity_address(p_opportunity_id uuid)",
    "search_couriers_nearby(p_store_id uuid, p_radius_km double precision, p_limit integer)",
    "search_stores_ranked(p_state text, p_city text, p_neighborhoods text[], p_only_open boolean, p_only_searching boolean, p_limit integer, p_offset integer)"] : []),
  ...(HAS_FILE("20261224000100") ? ["admin_store_entitlements(p_store_ids uuid[])", "my_store_entitlements()"] : [])];
for (const role of ["anon", "authenticated"]) {
  await ok(`RPCs de public executáveis por ${role} = allowlist exata com assinaturas`, async () => {
    const got = (await q(`select p.proname||'('||pg_get_function_identity_arguments(p.oid)||')' s from pg_proc p join pg_namespace n on n.oid=p.pronamespace
      where n.nspname='public' and has_function_privilege($1, p.oid, 'execute') order by 1`, [role])).map((r) => r.s);
    const want = role === "anon" ? [] : RPC_SIGS;
    if (JSON.stringify(got) !== JSON.stringify([...want].sort())) throw new Error("obtido: " + got.join(" | "));
    return true;
  });
}
await ok("funções de private executáveis por anon = exatamente store_is_public (views públicas) e store_media_readable (Storage)", async () => {
  const r = (await q(`select p.proname from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='private' and has_function_privilege('anon', p.oid, 'execute') order by 1`)).map((x) => x.proname);
  if (r.join() !== "store_is_public,store_media_readable") throw new Error(r.join(",")); return true;
});
// Matriz exata de GRANTs de tabela/coluna por papel, comparada à allowlist revisada.
const ALLOW_URL = new URL("./privileges.allowlist.json", import.meta.url);
const ALLOW_PRIVS = fs.existsSync(ALLOW_URL) ? JSON.parse(fs.readFileSync(ALLOW_URL, "utf8"))
  : Object.fromEntries(APP_ROLES.map((r) => [r, { table: [], column: [] }]));
// Proposta 20261217000100 (mapas/ranking): GRANTs novos, revisados e documentados em docs/PROPOSTA-MAPAS-RANKING.md.
// Ficam fora do JSON para que ele continue descrevendo o banco sem a proposta.
if (HAS_FILE("20261217000100")) {
  ALLOW_PRIVS.authenticated.table.push("public.opportunity_pickups:DELETE", "public.opportunity_pickups:SELECT");
  ALLOW_PRIVS.authenticated.column.push("public.courier_profiles.served_neighborhoods:INSERT", "public.courier_profiles.served_neighborhoods:UPDATE",
    "public.opportunity_pickups.opportunity_id:INSERT", "public.opportunity_pickups.pickup_address:INSERT", "public.opportunity_pickups.pickup_address:UPDATE");
  ALLOW_PRIVS.service_role.table.push("public.opportunity_pickups:MAINTAIN");
}
const privMatrix = async (role) => {
  const tbl = (await q(`select n.nspname||'.'||c.relname||':'||a.privilege_type x from pg_class c join pg_namespace n on n.oid=c.relnamespace
      cross join lateral aclexplode(coalesce(c.relacl, acldefault('r', c.relowner))) a
      where n.nspname in ('public','private') and c.relkind in ('r','p','v','m','f') and a.grantee=$1::regrole order by 1`, [role])).map((r) => r.x);
  const col = (await q(`select n.nspname||'.'||c.relname||'.'||t.attname||':'||a.privilege_type x from pg_attribute t join pg_class c on c.oid=t.attrelid
      join pg_namespace n on n.oid=c.relnamespace cross join lateral aclexplode(t.attacl) a
      where n.nspname in ('public','private') and t.attnum > 0 and not t.attisdropped and t.attacl is not null and a.grantee=$1::regrole order by 1`, [role])).map((r) => r.x);
  return { table: tbl, column: col };
};
for (const role of APP_ROLES) {
  await ok(`${role}: GRANTs de tabela e de coluna = allowlist revisada (privileges.allowlist.json)`, async () => {
    const got = await privMatrix(role); const want = ALLOW_PRIVS[role];
    const diff = (a, b) => a.filter((x) => !b.includes(x));
    const d = [...diff(got.table, want.table).map((x) => "+" + x), ...diff(want.table, got.table).map((x) => "-" + x),
               ...diff(got.column, want.column).map((x) => "+" + x), ...diff(want.column, got.column).map((x) => "-" + x)];
    if (d.length) throw new Error(d.slice(0, 12).join(" ")); return true;
  });
}
if (process.env.WRITE_PRIV_ALLOWLIST) {
  const out = {}; for (const role of APP_ROLES) out[role] = await privMatrix(role);
  fs.writeFileSync(process.env.WRITE_PRIV_ALLOWLIST, JSON.stringify(out, null, 1) + "\n");
}
// ---------------------------------------------------------------- Migration 12: privilégios concedidos a PUBLIC
console.log("\n== Migration 12: autoverificação de privilégios concedidos a PUBLIC");
const M12 = fs.readFileSync(files.find((f) => path.basename(f).startsWith("20261208000100")), "utf8");
const M12_NO_CHECK = M12.slice(0, M12.indexOf("do $$"));   // só as revogações, sem a autoverificação
await ok("estado atual: nenhum privilégio padrão nem de tabela concede TRUNCATE/TRIGGER/REFERENCES a PUBLIC", async () => {
  await su();
  const d = await q(`select 1 from pg_default_acl d cross join lateral aclexplode(d.defaclacl) a where d.defaclrole='postgres'::regrole
    and d.defaclobjtype='r' and a.grantee=0 and a.privilege_type in ('TRUNCATE','TRIGGER','REFERENCES')`);
  const t = await q(`select 1 from pg_class c join pg_namespace n on n.oid=c.relnamespace cross join lateral aclexplode(coalesce(c.relacl, acldefault('r', c.relowner))) a
    where n.nspname in ('public','private') and c.relkind in ('r','p','v','m','f') and a.grantee=0 and a.privilege_type in ('TRUNCATE','TRIGGER','REFERENCES')`);
  return d.length === 0 && t.length === 0;
});
await ok("PUBLIC: padrão de postgres em public com TRUNCATE para PUBLIC → migration 12 falha com mensagem clara", async () => {
  const r = await execRolledBack(`alter default privileges for role postgres in schema public grant truncate on tables to public`, M12);
  if (!/concedido a PUBLIC/.test(r) || !/public:TRUNCATE/.test(r)) throw new Error(r); return true;
});
await ok("PUBLIC: padrão GLOBAL de postgres com TRIGGER para PUBLIC → migration 12 falha", async () => {
  const r = await execRolledBack(`alter default privileges for role postgres grant trigger on tables to public`, M12);
  if (!/concedido a PUBLIC/.test(r) || !/\(global\):TRIGGER/.test(r)) throw new Error(r); return true;
});
await ok("PUBLIC: padrão de postgres em private com REFERENCES para PUBLIC → migration 12 falha", async () => {
  const r = await execRolledBack(`alter default privileges for role postgres in schema private grant references on tables to public`, M12);
  if (!/concedido a PUBLIC/.test(r) || !/private:REFERENCES/.test(r)) throw new Error(r); return true;
});
await ok("PUBLIC: tabela criada DEPOIS sob padrão para PUBLIC herda o privilégio (o risco existe)", async () => {
  const r = await execRolledBack(`alter default privileges for role postgres in schema public grant truncate on tables to public`,
    `create table public.zz_pub (id int primary key); alter table public.zz_pub enable row level security`,
    `do $$ begin if not has_table_privilege('service_role', 'public.zz_pub', 'TRUNCATE') or not has_table_privilege('anon', 'public.zz_pub', 'TRUNCATE')
       then raise exception 'herança não reproduzida'; end if; end $$`);
  return r === "ok";
});
await ok("PUBLIC: tabela criada DEPOIS da migration com TRUNCATE para PUBLIC → reexecução da autoverificação falha nomeando a tabela", async () => {
  const r = await execRolledBack(`alter default privileges for role postgres in schema public grant truncate on tables to public`,
    `create table public.zz_pub (id int primary key); alter table public.zz_pub enable row level security`,
    `alter default privileges for role postgres in schema public revoke truncate on tables from public`, M12);
  if (!/Tabela com privilégio concedido a PUBLIC/.test(r) || !/public\.zz_pub:TRUNCATE/.test(r)) throw new Error(r); return true;
});
await ok("PUBLIC: GRANT explícito a PUBLIC em tabela existente → migration 12 falha nomeando a tabela", async () => {
  const r = await execRolledBack(`grant references on public.payments to public`, M12);
  if (!/Tabela com privilégio concedido a PUBLIC/.test(r) || !/public\.payments:REFERENCES/.test(r)) throw new Error(r); return true;
});
await ok("PUBLIC: a migration 12 NÃO revoga nada de PUBLIC automaticamente (padrão e tabela preservados)", async () => {
  const r = await execRolledBack(`alter default privileges for role postgres in schema public grant truncate on tables to public`,
    `grant references on public.payments to public`, M12_NO_CHECK,
    `do $$ begin
       if not exists (select 1 from pg_default_acl d cross join lateral aclexplode(d.defaclacl) a
                       where d.defaclrole='postgres'::regrole and d.defaclobjtype='r' and a.grantee=0 and a.privilege_type='TRUNCATE')
       then raise exception 'padrão PUBLIC foi revogado'; end if;
       if not exists (select 1 from pg_class c cross join lateral aclexplode(c.relacl) a
                       where c.oid='public.payments'::regclass and a.grantee=0 and a.privilege_type='REFERENCES')
       then raise exception 'grant PUBLIC foi revogado'; end if; end $$`);
  return r === "ok";
});
await ok("PUBLIC: privilégio de DML a PUBLIC não é alvo desta verificação (só TRUNCATE/TRIGGER/REFERENCES); reexecução limpa passa", async () =>
  (await execRolledBack(M12)) === "ok");

// ---- Abrangência: schemas gerenciados pelo Supabase (storage etc.) ficam fora da migration 12.
console.log("\n== Migration 12: abrangência (global + public + private; storage e gerenciados fora)");
const STORAGE_DEFACL_SQL = `select coalesce(string_agg(format('%s/%s:%s', d.defaclobjtype, a.grantee::regrole, a.privilege_type), ',' order by 1), '')
  from pg_default_acl d join pg_namespace n on n.oid = d.defaclnamespace cross join lateral aclexplode(d.defaclacl) a
  where d.defaclrole = 'postgres'::regrole and n.nspname = 'storage'`;
const STORAGE_OBJACL_SQL = `select coalesce(string_agg(format('%s:%s', c.relname, c.relacl::text), ',' order by 1), '')
  from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'storage'`;
await ok("stub reproduz o Supabase: padrão de postgres EM storage concede TRUNCATE/REFERENCES/TRIGGER a anon, authenticated e service_role", async () => {
  await su();
  const r = await q(`select count(distinct (a.grantee, a.privilege_type))::int n from pg_default_acl d join pg_namespace n on n.oid = d.defaclnamespace
    cross join lateral aclexplode(d.defaclacl) a where d.defaclrole = 'postgres'::regrole and n.nspname = 'storage' and d.defaclobjtype = 'r'
    and a.grantee in ('anon'::regrole, 'authenticated'::regrole, 'service_role'::regrole) and a.privilege_type in ('TRUNCATE','TRIGGER','REFERENCES')`);
  return r[0].n === 9;
});
await ok("migration 12 passa com os privilégios padrão de storage presentes (cenário da falha em DESENROLA-TESTE)", async () =>
  (await execRolledBack(M12)) === "ok");
await ok("regressão: a autoverificação ANTIGA (sem o filtro de schema) falharia apontando storage — o teste acima detecta a falha real", async () => {
  const filt = "     and (d.defaclnamespace = 0 or n.nspname in ('public', 'private'))\n";
  if (M12.split(filt).length !== 3) throw new Error("filtro de schema esperado nas verificações 0a e 2");
  const r = await execRolledBack(M12.split(filt).join(""));
  if (!/Privilégio padrão indevido/.test(r) || !/storage\/(anon|authenticated|service_role):(TRUNCATE|TRIGGER|REFERENCES)/.test(r)) throw new Error(r);
  return true;
});
await ok("migration 12 NÃO altera privilégios de storage (padrões e ACL de objetos idênticos antes/depois)", async () => {
  await su();
  const before = [(await q(STORAGE_DEFACL_SQL))[0], (await q(STORAGE_OBJACL_SQL))[0]];
  const r = await execRolledBack(M12, `do $$ begin
      if (${STORAGE_DEFACL_SQL}) is distinct from ${"$q$"}${Object.values(before[0])[0]}${"$q$"} then raise exception 'padrão de storage alterado'; end if;
      if (${STORAGE_OBJACL_SQL}) is distinct from ${"$q$"}${Object.values(before[1])[0]}${"$q$"} then raise exception 'ACL de objetos de storage alterada'; end if;
    end $$`);
  if (!Object.values(before[0])[0]) throw new Error("snapshot vazio");
  return r === "ok";
});
await ok("migration 12 não usa storage nem outros schemas gerenciados em comandos (só public/private e global)", () => {
  const cmds = M12.split("\n").filter((l) => !/^\s*--/.test(l)).join("\n");
  const bad = cmds.match(/\b(storage|auth|realtime|graphql_public|extensions|vault|supabase_functions)\./g);
  const ddl = cmds.match(/in schema (\w+)/g) ?? [];
  if (bad) throw new Error(bad.join(","));
  if (ddl.some((x) => !/in schema (public|private)$/.test(x))) throw new Error(ddl.join(","));
  return true;
});
await ok("padrão para PUBLIC em storage (gerenciado) não bloqueia a migration 12", async () =>
  (await execRolledBack(`alter default privileges for role postgres in schema storage grant truncate, trigger, references on tables to public`, M12)) === "ok");
await ok("padrão de outro schema gerenciado (realtime) com D/t/x para papéis da API não bloqueia a migration 12", async () =>
  (await execRolledBack(`create schema realtime`,
    `alter default privileges for role postgres in schema realtime grant truncate, trigger, references on tables to anon, authenticated, service_role`,
    `create table realtime.zz_msg (id int primary key)`, `grant truncate on realtime.zz_msg to anon, public`, M12)) === "ok");
await ok("GRANT de TRUNCATE/TRIGGER/REFERENCES em tabela de storage (anon e PUBLIC) não bloqueia a migration 12", async () =>
  (await execRolledBack(`grant truncate, trigger, references on storage.buckets to anon, public`, M12)) === "ok");
await ok("continua bloqueando: padrão GLOBAL de postgres com TRUNCATE para anon → migration 12 falha", async () => {
  const r = await execRolledBack(`alter default privileges for role postgres grant truncate on tables to anon`, M12);
  if (!/Privilégio padrão indevido/.test(r) || !/\*\/anon:TRUNCATE/.test(r)) throw new Error(r); return true;
});
await ok("continua bloqueando: padrão de postgres em public com TRIGGER para authenticated → migration 12 falha", async () => {
  const r = await execRolledBack(`alter default privileges for role postgres in schema public grant trigger on tables to authenticated`, M12);
  if (!/Privilégio padrão indevido/.test(r) || !/public\/authenticated:TRIGGER/.test(r)) throw new Error(r); return true;
});
await ok("continua bloqueando: padrão de postgres em private com REFERENCES para anon → migration 12 falha", async () => {
  const r = await execRolledBack(`alter default privileges for role postgres in schema private grant references on tables to anon`, M12);
  if (!/Privilégio padrão indevido/.test(r) || !/private\/anon:REFERENCES/.test(r)) throw new Error(r); return true;
});
await ok("continua bloqueando: GRANT de TRUNCATE a authenticated em tabela de public → migration 12 falha", async () => {
  const r = await execRolledBack(`grant truncate on public.payments to authenticated`, M12);
  if (!/Privilégio indevido em tabela/.test(r) || !/public\.payments→authenticated:TRUNCATE/.test(r)) throw new Error(r); return true;
});
await ok("continua bloqueando: tabela de private com dono diferente de postgres → migration 12 falha", async () => {
  const r = await execRolledBack(`create role zz_owner nologin`, `create table private.zz_t (id int primary key)`,
    `alter table private.zz_t owner to zz_owner`, M12);
  if (!/Tabela fora do dono esperado/.test(r) || !/private\.zz_t \(zz_owner\)/.test(r)) throw new Error(r); return true;
});
await anon();
await denied("anon não chama private.is_admin()", () => q(`select private.is_admin()`), /permission denied/);
await denied("anon não chama private.store_has_paid_access()", () => q(`select private.store_has_paid_access(gen_random_uuid())`), /permission denied/);

// ---------------------------------------------------------------- Identidade
console.log("\n== Identidade e cadastro");
const A = { m1: "a0000000-0000-4000-8000-000000000001", m2: "a0000000-0000-4000-8000-000000000002", m3: "a0000000-0000-4000-8000-000000000003",
  l1: "a0000000-0000-4000-8000-000000000011", l2: "a0000000-0000-4000-8000-000000000012", l3: "a0000000-0000-4000-8000-000000000013",
  l4: "a0000000-0000-4000-8000-000000000014", l5: "a0000000-0000-4000-8000-000000000015", adm: "a0000000-0000-4000-8000-0000000000aa" };
const P = {};
await su();
const signup = (id, meta) => q(`insert into auth.users (id, raw_user_meta_data) values ($1, $2)`, [id, meta]);
await ok("cadastro de motoboy cria perfil com id próprio (≠ auth id)", async () => {
  await signup(A.m1, { role: "motoboy", full_name: "João Silva", phone: "11999990001" });
  const r = await one(`select id, role from profiles where auth_user_id=$1`, [A.m1]); P.m1 = r.id; return r.role === "motoboy" && r.id !== A.m1;
});
for (const [k, role, name, phone] of [["m2", "motoboy", "Ana Souza", "11999990002"], ["m3", "motoboy", "Rui Lima", "11999990003"],
  ["l1", "lojista", "Carla Pizza", "11988880001"], ["l2", "lojista", "Beto Lanches", "11988880002"], ["l3", "lojista", "Dani Sushi", "11988880003"],
  ["l4", "lojista", "Edu Burger", "11988880004"], ["l5", "lojista", "Fabi Açaí", "11988880005"], ["adm", "lojista", "Admin", "11977770000"]]) {
  await signup(A[k], { role, full_name: name, phone }); P[k] = (await one(`select id from profiles where auth_user_id=$1`, [A[k]])).id;
}
await q(`update profiles set role='admin' where id=$1`, [P.adm]);
await denied("papel admin via user_metadata é bloqueado", () => signup("a0000000-0000-4000-8000-0000000000f1", { role: "admin", full_name: "X Y", phone: "11900000000" }), /inválido/);
await denied("cadastro sem telefone é bloqueado", () => signup("a0000000-0000-4000-8000-0000000000f2", { role: "motoboy", full_name: "Sem Fone" }), /phone_required/);
await ok("usuário sem metadados não ganha perfil", async () => { await signup("a0000000-0000-4000-8000-0000000000f3", {}); return (await q(`select 1 from profiles where auth_user_id='a0000000-0000-4000-8000-0000000000f3'`)).length === 0; });
await su(); await q(`insert into legal_document_versions (document, version, effective_at, is_current) values ('termos_uso','2026-12',now(),true)`);

await as(A.m1);
await denied("motoboy não altera o próprio papel", () => q(`update profiles set role='admin' where id=$1`, [P.m1]), /permission denied/);
await denied("motoboy não altera o próprio status", () => q(`update profiles set status='ativo' where id=$1`, [P.m1]), /permission denied/);
await ok("motoboy não lê perfil privado de outro", async () => (await q(`select * from profiles where id=$1`, [P.l1])).length === 0);
await ok("aceite de versão válida dos termos", () => q(`insert into terms_acceptances (profile_id, document, version) values ($1,'termos_uso','2026-12')`, [P.m1]));
await denied("aceite de versão inexistente é rejeitado", () => q(`insert into terms_acceptances (profile_id, document, version) values ($1,'termos_uso','9.9')`, [P.m1]), /foreign key/);
const photo = (owner) => `${owner}/${crypto.randomUUID()}.jpg`;
const m1Photo = photo(P.m1);
await ok("motoboy cria perfil profissional com foto na própria pasta", () => q(`insert into courier_profiles (user_id, display_name, photo_path, state, city, neighborhood, is_available, show_whatsapp) values ($1,'João',$2,'SP','São Paulo','Vila Mariana',true,true)`, [P.m1, m1Photo]));
await denied("A1: foto com caminho de outro usuário é rejeitada", () => q(`update courier_profiles set photo_path=$2 where user_id=$1`, [P.m1, photo(P.m2)]), /courier_photo_path_owner/);
await denied("A1: caminho com '..' é rejeitado", () => q(`update courier_profiles set photo_path=$2 where user_id=$1`, [P.m1, `${P.m1}/../x.jpg`]), /courier_photo_path_owner/);
await ok("C1: data de nascimento privada gravada", () => q(`insert into courier_private (user_id, birth_date) values ($1, (current_date - interval '28 years')::date)`, [P.m1]));
await denied("C1: data de nascimento futura rejeitada", () => q(`update courier_private set birth_date = current_date + 1 where user_id=$1`, [P.m1]), /futuro/);
await as(A.m2); await q(`insert into courier_profiles (user_id, display_name, state, city, neighborhood) values ($1,'Ana','SP','Sao Paulo','Moema')`, [P.m2]);
await q(`insert into courier_private (user_id, birth_date) values ($1, (current_date - interval '31 years' + interval '1 day')::date)`, [P.m2]);
await as(A.m3); await q(`insert into courier_profiles (user_id, display_name, state, city, neighborhood) values ($1,'Rui','SP','São Paulo','Centro')`, [P.m3]);
await as(A.l1);
await denied("lojista não cria perfil de motoboy", () => q(`insert into courier_profiles (user_id, display_name, state, city, neighborhood) values ($1,'X','SP','SP','Centro')`, [P.l1]), /row-level security/);
await ok("C1: lojista não lê data de nascimento", async () => (await q(`select * from courier_private`)).length === 0);
await ok("lojista não lê courier_profiles diretamente", async () => (await q(`select * from courier_profiles`)).length === 0);

// ---------------------------------------------------------------- Lojas e cobrança
console.log("\n== Várias lojas, cobertura e assinaturas (T1–T5, T9, T10)");
const S = {};
const mkStore = async (k, owner, name, nb = "Vila Mariana") => { await as(A[owner]); S[k] = (await one(`insert into stores (owner_id, name, state, city, neighborhood) values ($1,$2,'SP','São Paulo',$3) returning id`, [P[owner], name, nb])).id; };
await ok("lojista cria 2 lojas (várias por lojista)", async () => { await mkStore("a", "l1", "Pizzaria Boa"); await mkStore("b", "l1", "Pizzaria Boa 2", "Moema"); return !!S.a && !!S.b; });
await as(A.l1);
await q(`insert into store_private (store_id, phone, whatsapp) values ($1,'1133334444','11955554444')`, [S.a]);
await denied("A1: logo com prefixo de outra loja é rejeitado", () => q(`update stores set logo_path=$2 where id=$1`, [S.a, `${S.b}/${crypto.randomUUID()}.png`]), /store_logo_path_owner/);
const logoA = `${S.a}/${crypto.randomUUID()}.png`;
await ok("logo na pasta da própria loja", () => q(`update stores set logo_path=$2, show_whatsapp=true where id=$1`, [S.a, logoA]));
await as(A.m1);
await denied("motoboy não cria loja", () => q(`insert into stores (owner_id, name, state, city, neighborhood) values ($1,'X','SP','SP','Centro')`, [P.m1]), /row-level security/);
await anon();
await ok("sem assinatura: loja oculta ao público", async () => (await q(`select id from stores`)).length === 0);
await as(A.l1);
await ok("dono vê a própria loja oculta (T-V3: RLS usa owner_id sem grant de coluna)", async () => (await q(`select id from stores`)).length === 2);
await ok("list_my_stores devolve colunas restritas ao dono", async () => (await q(`select owner_id from list_my_stores()`)).every((r) => r.owner_id === P.l1));
await denied("dono sem assinatura não publica oportunidade", () => q(`insert into opportunities (store_id,state,city,neighborhood,modality,shift,remuneration) values ($1,'SP','São Paulo','Vila Mariana','fixo','Noite','R$ 100')`, [S.a]), /row-level security/);

// Helpers de cobrança (servidor)
let evtN = 0;
const ev = async (minutesAgo = 0) => { await svc(); return (await one(`select event_pk from private.record_provider_event('prov', $1, 'x', now() - make_interval(mins => $2), '{}')`, [`evt_${++evtN}`, minutesAgo])).event_pk; };
const checkout = async (owner, store, key) => { await svc(); return (await one(`select private.begin_checkout($1,$2,'mensal','prov',$3) r`, [P[owner], store, key])).r; };
const apply = async (sub, status, minutesAgo = 0, extra = {}) => { const e = await ev(minutesAgo); await svc();
  return (await one(`select private.apply_subscription_state($1,$2,$3, now() - interval '1 day', now() + interval '30 days', $4) r`, [sub, e, status, extra.cancelAtEnd ?? null])).r; };
const paid = async (store) => { await su(); return (await one(`select private.store_has_paid_access($1) v`, [store])).v; };

let subL1;
await ok("checkout por conta (service_role) cria pendente", async () => { subL1 = (await checkout("l1", null, "key-l1-0001")).subscription_id; return !!subL1; });
await ok("mesma idempotency_key devolve a mesma assinatura", async () => (await checkout("l1", null, "key-l1-0001")).reused === true);
await ok("C4: novo checkout do mesmo escopo substitui o pendente (sem travar)", async () => {
  const r = await checkout("l1", null, "key-l1-0002"); await su();
  const old = await one(`select status from subscriptions where id=$1`, [subL1]);
  const act = await one(`select count(*)::int n from provider_action_requests where subscription_id=$1 and action='cancelar_checkout'`, [subL1]);
  const prevSub = subL1; subL1 = r.subscription_id; return old.status === "cancelada" && act.n === 1 && r.superseded[0] === prevSub;
});
await ok("ativação por conta cobre as 2 lojas", async () => (await apply(subL1, "ativa")) === "aplicado" && (await su(), (await q(`select 1 from store_billing_coverage where subscription_id=$1`, [subL1])).length === 2));
await ok("acesso pago ativo nas duas lojas", async () => (await paid(S.a)) && (await paid(S.b)));
await ok("nova loja herda a cobertura da conta", async () => { await mkStore("c", "l1", "Pizzaria Boa 3", "Centro"); return paid(S.c); });
await denied("checkout por loja para loja já coberta é recusado", () => checkout("l1", S.a, "key-l1-0003"), /já possui|coberta/);
await denied("checkout do mesmo escopo com assinatura vigente é recusado", () => checkout("l1", null, "key-l1-0004"), /já possui/);
await as(A.l1);
await denied("lojista não cria assinatura diretamente", () => q(`insert into subscriptions (subscriber_id, plan, price, provider, idempotency_key) values ($1,'mensal',59.99,'x','key-direct-01')`, [P.l1]), /permission denied/);
await svc();
await deniedLayers("T12: status alterado direto (sem evento do provedor) é bloqueado", `update subscriptions set status='cancelada' where id=$1`, [subL1], /evento do provedor/);
await deniedLayers("assinatura de loja de outro dono é rejeitada", `insert into subscriptions (subscriber_id, store_id, plan, price, provider, idempotency_key) values ($1,$2,'mensal',59.99,'prov','key-other-01')`, [P.l2, S.a], /responsável/);

// T1 — mesmo escopo (conta sem lojas): ativação tardia de pendente substituído
await ok("T1: ativação duplicada no mesmo escopo → conflito persistente, sem duplicar", async () => {
  const a = (await checkout("l2", null, "key-l2-0001")).subscription_id;
  const b = (await checkout("l2", null, "key-l2-0002")).subscription_id;   // a vira cancelada
  if ((await apply(b, "ativa")) !== "aplicado") throw new Error("b não ativou");
  const r = await apply(a, "ativa");                                       // pagamento tardio do checkout antigo
  await su();
  const sa = await one(`select status, needs_review from subscriptions where id=$1`, [a]);
  const c = await one(`select kind from subscription_conflicts where subscription_id=$1`, [a]);
  const au = await one(`select count(*)::int n from audit_logs where action='subscription.activation_conflict' and entity_id=$1`, [a]);
  const cur = await one(`select count(*)::int n from subscriptions where subscriber_id=$1 and status in ('ativa','inadimplente')`, [P.l2]);
  return r === "conflito" && sa.status === "cancelada" && sa.needs_review && c.kind === "violacao_unicidade" && au.n === 1 && cur.n === 1;
});

// T2 — conta × loja, nas duas ordens, 3 lojas e só 1 em conflito
await mkStore("l3a", "l3", "Sushi 1"); await mkStore("l3b", "l3", "Sushi 2"); await mkStore("l3c", "l3", "Sushi 3");
await ok("T2a: loja ativa antes, conta depois → conflito e ZERO cobertura parcial", async () => {
  const acc = (await checkout("l3", null, "key-l3-acc1")).subscription_id;
  const st = (await checkout("l3", S.l3a, "key-l3-st01")).subscription_id;
  if ((await apply(st, "ativa")) !== "aplicado") throw new Error("loja não ativou");
  const r = await apply(acc, "ativa"); await su();
  const cov = await one(`select count(*)::int n from store_billing_coverage where subscription_id=$1`, [acc]);
  const c = await one(`select kind, store_id from subscription_conflicts where subscription_id=$1`, [acc]);
  const sa = await one(`select status, needs_review from subscriptions where id=$1`, [acc]);
  return r === "conflito" && cov.n === 0 && c.kind === "cobertura_sobreposta" && c.store_id === S.l3a && sa.status === "pendente" && sa.needs_review;
});
await mkStore("l4a", "l4", "Burger 1"); await mkStore("l4b", "l4", "Burger 2"); await mkStore("l4c", "l4", "Burger 3");
await ok("T2b: conta ativa antes, loja depois → conflito, cobertura da conta intacta", async () => {
  const acc = (await checkout("l4", null, "key-l4-acc1")).subscription_id;
  const st = (await checkout("l4", S.l4b, "key-l4-st01")).subscription_id;
  if ((await apply(acc, "ativa")) !== "aplicado") throw new Error("conta não ativou");
  const r = await apply(st, "ativa"); await su();
  const covAcc = await one(`select count(*)::int n from store_billing_coverage where subscription_id=$1`, [acc]);
  const covSt = await one(`select count(*)::int n from store_billing_coverage where subscription_id=$1`, [st]);
  return r === "conflito" && covAcc.n === 3 && covSt.n === 0;
});

// CNPJ — opcional, único quando informado; numérico e alfanumérico (IN RFB 2.229/2024)
console.log("\n== CNPJ (opcional, único quando informado; numérico e alfanumérico)");
await as(A.l1);
await ok("CNPJ: loja sem CNPJ é aceita (S.b)", () => q(`insert into store_private (store_id, phone) values ($1,'1133335555')`, [S.b]));
await as(A.l4);
await ok("CNPJ: várias lojas com CNPJ nulo não conflitam", async () => { await q(`insert into store_private (store_id) values ($1)`, [S.l4b]); await q(`insert into store_private (store_id) values ($1)`, [S.l4c]); return true; });
await as(A.l1);
await ok("CNPJ: CNPJ informado é gravado", () => q(`update store_private set cnpj='12345678000195' where store_id=$1`, [S.a]));
await as(A.l4);
await denied("CNPJ: duplicidade entre lojistas diferentes é rejeitada", () => q(`insert into store_private (store_id, cnpj) values ($1,'12345678000195')`, [S.l4a]), /store_private_cnpj_unique|duplicate/);
await ok("CNPJ: a mesma loja segue cadastrável sem CNPJ após a recusa", () => q(`insert into store_private (store_id) values ($1)`, [S.l4a]));
await as(A.l1);
await denied("CNPJ: duplicidade entre lojas do mesmo lojista é rejeitada", () => q(`update store_private set cnpj='12345678000195' where store_id=$1`, [S.b]), /store_private_cnpj_unique|duplicate/);
await ok("CNPJ: outro CNPJ válido é aceito", () => q(`update store_private set cnpj='98765432000198' where store_id=$1`, [S.b]));
await ok("CNPJ: formato com pontuação é gravado só com os 14 dígitos", async () => {
  await as(A.l4); await q(`update store_private set cnpj='11.222.333/0001-81' where store_id=$1`, [S.l4a]);
  await su(); return (await one(`select cnpj from store_private where store_id=$1`, [S.l4a])).cnpj === "11222333000181";
});
await as(A.l1);
await denied("CNPJ: mesmo CNPJ SEM pontuação em outra loja é rejeitado (duplicidade canônica)", () => q(`update store_private set cnpj='11222333000181' where store_id=$1`, [S.b]), /store_private_cnpj_unique/);
await as(A.l4);
await denied("CNPJ: mesmo CNPJ COM pontuação de outra loja é rejeitado (12.345.678/0001-95 = S.a)", () => q(`update store_private set cnpj='12.345.678/0001-95' where store_id=$1`, [S.l4b]), /store_private_cnpj_unique/);
await denied("CNPJ: dígito verificador inválido é rejeitado", () => q(`update store_private set cnpj='11222333000182' where store_id=$1`, [S.l4b]), /CNPJ inválido/);
await denied("CNPJ: sequência repetida é rejeitada", () => q(`update store_private set cnpj='11.111.111/1111-11' where store_id=$1`, [S.l4b]), /CNPJ inválido/);
await denied("CNPJ: zeros são rejeitados", () => q(`update store_private set cnpj='00000000000000' where store_id=$1`, [S.l4b]), /CNPJ inválido/);
await denied("CNPJ: letra com dígitos verificadores errados é rejeitada (1A222333000181)", () => q(`update store_private set cnpj='1A222333000181' where store_id=$1`, [S.l4b]), /CNPJ inválido/);
await denied("CNPJ: tamanho errado é rejeitado", () => q(`update store_private set cnpj='1122233300018' where store_id=$1`, [S.l4b]), /CNPJ inválido/);
await ok("CNPJ: texto vazio vira NULL (opcional)", async () => {
  await q(`update store_private set cnpj='' where store_id=$1`, [S.l4b]);
  await su(); return (await one(`select cnpj from store_private where store_id=$1`, [S.l4b])).cnpj === null;
});
await svc();
await deniedLayers("CNPJ: CNPJ fora do formato canônico válido não é gravado por ninguém", `update store_private set cnpj='11222333000180' where store_id=$1`, [S.l4c], /CNPJ inválido/);
await su();
// CNPJ alfanumérico — referência independente em JS do algoritmo oficial (Receita/Serpro):
// valor = código ASCII − 48; pesos 2..9 da direita para a esquerda; resto < 2 → DV 0.
const cnpjDv = (base12) => {
  const v = [...base12].map((c) => c.charCodeAt(0) - 48);
  const w1 = [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2], w2 = [6, ...w1];
  const s1 = v.reduce((a, x, i) => a + x * w1[i], 0); const d1 = s1 % 11 < 2 ? 0 : 11 - (s1 % 11);
  const s2 = [...v, d1].reduce((a, x, i) => a + x * w2[i], 0); const d2 = s2 % 11 < 2 ? 0 : 11 - (s2 % 11);
  return { s1, s2, dv: `${d1}${d2}` };
};
const cnpjOf = async (store) => { await su(); return (await one(`select cnpj from store_private where store_id=$1`, [store])).cnpj; };
const setCnpj = async (store, v) => { await su(); await q(`update store_private set cnpj=$2 where store_id=$1`, [store, v]); return cnpjOf(store); };
await ok("CNPJ alfa: referência JS reproduz o exemplo oficial 12.ABC.345/01DE-35 (somas 459 e 424, A=17)", () => {
  const r = cnpjDv("12ABC34501DE");
  return r.s1 === 459 && r.s2 === 424 && r.dv === "35" && "A".charCodeAt(0) - 48 === 17 && "Z".charCodeAt(0) - 48 === 42;
});
await ok("CNPJ alfa: referência JS confirma o exemplo 00.000.000/E08G-12", () => cnpjDv("00000000E08G").dv === "12");
await as(A.l4);
await ok("CNPJ alfa: exemplo oficial 12.ABC.345/01DE-35 é aceito e gravado como 12ABC34501DE35", async () => {
  await q(`update store_private set cnpj='12.ABC.345/01DE-35' where store_id=$1`, [S.l4b]); return (await cnpjOf(S.l4b)) === "12ABC34501DE35";
});
await as(A.l4);
await ok("CNPJ alfa: 00.000.000/E08G-12 é aceito e gravado como 00000000E08G12", async () => {
  await q(`update store_private set cnpj='00.000.000/E08G-12' where store_id=$1`, [S.l4c]); return (await cnpjOf(S.l4c)) === "00000000E08G12";
});
await as(A.l1);
await denied("CNPJ alfa: mesmo CNPJ em minúsculas e sem pontuação em outra loja → duplicidade canônica", () => q(`update store_private set cnpj='00000000e08g12' where store_id=$1`, [S.b]), /store_private_cnpj_unique/);
await denied("CNPJ alfa: mesmo CNPJ com máscara em outra loja → duplicidade canônica", () => q(`update store_private set cnpj='12.ABC.345/01DE-35' where store_id=$1`, [S.b]), /store_private_cnpj_unique/);
await ok("CNPJ alfa: letras minúsculas com máscara são gravadas em maiúsculas", async () => {
  await setCnpj(S.l4b, null); return (await setCnpj(S.l4b, "12.abc.345/01de-35")) === "12ABC34501DE35";
});
await ok("CNPJ alfa: maiúsculas e minúsculas misturadas viram a mesma forma canônica", async () => {
  await setCnpj(S.l4b, null); return (await setCnpj(S.l4b, "12aBc34501dE35")) === "12ABC34501DE35";
});
await ok("CNPJ alfa: espaços externos são removidos", async () => {
  await setCnpj(S.l4b, null); return (await setCnpj(S.l4b, "  12.ABC.345/01DE-35 \t")) === "12ABC34501DE35";
});
await ok("CNPJ numérico: espaços externos e máscara seguem aceitos (S.l4c → 11.444.777/0001-61)", async () => {
  await setCnpj(S.l4c, null); return (await setCnpj(S.l4c, " 11.444.777/0001-61 ")) === "11444777000161";
});
await su();  // dono: o gatilho vale para qualquer papel (service_role nem tem UPDATE)
await denied("CNPJ alfa: DV1 errado é rejeitado (12ABC34501DE45)", () => q(`update store_private set cnpj='12ABC34501DE45' where store_id=$1`, [S.l4b]), /CNPJ inválido/);
await denied("CNPJ alfa: DV2 errado é rejeitado (12ABC34501DE36)", () => q(`update store_private set cnpj='12ABC34501DE36' where store_id=$1`, [S.l4b]), /CNPJ inválido/);
await denied("CNPJ alfa: DVs trocados são rejeitados (00000000E08G21)", () => q(`update store_private set cnpj='00000000E08G21' where store_id=$1`, [S.l4b]), /CNPJ inválido/);
await denied("CNPJ alfa: letra na posição de dígito verificador é rejeitada (12ABC34501DE3A)", () => q(`update store_private set cnpj='12ABC34501DE3A' where store_id=$1`, [S.l4b]), /CNPJ inválido/);
await denied("CNPJ alfa: letra trocada sem recalcular os DVs é rejeitada (12ABD34501DE35)", () => q(`update store_private set cnpj='12ABD34501DE35' where store_id=$1`, [S.l4b]), /CNPJ inválido/);
await denied("CNPJ alfa: letra acentuada é rejeitada (12ÁBC34501DE35)", () => q(`update store_private set cnpj='12ÁBC34501DE35' where store_id=$1`, [S.l4b]), /CNPJ inválido/);
await denied("CNPJ alfa: caractere não ASCII que upper() viraria letra é rejeitado (ı → I)", () => q(`update store_private set cnpj='12ıBC34501DE35' where store_id=$1`, [S.l4b]), /CNPJ inválido/);
await denied("CNPJ alfa: espaço interno é rejeitado (só espaços externos são removidos)", () => q(`update store_private set cnpj='12 ABC 345 01DE 35' where store_id=$1`, [S.l4b]), /CNPJ inválido/);
await denied("CNPJ alfa: símbolo fora da máscara é rejeitado (12ABC345_01DE35)", () => q(`update store_private set cnpj='12ABC345_01DE35' where store_id=$1`, [S.l4b]), /CNPJ inválido/);
await denied("CNPJ alfa: 13 posições são rejeitadas", () => q(`update store_private set cnpj='2ABC34501DE35' where store_id=$1`, [S.l4b]), /CNPJ inválido/);
await denied("CNPJ alfa: 15 posições são rejeitadas", () => q(`update store_private set cnpj='12ABC34501DE350' where store_id=$1`, [S.l4b]), /CNPJ inválido/);
await ok("CNPJ alfa: cada letra A–Z em cada uma das 12 posições: trigger = referência oficial (312 aceitos, 312 DV errado recusados)", async () => {
  let okN = 0, badN = 0; await su();
  for (let pos = 0; pos < 12; pos++) for (let k = 0; k < 26; k++) {
    const ch = String.fromCharCode(65 + k);
    const base = ("90817263544" + "7").split(""); base[pos] = ch; const b = base.join("");
    const dv = cnpjDv(b).dv;
    await q(`update store_private set cnpj=null where store_id=$1`, [S.l4b]);
    await q(`update store_private set cnpj=$2 where store_id=$1`, [S.l4b, b + dv]);
    if ((await one(`select cnpj from store_private where store_id=$1`, [S.l4b])).cnpj === b + dv) okN++;
    const wrong = dv[0] + String((Number(dv[1]) + 1) % 10);
    try { await q(`update store_private set cnpj=$2 where store_id=$1`, [S.l4b, b + wrong]); } catch (e) { if (/CNPJ inválido/.test(e.message)) badN++; }
  }
  return okN === 312 && badN === 312;
});
await ok("CNPJ alfa: 300 CNPJs pseudoaleatórios (semente fixa) — trigger = referência oficial", async () => {
  let seed = 20261207, okN = 0, badN = 0; const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
  const alfa = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ"; await su();
  for (let n = 0; n < 300; n++) {
    let b = ""; for (let i = 0; i < 12; i++) b += alfa[Math.floor(rnd() * 36)];
    const dv = cnpjDv(b).dv;
    await q(`update store_private set cnpj=null where store_id=$1`, [S.l4b]);
    await q(`update store_private set cnpj=$2 where store_id=$1`, [S.l4b, b.toLowerCase() + dv]);
    if ((await one(`select cnpj from store_private where store_id=$1`, [S.l4b])).cnpj === b + dv) okN++;
    const wrong = String((Number(dv[0]) + 1) % 10) + dv[1];
    try { await q(`update store_private set cnpj=$2 where store_id=$1`, [S.l4b, b + wrong]); } catch (e) { if (/CNPJ inválido/.test(e.message)) badN++; }
  }
  await q(`update store_private set cnpj=null where store_id=$1`, [S.l4b]);
  return okN === 300 && badN === 300;
});
await ok("CNPJ alfa: CHECK da coluna exige a forma canônica mesmo sem o gatilho (defesa em profundidade)", async () => {
  await su(); const d = (await one(`select pg_get_constraintdef(oid) d from pg_constraint where conrelid='public.store_private'::regclass and contype='c' and pg_get_constraintdef(oid) like '%cnpj%'`)).d;
  return d.includes("^[0-9A-Z]{12}[0-9]{2}$");
});
await ok("CNPJ alfa: CHECK recusa minúsculas e letra no DV se o gatilho for contornado", async () => {
  await su(); await db.exec(`alter table store_private disable trigger store_private_normalize_cnpj`);
  let n = 0;
  for (const v of ["12abc34501de35", "12ABC34501DE3A", "12.ABC.345/01DE-35"]) {
    try { await q(`update store_private set cnpj=$2 where store_id=$1`, [S.l4b, v]); } catch (e) { if (/check constraint/.test(e.message)) n++; }
  }
  await db.exec(`alter table store_private enable trigger store_private_normalize_cnpj`);
  return n === 3;
});
await ok("CNPJ: índice único parcial (where cnpj is not null) existe no catálogo", async () => {
  const r = await one(`select indisunique u, pg_get_expr(indpred, indrelid) p from pg_index where indexrelid='public.store_private_cnpj_unique'::regclass`);
  return r.u && r.p === "(cnpj IS NOT NULL)";
});

// T3 — caminho de exceção forçado (corrida simulada no 2º insert de cobertura)
await mkStore("l5a", "l5", "Açaí 1"); await mkStore("l5b", "l5", "Açaí 2");
await ok("T3: falha no meio da cobertura desfaz o bloco; conflito gravado; transação confirmada", async () => {
  const acc = (await checkout("l5", null, "key-l5-acc1")).subscription_id;
  await su();
  await db.exec(`create function public.zz_race() returns trigger language plpgsql as $f$ begin
      if new.store_id = '${S.l5b}' then raise unique_violation using message = 'corrida simulada'; end if; return new; end $f$;
    create trigger zz_race before insert on store_billing_coverage for each row execute function public.zz_race();`);
  const r = await apply(acc, "ativa"); await su();
  await db.exec(`drop trigger zz_race on store_billing_coverage; drop function public.zz_race();`);
  const cov = await one(`select count(*)::int n from store_billing_coverage where subscription_id=$1`, [acc]);
  const sa = await one(`select status, needs_review from subscriptions where id=$1`, [acc]);
  const c = await one(`select kind from subscription_conflicts where subscription_id=$1`, [acc]);
  return r === "conflito" && cov.n === 0 && sa.status === "pendente" && sa.needs_review && c.kind === "violacao_unicidade";
});

// T4 — eventos antigos/repetidos
await ok("T4: evento antigo não sobrescreve estado mais novo", async () => {
  const r = await apply(subL1, "cancelada", 60 * 24 * 365); await su();
  const e = await one(`select processed_at, processing_result from payment_provider_events order by id desc limit 1`);
  return r === "ignorado_antigo" && e.processed_at && e.processing_result === "ignorado_antigo" && (await one(`select status from subscriptions where id=$1`, [subL1])).status === "ativa";
});
await ok("T4: mesmo evento reaplicado é ignorado (idempotência)", async () => {
  await svc(); const e = await ev(); await svc();
  await q(`select private.apply_subscription_state($1,$2,'ativa', now()-interval '1 day', now()+interval '30 days')`, [subL1, e]);
  const r = (await one(`select private.apply_subscription_state($1,$2,'cancelada') r`, [subL1, e])).r; await su();
  return r === "ignorado_repetido" && (await one(`select status from subscriptions where id=$1`, [subL1])).status === "ativa";
});
await ok("webhook repetido: record_provider_event devolve o mesmo evento", async () => {
  await svc(); const a = await one(`select * from private.record_provider_event('prov','evt-dup','x',now(),'{}')`);
  const b = await one(`select * from private.record_provider_event('prov','evt-dup','x',now(),'{}')`); return a.event_pk === b.event_pk;
});
await svc();
await deniedLayers("conteúdo do evento é imutável", `update payment_provider_events set payload='{"x":1}' where event_id='evt-dup'`, [], /imutável/);
await deniedLayers("evento sem assinatura verificada é rejeitado", `insert into payment_provider_events (provider,event_id,event_type,occurred_at,signature_verified,payload) values ('prov','evt-nv','x',now(),false,'{}')`, [], /check/);
await ok("pagamento confirmado exige evento; eventos antigos ignorados", async () => {
  const e1 = await ev(10); await svc();
  await q(`select private.apply_payment_state($1,$2,'pay_1',59.99,'confirmado',now())`, [e1, subL1]);
  const e0 = await ev(20); await svc();
  const r = (await one(`select private.apply_payment_state($1,$2,'pay_1',59.99,'falhou') r`, [e0, subL1])).r;
  await su(); const p = await one(`select status, confirmed_event_id from payments where provider_payment_id='pay_1'`);
  return r === "ignorado_antigo" && p.status === "confirmado" && p.confirmed_event_id === e1;
});
await deniedLayers("pagamento confirmado sem evento vinculado é rejeitado", `insert into payments (subscription_id, provider, provider_payment_id, amount, status, paid_at) values ($1,'prov','pay_x',1,'confirmado',now())`, [subL1], /check/);
await deniedLayers("transição de pagamento inválida (confirmado → pendente)", `update payments set status='pendente' where provider_payment_id='pay_1'`, [], /não permitida/);

// W1 — empate de occurred_at (pagamentos e assinaturas), idempotência por entidade
console.log("\n== W1: eventos com o mesmo occurred_at");
const evAt = async (iso) => { await svc(); return (await one(`select event_pk from private.record_provider_event('prov', $1, 'x', $2::timestamptz, '{}')`, [`evt_${++evtN}`, iso])).event_pk; };
const pay = async (e, sub, pid, status) => { await svc(); return (await one(`select private.apply_payment_state($1,$2,$3,59.99,$4,case when $4::payment_status='confirmado' then now() end) r`, [e, sub, pid, status])).r; };
const payRow = async (pid) => { await su(); return one(`select status, confirmed_event_id, provider_state_at from payments where provider_payment_id=$1`, [pid]); };
await su(); const subL2 = (await one(`select id from subscriptions where subscriber_id=$1 and status='ativa'`, [P.l2])).id;
const T0 = "2026-12-01T10:00:00Z", T1 = "2026-12-01T10:05:00Z";
await ok("W1: pendente → confirmado com o mesmo occurred_at (ordem natural) termina confirmado", async () => {
  await pay(await evAt(T0), subL2, "pay_tie_a", "pendente");
  const eP = await evAt(T1), eC = await evAt(T1);
  const r1 = await pay(eP, subL2, "pay_tie_a", "pendente"), r2 = await pay(eC, subL2, "pay_tie_a", "confirmado");
  const p = await payRow("pay_tie_a");
  return r1 === "aplicado" && r2 === "aplicado" && p.status === "confirmado" && p.confirmed_event_id === eC;
});
await ok("W1: confirmado chega ANTES do pendente com o mesmo occurred_at → continua confirmado", async () => {
  await pay(await evAt(T0), subL2, "pay_tie_b", "pendente");
  const eP = await evAt(T1), eC = await evAt(T1);
  const r1 = await pay(eC, subL2, "pay_tie_b", "confirmado"), r2 = await pay(eP, subL2, "pay_tie_b", "pendente");
  const p = await payRow("pay_tie_b");
  const ev2 = await one(`select processed_at, processing_result from payment_provider_events where id=$1`, [eP]);
  return r1 === "aplicado" && r2 === "ignorado_empate" && p.status === "confirmado" && p.confirmed_event_id === eC
    && ev2.processed_at && ev2.processing_result === "ignorado_empate";
});
await ok("W1: primeiro evento do pagamento já empatado (confirmado depois pendente, sem estado anterior)", async () => {
  const eC = await evAt(T1), eP = await evAt(T1);
  const r1 = await pay(eC, subL2, "pay_tie_c", "confirmado"), r2 = await pay(eP, subL2, "pay_tie_c", "pendente");
  return r1 === "aplicado" && r2 === "ignorado_empate" && (await payRow("pay_tie_c")).status === "confirmado";
});
await ok("W1: evento descartado no empate fica registrado (não silencioso)", async () => {
  await su(); const r = await q(`select result, count(*)::int n from provider_event_applications where entity_type='payment' and entity_key='pay_tie_b' group by result order by result`);
  return r.map((x) => x.result + ":" + x.n).join(",") === "aplicado:2,ignorado_empate:1";
});
await ok("W1: reentrega do mesmo evento é idempotente (ignorado_repetido, estado inalterado)", async () => {
  await su(); const eC = (await one(`select confirmed_event_id from payments where provider_payment_id='pay_tie_a'`)).confirmed_event_id;
  const r = await pay(eC, subL2, "pay_tie_a", "confirmado"); const p = await payRow("pay_tie_a");
  return r === "ignorado_repetido" && p.status === "confirmado" && p.confirmed_event_id === eC;
});
await ok("W1: reentrega do pendente após confirmado (empate) não rebaixa", async () => {
  await su(); const eP = (await one(`select a.event_id from provider_event_applications a where a.entity_key='pay_tie_a' and a.result='aplicado' order by a.event_id limit 1 offset 1`)).event_id;
  const r = await pay(eP, subL2, "pay_tie_a", "pendente");
  return r === "ignorado_repetido" && (await payRow("pay_tie_a")).status === "confirmado";
});
await ok("W1: evento POSTERIOR com transição proibida não aborta nem altera (transicao_invalida)", async () => {
  const r = await pay(await evAt("2026-12-01T11:00:00Z"), subL2, "pay_tie_a", "pendente");
  return r === "transicao_invalida" && (await payRow("pay_tie_a")).status === "confirmado";
});
await ok("W1: evento posterior com transição permitida aplica (confirmado → estornado)", async () => {
  const r = await pay(await evAt("2026-12-01T12:00:00Z"), subL2, "pay_tie_a", "estornado");
  return r === "aplicado" && (await payRow("pay_tie_a")).status === "estornado";
});
await ok("W1: evento antigo continua ignorado (ignorado_antigo)", async () => {
  const r = await pay(await evAt("2026-12-01T09:00:00Z"), subL2, "pay_tie_a", "confirmado");
  return r === "ignorado_antigo" && (await payRow("pay_tie_a")).status === "estornado";
});
// Assinaturas: mesmo critério de ordenação; empate com status diferente → revisão
const applyAt = async (sub, e, status) => { await svc(); return (await one(`select private.apply_subscription_state($1,$2,$3, now() - interval '1 day', now() + interval '30 days') r`, [sub, e, status])).r; };
const TS = new Date(Date.now() + 30 * 86400000).toISOString();  // posterior ao estado atual
let eTieA, eTieB;
await ok("W1 (assinatura): empate com status diferente → não aplicado, needs_review + auditoria", async () => {
  eTieA = await evAt(TS); eTieB = await evAt(TS);
  const r1 = await applyAt(subL2, eTieA, "ativa"), r2 = await applyAt(subL2, eTieB, "inadimplente"); await su();
  const s = await one(`select status, needs_review from subscriptions where id=$1`, [subL2]);
  const a = await one(`select count(*)::int n from audit_logs where action='subscription.event_tie' and entity_id=$1`, [subL2]);
  return r1 === "aplicado" && r2 === "empate_revisao" && s.status === "ativa" && s.needs_review && a.n === 1;
});
await ok("W1 (assinatura): reentrega de evento já aplicado → ignorado_repetido (não vira empate)", async () => {
  const r = await applyAt(subL2, eTieA, "ativa"); const r2 = await applyAt(subL2, eTieB, "inadimplente"); await su();
  const a = await one(`select count(*)::int n from audit_logs where action='subscription.event_tie' and entity_id=$1`, [subL2]);
  return r === "ignorado_repetido" && r2 === "ignorado_repetido" && a.n === 1;
});
await ok("W1 (assinatura): empate com o MESMO status aplica (atualiza dados)", async () => (await applyAt(subL2, await evAt(TS), "ativa")) === "aplicado");
await ok("W1 (assinatura): resultado de cada evento registrado por entidade", async () => {
  await su(); const r = await q(`select result from provider_event_applications where entity_type='subscription' and entity_key=$1 and event_id in ($2,$3) order by event_id`, [subL2, eTieA, eTieB]);
  return r.map((x) => x.result).join(",") === "aplicado,empate_revisao";
});
await anon();
await denied("provider_event_applications inacessível a anon", () => q(`select * from provider_event_applications`), /permission denied/);
await as(A.l2);
await denied("provider_event_applications inacessível a authenticated", () => q(`select * from provider_event_applications`), /permission denied/);

// Empate entre estados NÃO comparáveis (confirmado × cancelado): conflito para revisão manual
console.log("\n== Pagamentos: conflito confirmado × cancelado e resolução administrativa");
const conflictOf = async (pid) => { await su(); return one(`select c.* from payment_conflicts c join payments p on p.id=c.payment_id where p.provider_payment_id=$1 order by c.id desc limit 1`, [pid]); };
let ccA = {}, ccB = {};
await ok("Conflito: confirmado e depois cancelado no mesmo occurred_at → em_revisao, nenhum escolhido", async () => {
  await pay(await evAt(T0), subL2, "pay_cc_a", "pendente");
  ccA.c = await evAt(T1); ccA.x = await evAt(T1);
  const r1 = await pay(ccA.c, subL2, "pay_cc_a", "confirmado"), r2 = await pay(ccA.x, subL2, "pay_cc_a", "cancelado");
  const p = await payRow("pay_cc_a"); const c = await conflictOf("pay_cc_a");
  return r1 === "aplicado" && r2 === "conflito_revisao" && p.status === "em_revisao"
    && c.current_event_id === ccA.c && c.current_status === "confirmado" && c.event_id === ccA.x && c.event_status === "cancelado" && c.resolved_at === null;
});
await ok("Conflito: ordem inversa (cancelado antes do confirmado) → mesmo resultado em_revisao", async () => {
  await pay(await evAt(T0), subL2, "pay_cc_b", "pendente");
  ccB.c = await evAt(T1); ccB.x = await evAt(T1);
  const r1 = await pay(ccB.x, subL2, "pay_cc_b", "cancelado"), r2 = await pay(ccB.c, subL2, "pay_cc_b", "confirmado");
  const p = await payRow("pay_cc_b"); const c = await conflictOf("pay_cc_b");
  return r1 === "aplicado" && r2 === "conflito_revisao" && p.status === "em_revisao"
    && c.current_event_id === ccB.x && c.event_id === ccB.c && c.event_status === "confirmado" && c.event_paid_at !== null;
});
await ok("Conflito: também sem estado anterior (os dois primeiros eventos já conflitam)", async () => {
  const e1 = await evAt(T1), e2 = await evAt(T1);
  const r1 = await pay(e1, subL2, "pay_cc_c", "confirmado"), r2 = await pay(e2, subL2, "pay_cc_c", "cancelado");
  return r1 === "aplicado" && r2 === "conflito_revisao" && (await payRow("pay_cc_c")).status === "em_revisao";
});
await ok("Conflito: os dois eventos e a ocorrência ficam na auditoria", async () => {
  await su(); const a = await one(`select metadata from audit_logs where action='payment.state_conflict' and metadata->>'event'=$1`, [String(ccA.x)]);
  return a && Number(a.metadata.current_event) === ccA.c && a.metadata.current_status === "confirmado" && a.metadata.event_status === "cancelado";
});
await ok("Conflito: reentrega do evento conflitante → ignorado_repetido, sem novo conflito", async () => {
  const r = await pay(ccA.x, subL2, "pay_cc_a", "cancelado"); await su();
  const n = await one(`select count(*)::int n from payment_conflicts c join payments p on p.id=c.payment_id where p.provider_payment_id='pay_cc_a'`);
  return r === "ignorado_repetido" && n.n === 1;
});
await ok("Conflito: evento posterior durante a revisão é retido (não aplicado) e auditado", async () => {
  const e = await evAt("2026-12-01T13:00:00Z"); const r = await pay(e, subL2, "pay_cc_a", "estornado"); await su();
  const a = await one(`select count(*)::int n from audit_logs where action='payment.event_held' and metadata->>'event'=$1`, [String(e)]);
  return r === "retido_revisao" && (await payRow("pay_cc_a")).status === "em_revisao" && a.n === 1;
});
await ok("Conflito: evento antigo durante a revisão continua ignorado_antigo", async () => (await pay(await evAt("2026-12-01T09:00:00Z"), subL2, "pay_cc_a", "pendente")) === "ignorado_antigo");
await svc();
await deniedLayers("Conflito: pagamento não sai da revisão por UPDATE direto", `update payments set status='cancelado' where provider_payment_id='pay_cc_a'`, [], /fluxos oficiais/);
await deniedLayers("Conflito: pagamento não entra em revisão por UPDATE direto", `update payments set status='em_revisao' where provider_payment_id='pay_tie_c'`, [], /fluxos oficiais/);
await denied("Conflito: evento do provedor não pode informar 'em_revisao'", async () => pay(await evAt("2026-12-01T14:00:00Z"), subL2, "pay_tie_c", "em_revisao"), /inválido/);
await anon();
await denied("Resolução: anon não executa a RPC", () => q(`select admin_resolve_payment_conflict(1,'cancelado','x')`), /permission denied/);
await as(A.l2);
await denied("Resolução: lojista (mesmo o titular) não resolve conflito", async () => { const c = await conflictOf("pay_cc_a"); await as(A.l2); await q(`select admin_resolve_payment_conflict($1,'cancelado','x')`, [c.id]); }, /Acesso negado/);
await ok("Resolução: titular não lê payment_conflicts (somente admin)", async () => { await as(A.l2); return (await q(`select id from payment_conflicts`)).length === 0; });
await denied("Resolução: justificativa obrigatória", async () => { const c = await conflictOf("pay_cc_a"); await as(A.adm); await q(`select admin_resolve_payment_conflict($1,'cancelado','  ')`, [c.id]); }, /Justificativa/);
await denied("Resolução: só um dos dois estados em conflito pode ser escolhido", async () => { const c = await conflictOf("pay_cc_a"); await as(A.adm); await q(`select admin_resolve_payment_conflict($1,'estornado','conferido')`, [c.id]); }, /estados em conflito/);
await ok("Resolução: admin escolhe 'cancelado' → pagamento cancelado, conflito resolvido e auditado", async () => {
  const c = await conflictOf("pay_cc_a"); await as(A.adm);
  await q(`select admin_resolve_payment_conflict($1,'cancelado','Conferido no painel do provedor')`, [c.id]);
  const c2 = await conflictOf("pay_cc_a"); const p = await payRow("pay_cc_a");
  const a = await one(`select count(*)::int n from audit_logs where action='payment.conflict_resolved' and (metadata->>'conflict')::bigint=$1`, [c.id]);
  return p.status === "cancelado" && c2.resolution_status === "cancelado" && c2.resolved_by === P.adm && c2.resolution_notes && a.n === 1;
});
await denied("Resolução: conflito já resolvido não é resolvido de novo", async () => { const c = await conflictOf("pay_cc_a"); await as(A.adm); await q(`select admin_resolve_payment_conflict($1,'confirmado','x')`, [c.id]); }, /já resolvido/);
await ok("Resolução: admin escolhe 'confirmado' → usa o evento e a data de pagamento do confirmado", async () => {
  const c = await conflictOf("pay_cc_b"); await as(A.adm);
  await q(`select admin_resolve_payment_conflict($1,'confirmado','Pagamento conferido no provedor')`, [c.id]);
  const p = await payRow("pay_cc_b"); await su(); const pp = await one(`select paid_at from payments where provider_payment_id='pay_cc_b'`);
  return p.status === "confirmado" && p.confirmed_event_id === ccB.c && pp.paid_at !== null;
});
await ok("Resolução: após resolver, eventos posteriores voltam a ser aplicados", async () => (await pay(await evAt("2026-12-01T15:00:00Z"), subL2, "pay_cc_b", "estornado")) === "aplicado" && (await payRow("pay_cc_b")).status === "estornado");

// Empate estornado × cancelado: também não ordenável → revisão (nas duas ordens)
await ok("Conflito: estornado e depois cancelado no mesmo occurred_at → em_revisao", async () => {
  await pay(await evAt(T0), subL2, "pay_ec_a", "pendente"); await pay(await evAt(T1), subL2, "pay_ec_a", "confirmado");
  const e1 = await evAt("2026-12-01T12:30:00Z"), e2 = await evAt("2026-12-01T12:30:00Z");
  const r1 = await pay(e1, subL2, "pay_ec_a", "estornado"), r2 = await pay(e2, subL2, "pay_ec_a", "cancelado");
  const c = await conflictOf("pay_ec_a");
  return r1 === "aplicado" && r2 === "conflito_revisao" && (await payRow("pay_ec_a")).status === "em_revisao"
    && c.current_status === "estornado" && c.event_status === "cancelado";
});
await ok("Conflito: cancelado e depois estornado no mesmo occurred_at → em_revisao", async () => {
  await pay(await evAt(T0), subL2, "pay_ec_b", "pendente");
  const e1 = await evAt("2026-12-01T12:30:00Z"), e2 = await evAt("2026-12-01T12:30:00Z");
  const r1 = await pay(e1, subL2, "pay_ec_b", "cancelado"), r2 = await pay(e2, subL2, "pay_ec_b", "estornado");
  const c = await conflictOf("pay_ec_b");
  return r1 === "aplicado" && r2 === "conflito_revisao" && (await payRow("pay_ec_b")).status === "em_revisao"
    && c.current_status === "cancelado" && c.event_status === "estornado";
});

// em_revisao NUNCA concede acesso pago nem equivale a pagamento confirmado
console.log("\n== Pagamento em revisão não concede acesso");
await ok("Acesso: nenhuma função de acesso, política RLS ou view lê a tabela payments", async () => {
  await su();
  const reTbl = "\mpayments\M";
  const fns = (await q(`select p.proname from pg_proc p join pg_namespace n on n.oid=p.pronamespace
    where n.nspname in ('public','private') and p.prosrc ~ $1 order by 1`, [reTbl])).map((r) => r.proname);
  const pols = await q(`select tablename, policyname from pg_policies where tablename not in ('payments','payment_conflicts')
    and (coalesce(qual,'') ~ $1 or coalesce(with_check,'') ~ $1)`, [reTbl]);
  const views = await q(`select viewname from pg_views where schemaname='public' and definition ~ $1`, [reTbl]);
  const allowed = ["admin_resolve_payment_conflict", "apply_payment_state"];
  return fns.every((f) => allowed.includes(f)) && pols.length === 0 && views.length === 0;
});
await ok("Acesso: store_has_paid_access depende só de assinatura 'ativa' + cobertura (corpo da função)", async () => {
  await su(); const src = (await one(`select prosrc from pg_proc where oid='private.store_has_paid_access'::regproc`)).prosrc;
  if (HAS_FILE("20261224000100")) {
    // Teste gratuito: a parte de assinatura foi separada em store_has_active_subscription (mesma
    // condição); a alternativa é o teste gratuito. Nenhuma das duas lê pagamentos.
    const sub = (await one(`select prosrc from pg_proc where oid='private.store_has_active_subscription'::regproc`)).prosrc;
    return !/payment/i.test(src) && !/payment/i.test(sub) && /store_has_active_subscription/.test(src) && /owner_free_trial_until/.test(src)
      && /s\.status = 'ativa'/.test(sub) && /store_billing_coverage/.test(sub);
  }
  return !/payment/i.test(src) && /s\.status = 'ativa'/.test(src) && /store_billing_coverage/.test(src);
});
let subL5, cfL5;
await ok("Acesso: lojista SEM assinatura ativa com pagamento em_revisao continua sem acesso e oculto", async () => {
  await su(); subL5 = (await one(`select id from subscriptions where subscriber_id=$1 and status='pendente' order by created_at limit 1`, [P.l5])).id;
  const e1 = await evAt(T1), e2 = await evAt(T1);
  await pay(e1, subL5, "pay_l5_rev", "confirmado"); const r = await pay(e2, subL5, "pay_l5_rev", "cancelado");
  await su();
  const acc = (await one(`select private.store_has_paid_access($1) a`, [S.l5a])).a;
  const st = (await one(`select status from subscriptions where id=$1`, [subL5])).status;
  await db.exec(`select set_config('request.jwt.claim.sub', '${A.l5}', false)`); const viewer = (await one(`select private.viewer_has_paid_access() v`)).v;
  await anon(); const pub = (await q(`select id from public_stores where id=$1`, [S.l5a])).length;
  cfL5 = (await conflictOf("pay_l5_rev")).id;
  return r === "conflito_revisao" && (await payRow("pay_l5_rev")).status === "em_revisao" && acc === false && viewer === false && st === "pendente" && pub === 0;
});
await ok("Acesso: em_revisao não ativa a assinatura nem cria cobertura", async () => {
  await su(); const cov = await one(`select count(*)::int n from store_billing_coverage where subscription_id=$1`, [subL5]);
  const h = await one(`select count(*)::int n from subscription_status_history where subscription_id=$1 and to_status='ativa'`, [subL5]);
  return cov.n === 0 && h.n === 0;
});
await ok("Acesso: resolver o conflito para 'confirmado' não ativa assinatura nem concede acesso", async () => {
  await as(A.adm); await q(`select admin_resolve_payment_conflict($1,'confirmado','Conferido no provedor')`, [cfL5]);
  await su();
  const acc = (await one(`select private.store_has_paid_access($1) a`, [S.l5a])).a;
  const st = (await one(`select status from subscriptions where id=$1`, [subL5])).status;
  return (await payRow("pay_l5_rev")).status === "confirmado" && acc === false && st === "pendente";
});
await ok("Acesso: loja com assinatura ativa não muda de acesso por pagamento em_revisao (acesso é da assinatura)", async () => {
  await su(); const subA = (await one(`select c.subscription_id id from store_billing_coverage c where c.store_id=$1`, [S.a])).id;
  const before = (await one(`select private.store_has_paid_access($1) a`, [S.a])).a;
  const e1 = await evAt(T1), e2 = await evAt(T1);
  await pay(e1, subA, "pay_a_rev", "confirmado"); const r = await pay(e2, subA, "pay_a_rev", "cancelado"); await su();
  const after = (await one(`select private.store_has_paid_access($1) a`, [S.a])).a;
  const st = (await payRow("pay_a_rev")).status;
  // limpeza do pagamento de teste (o cenário de anonimização conta os pagamentos de S.a)
  await q(`delete from payment_conflicts where payment_id=(select id from payments where provider_payment_id='pay_a_rev')`);
  await q(`delete from payments where provider_payment_id='pay_a_rev'`);
  return before === true && r === "conflito_revisao" && st === "em_revisao" && after === true;
});

// Idempotência sob concorrência: árbitro = PK de provider_event_applications (prova SEQUENCIAL;
// concorrência real só no Postgres do Supabase, 03B).
console.log("\n== Idempotência: reivindicação pela PK (prova sequencial; concorrência real na 03B)");
await ok("Claim: par (evento, pagamento) já reivindicado por outra transação → nada é aplicado", async () => {
  const e = await evAt(T1); await su();
  await q(`insert into provider_event_applications (event_id, entity_type, entity_key, result) values ($1,'payment','pay_claim','aplicado')`, [e]);
  const r = await pay(e, subL2, "pay_claim", "confirmado"); await su();
  return r === "ignorado_repetido" && (await q(`select 1 from payments where provider_payment_id='pay_claim'`)).length === 0;
});
await ok("Claim: par (evento, assinatura) já reivindicado → assinatura não muda", async () => {
  const e = await evAt(new Date(Date.now() + 60 * 86400000).toISOString()); await su();
  await q(`insert into provider_event_applications (event_id, entity_type, entity_key, result) values ($1,'subscription',$2,'aplicado')`, [e, subL2]);
  const before = (await one(`select status, provider_state_at from subscriptions where id=$1`, [subL2]));
  const r = await applyAt(subL2, e, "cancelada"); await su();
  const after = (await one(`select status, provider_state_at from subscriptions where id=$1`, [subL2]));
  return r === "ignorado_repetido" && after.status === before.status && String(after.provider_state_at) === String(before.provider_state_at);
});
await svc();
await denied("Claim: finish sem reivindicação prévia é recusado", () => q(`select private.finish_provider_event(1,'payment','pay_inexistente','aplicado')`), /não reivindicada/);
await ok("Claim: nenhum registro 'em_processamento' sobrevive a uma transação concluída", async () => { await su(); return (await one(`select count(*)::int n from provider_event_applications where result='em_processamento'`)).n === 0; });
await ok("Claim: PK (event_id, entity_type, entity_key) existe no catálogo", async () => {
  await su(); const r = await one(`select pg_get_constraintdef(oid) d from pg_constraint where conrelid='public.provider_event_applications'::regclass and contype='p'`);
  return r.d === "PRIMARY KEY (event_id, entity_type, entity_key)";
});
await ok("Claim: lock consultivo por pagamento tomado antes da leitura (corpo da função)", async () => {
  await su(); const src = (await one(`select prosrc from pg_proc where oid='private.apply_payment_state'::regproc`)).prosrc;
  const iLock = src.indexOf("pg_advisory_xact_lock"), iSel = src.indexOf("from public.payments"), iClaim = src.indexOf("claim_provider_event");
  return iLock > 0 && iLock < iSel && iSel < iClaim;
});

// ---------------------------------------------------------------- Oportunidades
console.log("\n== Oportunidades, fila e visibilidade (T-V, T11 parcial)");
const insOpp = async (store, extra = "", vals = []) => (await one(`insert into opportunities (store_id,state,city,neighborhood,modality,shift,remuneration,description${extra ? "," + extra : ""}) values ($1,'SP','São Paulo','Vila Mariana','freelancer','Sex-Dom 18h-23h','R$ 120/dia','Ligar para Carla 11999998888'${vals.map((_, i) => ",$" + (i + 2)).join("")}) returning id`, [store, ...vals])).id;
let i1;
await as(A.m1);
await ok("motoboy entra na fila de loja pública", async () => { i1 = (await one(`insert into interests (store_id, courier_id) values ($1,$2) returning id`, [S.a, P.m1])).id; return !!i1; });
await denied("interesse ativo duplicado é bloqueado", () => q(`insert into interests (store_id, courier_id) values ($1,$2)`, [S.a, P.m1]), /duplicate/);
await denied("motoboy não entra em fila de loja oculta (sem assinatura)", () => q(`insert into interests (store_id, courier_id) values ($1,$2)`, [S.l5a, P.m1]), /row-level security/);
await as(A.m2); await q(`insert into interests (store_id, courier_id) values ($1,$2)`, [S.a, P.m2]);
let o1;
await as(A.l1);
await denied("oportunidade sem remuneração é rejeitada", () => q(`insert into opportunities (store_id,state,city,neighborhood,modality,shift,remuneration) values ($1,'SP','SP','Centro','fixo','Noite','')`, [S.a]), /check/);
await denied("status não é gravável no insert", () => q(`insert into opportunities (store_id,state,city,neighborhood,modality,shift,remuneration,status) values ($1,'SP','SP','Centro','fixo','Noite','R$ 100','encerrada')`, [S.a]), /permission denied/);
await ok("dono com acesso pago publica", async () => { o1 = await insOpp(S.a); return !!o1; });
await su();
await ok("aviso simultâneo para TODOS os interessados ativos (2), uma vez cada", async () => (await one(`select count(*)::int n from notifications where opportunity_id=$1`, [o1])).n === 2);
await anon();
await ok("anon vê a oportunidade aberta pela view", async () => (await q(`select id, is_available from public_opportunities where id=$1`, [o1]))[0]?.is_available === true);
await denied("anon: select * na tabela-base de lojas falha (colunas ocultas)", () => q(`select * from stores`), /permission denied/);
await denied("anon: filtro por owner_id falha", () => q(`select id from stores where owner_id=$1`, [P.l1]), /permission denied/);
await denied("anon: ordenação por owner_id falha", () => q(`select id from stores order by owner_id`), /permission denied/);
await denied("anon: created_by de oportunidade inacessível", () => q(`select created_by from opportunities`), /permission denied/);
await denied("anon: store_private inacessível", () => q(`select * from store_private`), /permission denied/);
await denied("anon: profiles inacessível", () => q(`select id from profiles`), /permission denied/);
await denied("anon: interests inacessível", () => q(`select id from interests`), /permission denied/);
await ok("anon: join oportunidade→loja só traz lojas públicas", async () => (await q(`select o.id, s.name from opportunities o join stores s on s.id=o.store_id`)).every((r) => r.name.startsWith("Pizzaria")));
await ok("anon: contagem reflete só lojas públicas (l1: 3, l4: 3, l3: 1 por loja)", async () => (await one(`select count(*)::int n from public_stores`)).n === 7);
await ok("anon: lojas sem assinatura não aparecem (l3/l5)", async () => (await q(`select id from public_stores where id in ($1,$2)`, [S.l5a, S.l3b])).length === 0);
await as(A.m1);
await denied("autenticado: owner_id inacessível", () => q(`select owner_id from stores`), /permission denied/);
await denied("motoboy não edita oportunidade", async () => { const r = await q(`update opportunities set shift='x' where id=$1 returning id`, [o1]); if (!r.length) throw new Error("0 linhas (RLS)"); });
await as(A.l1);
await ok("dono vê fila (com acesso pago)", async () => (await q(`select id from interests where store_id=$1 and removed_at is null`, [S.a])).length === 2);
await ok("edição de aberta gera histórico", async () => { await q(`update opportunities set shift='Sáb 18h-23h' where id=$1`, [o1]); return (await one(`select changes from opportunity_revisions where opportunity_id=$1`, [o1])).changes.shift.para === "Sáb 18h-23h"; });
await denied("status não muda por UPDATE direto (sem grant)", () => q(`update opportunities set status='encerrada' where id=$1`, [o1]), /permission denied/);
await su();
await denied("mesmo o servidor não muda status sem operação oficial", () => q(`update opportunities set status='encerrada' where id=$1`, [o1]), /operações oficiais/);
await as(A.m1);
await ok("motoboy sai da fila e volta (novo registro)", async () => { await q(`update interests set removed_at=now() where id=$1`, [i1]); await q(`insert into interests (store_id, courier_id) values ($1,$2)`, [S.a, P.m1]); return true; });
await denied("interesse encerrado não reabre", async () => { const r = await q(`update interests set removed_at=null where id=$1 returning id`, [i1]); if (!r.length) throw new Error("0 linhas (RLS)"); });

// Republicação
let o2, o3;
await as(A.l1);
await denied("republicar a partir de oportunidade aberta falha", () => insOpp(S.a, "republished_from", [o1]), /encerradas ou expiradas/);
await ok("encerrar via RPC (closed_at automático)", async () => { await q(`select close_opportunity($1)`, [o1]); await su(); return (await one(`select closed_at from opportunities where id=$1`, [o1])).closed_at !== null; });
await as(A.l1);
await denied("encerrada não pode ser editada", () => q(`update opportunities set shift='x' where id=$1`, [o1]), /não pode ser editada/);
await su();
await denied("encerrada nunca reabre (nem com a operação oficial)", async () => { await db.exec(`select set_config('app.opportunity_transition','on',false)`); try { await q(`update opportunities set status='aberta' where id=$1`, [o1]); } finally { await db.exec(`select set_config('app.opportunity_transition','off',false)`); } }, /não permitida/);
await as(A.l1);
await ok("republicação cria nova oportunidade ligada à original (root)", async () => { o2 = await insOpp(S.a, "republished_from", [o1]); await su(); const r = await one(`select republished_from, root_opportunity_id from opportunities where id=$1`, [o2]); return r.republished_from === o1 && r.root_opportunity_id === o1; });
await ok("republicações sucessivas preservam a cadeia (A→B→C, root=A)", async () => { await as(A.l1); await q(`select close_opportunity($1)`, [o2]); o3 = await insOpp(S.a, "republished_from", [o2]); await su(); const r = await one(`select root_opportunity_id from opportunities where id=$1`, [o3]); return r.root_opportunity_id === o1; });
await ok("original preservada com status encerrada", async () => (await one(`select status from opportunities where id=$1`, [o1])).status === "encerrada");
await as(A.l1);
await denied("republicar de outra loja falha", () => insOpp(S.b, "republished_from", [o1]), /mesma loja/);
await as(A.m1);
await ok("motoboy vê encerrada marcada como indisponível", async () => { const r = await one(`select effective_status, is_available from public_opportunities where id=$1`, [o1]); return r.effective_status === "encerrada" && r.is_available === false; });
await anon();
await ok("anon não vê encerradas", async () => (await q(`select id from public_opportunities where id=$1`, [o1])).length === 0);

// Expiração por prazo
let oExp;
await as(A.l1);
oExp = await insOpp(S.b, "expires_at", [new Date(Date.now() + 1500).toISOString()]);
await new Promise((r) => setTimeout(r, 1700));
await as(A.m1);
await ok("vencida (ainda 'aberta' na base) NÃO aparece como aberta para terceiros", async () => (await q(`select id from opportunities where id=$1`, [oExp])).length === 0);
await as(A.l1);
await ok("dono vê a vencida como 'expirada' na view", async () => { const r = await one(`select effective_status, is_available from public_opportunities where id=$1`, [oExp]); return r.effective_status === "expirada" && !r.is_available; });
await denied("vencida não pode ser editada", () => q(`update opportunities set shift='x' where id=$1`, [oExp]), /não pode ser editada/);
await svc();
await ok("rotina de expiração marca 'expirada'", async () => (await one(`select private.expire_due_opportunities() n`)).n >= 1);
await as(A.m1);
await ok("após a rotina, terceiros veem como expirada/indisponível", async () => { const r = await one(`select effective_status, is_available from public_opportunities where id=$1`, [oExp]); return r.effective_status === "expirada" && !r.is_available; });

// ---------------------------------------------------------------- Contato e busca
console.log("\n== Contato direto e busca paga");
await as(A.m1);
await ok("motoboy obtém WhatsApp publicado da loja (evento registrado)", async () => (await one(`select request_contact('estabelecimento',$1,'whatsapp','oportunidade',$2) n`, [S.a, o3])).n === "11955554444");
await denied("contato por oportunidade encerrada é recusado", () => q(`select request_contact('estabelecimento',$1,'whatsapp','oportunidade',$2)`, [S.a, o1]), /indisponível/);
await denied("canal não publicado não é entregue", () => q(`select request_contact('estabelecimento',$1,'telefone','perfil')`, [S.a]), /não disponível/);
await denied("contato de loja oculta é recusado", () => q(`select request_contact('estabelecimento',$1,'whatsapp','perfil')`, [S.l5a]), /não disponível/);
await denied("motoboy não pede contato de motoboy", () => q(`select request_contact('motoboy',$1,'telefone','perfil')`, [P.m2]), /Acesso negado/);
await denied("motoboy não insere contact_events direto", () => q(`insert into contact_events (actor_id,target_kind,target_store_id,channel,context) values ($1,'estabelecimento',$2,'telefone','perfil')`, [P.m1, S.a]), /permission denied/);
await as(A.l1);
await ok("lojista pago obtém WhatsApp autorizado do motoboy (com loja de origem)", async () => (await one(`select request_contact('motoboy',$1,'whatsapp','busca',null,$2) n`, [P.m1, S.a])).n === "11999990001");
await denied("lojista sem loja de origem não obtém contato de motoboy", () => q(`select request_contact('motoboy',$1,'whatsapp','busca')`, [P.m1]), /Assinatura/);
await denied("lojista com loja de outro como origem é recusado", () => q(`select request_contact('motoboy',$1,'whatsapp','busca',null,$2)`, [P.m1, S.l4a]), /origem inválida/);
await denied("telefone não autorizado do motoboy não é entregue", () => q(`select request_contact('motoboy',$1,'telefone','busca',null,$2)`, [P.m1, S.a]), /não disponível/);
await su(); await q(`update private.app_settings set value='{"window_seconds":3600,"max_events":2}' where key='contact_rate_limit'`);
await as(A.l1);
await denied("B2: limite configurável de pedidos de contato", async () => { await q(`select request_contact('motoboy',$1,'whatsapp','busca',null,$2)`, [P.m1, S.a]); await q(`select request_contact('motoboy',$1,'whatsapp','busca',null,$2)`, [P.m1, S.a]); }, /Muitas solicitações/);
await su(); await q(`update private.app_settings set value=null where key='contact_rate_limit'`);
await as(A.l1);
await ok("C1: busca paga devolve idade calculada, sem data de nascimento", async () => {
  const r = await q(`select * from search_couriers('SP','sao paulo')`); const j = r.find((x) => x.user_id === P.m1), a = r.find((x) => x.user_id === P.m2);
  return r.length === 3 && j.age === 28 && a.age === 30 && !("birth_date" in j);
});
await ok("busca por bairro e disponibilidade", async () => (await q(`select user_id from search_couriers('SP','São Paulo','vila mariana', true)`)).length === 1);
await as(A.l5);
await denied("lojista sem assinatura não busca motoboys", () => q(`select * from search_couriers('SP','São Paulo')`), /Assinatura/);
await denied("lojista sem assinatura não abre cartão de motoboy", () => q(`select * from get_courier_card($1)`, [P.m1]), /Assinatura/);

// ---------------------------------------------------------------- Storage
console.log("\n== Storage (A1, B1)");
await as(A.m1);
await ok("motoboy envia a própria foto", () => q(`insert into storage.objects (bucket_id, name) values ('courier-photos',$1)`, [m1Photo]));
const stray = photo(P.m1);
await q(`insert into storage.objects (bucket_id, name) values ('courier-photos',$1)`, [stray]);
await denied("motoboy não envia na pasta de outro", () => q(`insert into storage.objects (bucket_id, name) values ('courier-photos',$1)`, [photo(P.m2)]), /row-level security/);
await as(A.l1);
await ok("B1: lojista pago lê SOMENTE a foto atual (não arquivo solto)", async () => { const r = await q(`select name from storage.objects where bucket_id='courier-photos'`); return r.length === 1 && r[0].name === m1Photo; });
await as(A.l5);
await ok("B1: lojista sem assinatura não lê fotos de motoboys", async () => (await q(`select name from storage.objects where bucket_id='courier-photos'`)).length === 0);
await as(A.l1);
await ok("dono envia logo na pasta da loja", () => q(`insert into storage.objects (bucket_id, name) values ('store-media',$1)`, [logoA]));
await as(A.l4);
await denied("outro lojista não envia na pasta da loja alheia", () => q(`insert into storage.objects (bucket_id, name) values ('store-media',$1)`, [`${S.a}/${crypto.randomUUID()}.png`]), /row-level security/);
await anon();
await ok("anon lê logo de loja pública", async () => (await q(`select name from storage.objects where bucket_id='store-media'`)).some((r) => r.name === logoA));

// ---------------------------------------------------------------- Moderação
console.log("\n== Moderação (B5) e auditoria");
let rep;
await as(A.m1);
await ok("motoboy denuncia estabelecimento", async () => { rep = (await one(`insert into reports (target_kind, target_store_id, reason) values ('estabelecimento',$1,'Informação falsa') returning id`, [S.a])).id; return !!rep; });
await denied("motoboy não suspende contas", () => q(`select admin_set_account_status($1,'suspenso','x')`, [P.m3]), /Acesso negado/);
await as(A.adm);
await ok("admin decide denúncia com nota interna (auditado)", async () => { await q(`select admin_resolve_report($1,'resolvida','Nota interna: verificado por telefone')`, [rep]); return (await one(`select count(*)::int n from audit_logs where action='report.decision'`)).n === 1; });
await as(A.m1);
await ok("B5: denunciante vê status, não vê notas internas", async () => (await one(`select status from reports where id=$1`, [rep])).status === "resolvida" && (await q(`select * from report_moderation`)).length === 0);
await as(A.adm);
await ok("admin suspende com motivo (auditado)", async () => { await q(`select admin_set_account_status($1,'suspenso','Teste')`, [P.m3]); const r = await one(`select metadata from audit_logs where entity_id=$1 and action='profile.account_change'`, [P.m3]); return r.metadata.motivo === "Teste"; });
await as(A.m3);
await ok("conta suspensa perde acesso (RLS)", async () => (await q(`select id from profiles`)).length === 0);
await su();
await denied("auditoria é imutável", () => q(`delete from audit_logs`), /somente inserção/);

// ---------------------------------------------------------------- Inadimplência (T9, T10)
console.log("\n== Inadimplência e regularização (T9, T10)");
await ok("T9: inadimplente bloqueia acesso pago e oculta lojas", async () => { await apply(subL1, "inadimplente"); return !(await paid(S.a)) && !(await paid(S.b)); });
await anon();
await ok("T9: lojas inadimplentes somem do público", async () => (await q(`select id from public_stores where id=$1`, [S.a])).length === 0);
await as(A.l1);
await ok("T9: fila bloqueada sem assinatura válida", async () => (await q(`select id from interests where store_id=$1`, [S.a])).length === 0);
await denied("T9: publicar bloqueado", () => insOpp(S.a), /row-level security/);
await ok("T9: encerrar continua permitido", async () => { await q(`select close_opportunity($1)`, [o3]); return true; });
await denied("T9: novo checkout do mesmo escopo recusado (usar regularização)", () => checkout("l1", null, "key-l1-0009"), /regularização/);
await as(A.l1);
await ok("T9: regularização pela MESMA assinatura (identificadores do provedor)", async () => (await one(`select request_recovery($1) r`, [subL1])).r.subscription_id === subL1);
await as(A.l2);
await denied("T9: outro usuário não pede regularização alheia", () => q(`select request_recovery($1)`, [subL1]), /Acesso negado/);
await ok("T9: pagamento confirmado pelo provedor reativa a mesma assinatura", async () => { await apply(subL1, "ativa"); await su(); const n = await one(`select count(*)::int n from subscriptions where scope_key=$1 and status in ('ativa','inadimplente')`, ["account:" + P.l1]); return (await paid(S.a)) && n.n === 1; });
await as(A.l1);
await denied("T9: regularização só para inadimplente", () => q(`select request_recovery($1)`, [subL1]), /não está inadimplente/);
let subL4acc;
await su(); subL4acc = (await one(`select id from subscriptions where subscriber_id=$1 and status='ativa' and store_id is null`, [P.l4])).id;
await ok("T10: provedor encerra após inadimplência → cobertura liberada → novo checkout permitido", async () => {
  await apply(subL4acc, "inadimplente"); await apply(subL4acc, "cancelada"); await su();
  const cov = await one(`select count(*)::int n from store_billing_coverage where subscription_id=$1`, [subL4acc]);
  const r = await checkout("l4", null, "key-l4-acc2"); return cov.n === 0 && !!r.subscription_id;
});

// ---------------------------------------------------------------- Exclusão (T5, T11, T12, T13) e anonimização
console.log("\n== Exclusão de conta e anonimização (T5, T11–T13)");
let reqM2;
await as(A.m2);
await ok("motoboy solicita exclusão → acesso revogado na hora (estágio pendente)", async () => { const r = (await one(`select request_account_deletion() r`)).r; reqM2 = r.request_id; return r.stage === "pendente"; });
await ok("após a solicitação, nenhuma leitura retorna dados", async () => (await q(`select id from profiles`)).length === 0 && (await q(`select id from notifications`)).length === 0);
await ok("solicitação repetida devolve a mesma (idempotente)", async () => (await one(`select request_account_deletion() r`)).r.request_id === reqM2);
await ok("T13: titular acompanha o pedido mesmo sem acesso", async () => (await one(`select get_my_deletion_request() r`)).r.stage === "pendente");
await as(A.m1);
await ok("T13: outro usuário não vê o pedido alheio", async () => (await one(`select get_my_deletion_request() r`)).r === null);
await as(A.adm);
await denied("admin não reativa conta em exclusão", () => q(`select admin_set_account_status($1,'ativo','x')`, [P.m2]), /processo de exclusão/);
await su();
await denied("serviço também não reativa conta em exclusão (máquina de estados)", () => q(`update profiles set status='ativo' where id=$1`, [P.m2]), /não permitida/);
await denied("apagar no Auth antes de anonimizar falha", () => q(`delete from auth.users where id=$1`, [A.m2]), /profiles_auth_link/);
const m2Photo = photo(P.m2);
await q(`update courier_profiles set photo_path=$2 where user_id=$1`, [P.m2, m2Photo]);
await q(`insert into storage.objects (bucket_id, name) values ('courier-photos',$1)`, [m2Photo]);
await ok("falha simulada no meio da anonimização desfaz tudo", async () => {
  await db.exec(`create function public.zz_fail() returns trigger language plpgsql as $f$ begin raise exception 'falha simulada'; end $f$;
                 create trigger zz_fail before delete on courier_private for each row execute function public.zz_fail();`);
  await svc(); let err = ""; try { await q(`select private.anonymize_account($1)`, [reqM2]); } catch (e) { err = e.message; }
  await su(); await db.exec(`drop trigger zz_fail on courier_private; drop function public.zz_fail();`);
  const p = await one(`select anonymized_at, full_name from profiles where id=$1`, [P.m2]);
  const r = await one(`select stage from account_deletion_requests where id=$1`, [reqM2]);
  const f = await one(`select count(*)::int n from account_deletion_files where request_id=$1`, [reqM2]);
  return /falha simulada/.test(err) && p.anonymized_at === null && p.full_name === "Ana Souza" && r.stage === "pendente" && f.n === 0;
});
await svc();
await ok("anonimização: perfil público, nascimento e notificações removidos; histórico mantido", async () => {
  await q(`select private.mark_deletion_auth_banned($1)`, [reqM2]);
  const r = (await one(`select private.anonymize_account($1) r`, [reqM2])).r; await su();
  const p = await one(`select full_name, phone, status, anonymized_at from profiles where id=$1`, [P.m2]);
  const cp = await one(`select (select count(*) from courier_profiles where user_id=$1)::int a, (select count(*) from courier_private where user_id=$1)::int b,
                               (select count(*) from notifications where recipient_id=$1)::int c, (select count(*) from interests where courier_id=$1 and removed_at is null)::int d,
                               (select count(*) from interests where courier_id=$1)::int e`, [P.m2]);
  return r === "anonimizado" && p.full_name === "Conta excluída" && p.phone === null && p.status === "exclusao_pendente" && cp.a === 0 && cp.b === 0 && cp.c === 0 && cp.d === 0 && cp.e === 1;
});
await ok("anonimização repetida não muda nada", async () => { await svc(); return (await one(`select private.anonymize_account($1) r`, [reqM2])).r === "ja_anonimizado"; });
await ok("arquivos do motoboy listados para remoção", async () => { await su(); return (await q(`select path from account_deletion_files where request_id=$1`, [reqM2])).some((r) => r.path === m2Photo); });
// PENDENTE (decisão 03B): o worker de limpeza precisa LISTAR account_deletion_files, e o
// service_role não tem SELECT direto no Supabase real (nem a migration 12 concede). O teste
// documenta a recusa; a listagem abaixo é feita pelo dono até a decisão (GRANT estreito ou função).
await ok("service_role NÃO lê account_deletion_files diretamente (worker precisa de decisão)", async () => /permission denied/.test(await tryAs("service_role", `select bucket, path from account_deletion_files where request_id=$1`, [reqM2])));
await ok("Storage limpo → conta 'excluido'; Auth apagado → solicitação concluída", async () => {
  await su(); const files = await q(`select bucket, path from account_deletion_files where request_id=$1`, [reqM2]);
  await svc();
  for (const f of files) await q(`select private.mark_deletion_file($1,$2,$3,true)`, [reqM2, f.bucket, f.path]);
  await su(); const st = (await one(`select status from profiles where id=$1`, [P.m2])).status;
  await q(`delete from auth.users where id=$1`, [A.m2]);
  const r = await one(`select stage, completed_at from account_deletion_requests where id=$1`, [reqM2]);
  const p = await one(`select auth_user_id from profiles where id=$1`, [P.m2]);
  return st === "excluido" && r.stage === "concluida" && r.completed_at && p.auth_user_id === null;
});
await ok("aceites de termos preservados após exclusão", async () => { await su(); await q(`insert into terms_acceptances (profile_id, document, version) values ($1,'termos_uso','2026-12') on conflict do nothing`, [P.m1]); return true; });

// Lojista com assinatura ativa (T11, T12, T5)
let reqL1;
await as(A.l1);
await ok("T11: lojista com assinatura → 'aguardando_cancelamento', conta segue ativa", async () => { const r = (await one(`select request_account_deletion() r`)).r; reqL1 = r.request_id; return r.stage === "aguardando_cancelamento"; });
await su();
await ok("T11: não renovação pedida ao provedor (fila de ações)", async () => (await one(`select count(*)::int n from provider_action_requests where subscription_id=$1 and action='cancelar_renovacao' and status='pendente'`, [subL1])).n === 1);
await ok("T11: funcionalidades pagas bloqueadas e lojas ocultas", async () => !(await paid(S.a)));
await as(A.l1);
await denied("T11: publicar bloqueado", () => insOpp(S.a), /row-level security/);
await denied("T11: buscar motoboys bloqueado", () => q(`select * from search_couriers('SP','São Paulo')`), /Assinatura/);
await ok("T11: fila bloqueada", async () => (await q(`select id from interests where store_id=$1`, [S.a])).length === 0);
await denied("T11: criar loja bloqueado", () => q(`insert into stores (owner_id,name,state,city,neighborhood) values ($1,'Nova','SP','SP','Centro')`, [P.l1]), /row-level security/);
await denied("T11: editar loja bloqueado", async () => { const r = await q(`update stores set name='Outro' where id=$1 returning id`, [S.a]); if (!r.length) throw new Error("0 linhas (RLS)"); });
await denied("T11: editar perfil bloqueado", async () => { const r = await q(`update profiles set full_name='Outro Nome' where id=$1 returning id`, [P.l1]); if (!r.length) throw new Error("0 linhas (RLS)"); });
await denied("T11: regularização bloqueada", () => q(`select request_recovery($1)`, [subL1]), /Exclusão|não está inadimplente/);
await ok("T11: lê os próprios dados e assinaturas", async () => (await q(`select id from subscriptions`)).length >= 1 && (await q(`select id from profiles`)).length === 1);
await ok("T13: acompanhamento mostra a assinatura que bloqueia", async () => { const r = (await one(`select get_my_deletion_request() r`)).r; return r.stage === "aguardando_cancelamento" && r.blocking_subscriptions.length === 1; });
await denied("T11: novo checkout bloqueado", () => checkout("l1", S.a, "key-l1-0010"), /Exclusão/);
await anon();
await ok("T11: lojas do lojista somem do público", async () => (await q(`select id from public_stores where id in ($1,$2,$3)`, [S.a, S.b, S.c])).length === 0);
await as(A.m1);
await denied("T11: motoboy não entra na fila dessas lojas", () => q(`insert into interests (store_id, courier_id) values ($1,$2)`, [S.b, P.m1]), /row-level security/);
await ok("T5: ativação durante exclusão → conflito 'exclusao_solicitada'", async () => {
  await su(); const sub = (await one(`insert into subscriptions (subscriber_id, store_id, plan, price, provider, idempotency_key) values ($1,$2,'mensal',59.99,'prov','key-l3-late') returning id`, [P.l3, S.l3b])).id;
  await svc(); await q(`select private.request_account_deletion()`).catch(() => {});
  await as(A.l3); await q(`select request_account_deletion()`);
  const r = await apply(sub, "ativa"); await su(); const c = await one(`select kind from subscription_conflicts where subscription_id=$1`, [sub]);
  return r === "conflito" && c.kind === "exclusao_solicitada";
});
await svc();
await denied("T12: anonimização não roda antes da confirmação do provedor", () => q(`select private.anonymize_account($1)`, [reqL1]), /não liberada/);
await ok("T12: confirmação autenticada do provedor libera a anonimização", async () => {
  await apply(subL1, "cancelada"); await su();
  const r = await one(`select stage from account_deletion_requests where id=$1`, [reqL1]);
  const p = await one(`select status from profiles where id=$1`, [P.l1]);
  const a = await one(`select count(*)::int n from audit_logs where action='account.deletion_released' and entity_id=$1`, [P.l1]);
  return r.stage === "pendente" && p.status === "exclusao_pendente" && a.n === 1;
});
await ok("anonimização de loja: contatos/endereço removidos, região e histórico comercial mantidos", async () => {
  await svc(); await q(`select private.anonymize_account($1)`, [reqL1]); await su();
  const s = await one(`select name, logo_path, state, city, neighborhood, anonymized_at from stores where id=$1`, [S.a]);
  const sp = await one(`select count(*)::int n from store_private where store_id=$1`, [S.a]);
  const op = await one(`select description, remuneration, status from opportunities where id=$1`, [o1]);
  const rv = await q(`select changes from opportunity_revisions where opportunity_id=$1`, [o1]);
  const pay = await one(`select count(*)::int n from payments where subscription_id=$1`, [subL1]);
  const ce = await one(`select count(*)::int n from contact_events where target_store_id=$1`, [S.a]);
  const files = await q(`select path from account_deletion_files where request_id=$1`, [reqL1]);
  return s.name === "Estabelecimento removido" && s.logo_path === null && s.city === "São Paulo" && s.anonymized_at && sp.n === 0
    && op.description === null && op.remuneration === "[removido]" && op.status === "encerrada"
    && rv.every((r) => !("description" in r.changes) && !("remuneration" in r.changes)) && pay.n === 1 && ce.n >= 1 && files.some((f) => f.path === logoA);
});
await ok("loja com assinatura própria vigente não é anonimizada", async () => {
  await su(); const st = (await one(`select store_id from subscriptions where subscriber_id=$1 and status='ativa' and store_id is not null`, [P.l3])).store_id;
  await svc(); try { await q(`select private.anonymize_store($1)`, [st]); return false; } catch (e) { return /assinatura própria/.test(e.message); }
});

// T11/T12 complementares: 2 assinaturas por loja + checkout pendente + oportunidade aberta
console.log("\n== Exclusão com 2 assinaturas e checkout pendente (T11, T12)");
A.l6 = "a0000000-0000-4000-8000-000000000016";
await su(); await signup(A.l6, { role: "lojista", full_name: "Gil Pastel", phone: "11988880006" });
P.l6 = (await one(`select id from profiles where auth_user_id=$1`, [A.l6])).id;
await mkStore("l6a", "l6", "Pastel 1"); await mkStore("l6b", "l6", "Pastel 2"); await mkStore("l6c", "l6", "Pastel 3");
const x6 = (await checkout("l6", S.l6a, "key-l6-st-a")).subscription_id; await apply(x6, "ativa");
const y6 = (await checkout("l6", S.l6b, "key-l6-st-b")).subscription_id; await apply(y6, "ativa");
const z6 = (await checkout("l6", S.l6c, "key-l6-st-c")).subscription_id;  // fica pendente
await as(A.l6); const o6 = await insOpp(S.l6a);
let req6;
await ok("T11: pedido com 2 assinaturas vigentes → aguardando_cancelamento", async () => { req6 = (await one(`select request_account_deletion() r`)).r; return req6.stage === "aguardando_cancelamento"; });
await su();
await ok("T11: checkout pendente cancelado e cancelamento pedido ao provedor", async () => {
  const z = await one(`select status from subscriptions where id=$1`, [z6]);
  const a = await one(`select count(*)::int n from provider_action_requests where subscription_id=$1 and action='cancelar_checkout'`, [z6]);
  return z.status === "cancelada" && a.n === 1;
});
await ok("T11: não renovação pedida para as 2 assinaturas", async () => (await one(`select count(*)::int n from provider_action_requests where subscription_id in ($1,$2) and action='cancelar_renovacao'`, [x6, y6])).n === 2);
await anon();
await ok("T11: oportunidades somem para anon", async () => (await q(`select id from public_opportunities where id=$1`, [o6])).length === 0);
await as(A.m1);
await ok("T11: oportunidades somem para motoboys", async () => (await q(`select id from opportunities where id=$1`, [o6])).length === 0);
await as(A.l6);
await denied("T11: dono não vê a fila", async () => { const r = await q(`select id from interests where store_id=$1`, [S.l6a]); if (!r.length) throw new Error("0 linhas (RLS)"); });
await ok("T11: encerrar oportunidade continua permitido", async () => { await q(`select close_opportunity($1)`, [o6]); await su(); return (await one(`select status from opportunities where id=$1`, [o6])).status === "encerrada"; });
await ok("T12: 1ª assinatura encerrada pelo provedor ainda NÃO libera", async () => {
  await apply(x6, "cancelada"); await su(); return (await one(`select stage from account_deletion_requests where id=$1`, [req6.request_id])).stage === "aguardando_cancelamento";
});
await ok("T12: última assinatura encerrada libera (pendente + exclusao_pendente + auditoria)", async () => {
  await apply(y6, "cancelada"); await su();
  const r = await one(`select stage from account_deletion_requests where id=$1`, [req6.request_id]);
  const p = await one(`select status from profiles where id=$1`, [P.l6]);
  const a = await one(`select count(*)::int n from audit_logs where action='account.deletion_released' and entity_id=$1`, [P.l6]);
  return r.stage === "pendente" && p.status === "exclusao_pendente" && a.n === 1;
});

// ---------------------------------------------------------------- PROPOSTA 13: TRUNCATE em payment_provider_events
if (HAS_FILE("20261208000200")) {
  console.log("\n== Proposta 13: payment_provider_events e audit_logs protegidas contra TRUNCATE (inclusive o dono)");
  await ok("dono (postgres) NÃO trunca payment_provider_events", async () =>
    /imutáveis/.test(await execRolledBack(`truncate public.payment_provider_events cascade`)));
  await ok("dono (postgres) NÃO trunca payment_provider_events nem por CASCADE a partir de outra tabela", async () =>
    /imutáveis/.test(await execRolledBack(`truncate public.payments, public.payment_provider_events cascade`)));
  await ok("dono (postgres) NÃO trunca audit_logs (proteção já existente)", async () =>
    !/^ok$/.test(await execRolledBack(`truncate public.audit_logs`)));
  await ok("session_replication_role = replica NÃO desliga a proteção de payment_provider_events (ENABLE ALWAYS)", async () =>
    /imutáveis/.test(await execRolledBack(`set local session_replication_role = replica`, `truncate public.payment_provider_events cascade`)));
  await ok("session_replication_role = replica NÃO libera UPDATE de conteúdo do evento", async () =>
    /imutável/.test(await execRolledBack(`set local session_replication_role = replica`, `update public.payment_provider_events set payload='{"x":2}' where event_id='evt-dup'`)));
  await ok("session_replication_role = replica NÃO libera TRUNCATE nem UPDATE de audit_logs", async () => {
    const a = await execRolledBack(`set local session_replication_role = replica`, `truncate public.audit_logs`);
    const b = await execRolledBack(`set local session_replication_role = replica`, `update public.audit_logs set action='x.y.z' where id=(select min(id) from public.audit_logs)`);
    return a !== "ok" && b !== "ok";
  });
  await ok("service_role continua sem privilégio TRUNCATE (camada da migration 12)", async () =>
    /permission denied/.test(await tryAs("service_role", `truncate public.payment_provider_events cascade`)));
  await ok("catálogo: os 4 gatilhos de imutabilidade estão ENABLE ALWAYS", async () => {
    await su(); const r = await q(`select tgname, tgenabled from pg_trigger where tgname in
      ('payment_provider_events_no_truncate','payment_provider_events_immutable','audit_logs_no_truncate','audit_logs_no_update_delete') order by 1`);
    return r.length === 4 && r.every((x) => x.tgenabled === "A");
  });
  await ok("função de gatilho sem EXECUTE para anon/authenticated/service_role", async () => {
    await su(); const r = await one(`select has_function_privilege('anon','private.provider_events_no_truncate()','execute') a,
      has_function_privilege('authenticated','private.provider_events_no_truncate()','execute') b, has_function_privilege('service_role','private.provider_events_no_truncate()','execute') c`);
    return !r.a && !r.b && !r.c;
  });
}

// ---------------------------------------------------------------- PROPOSTA 14: leitura controlada das filas pelos workers
if (HAS_FILE("20261208000300")) {
  console.log("\n== Proposta 14: filas dos workers (reivindicação com prazo e token)");
  const claimPA = async (w, lim = 100, lease = "5 minutes") => { await svc(); return q(`select * from private.claim_provider_actions($1,$2,$3::interval)`, [w, lim, lease]); };
  const claimDel = async (w, lim = 100, lease = "10 minutes") => { await svc(); return q(`select * from private.claim_deletion_tasks($1,$2,$3::interval)`, [w, lim, lease]); };
  const expire = async (queue, key) => { await su(); await q(`update private.worker_claims set claimed_at = now() - interval '2 hours', claimed_until = now() - interval '1 second' where queue=$1 and task_key=$2`, [queue, String(key)]); };

  for (const t of ["provider_action_requests", "account_deletion_requests", "account_deletion_files"]) {
    await ok(`service_role continua SEM SELECT direto em ${t} (nenhum GRANT concedido)`, async () => /permission denied/.test(await tryAs("service_role", `select 1 from public.${t}`)));
  }
  await ok("worker_claims: RLS ligada e nenhum privilégio para anon/authenticated/service_role", async () => {
    await su(); const r = await one(`select relrowsecurity rls from pg_class where oid='private.worker_claims'::regclass`);
    const p = await q(`select r from unnest(array['anon','authenticated','service_role']) r where has_table_privilege(r, 'private.worker_claims', 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,TRIGGER,REFERENCES')`);
    return r.rls && p.length === 0;
  });
  for (const [fn, args] of [["claim_provider_actions", "'w',1,'1 minute'::interval"], ["complete_claimed_provider_action", "1, gen_random_uuid(), true, null"],
    ["claim_deletion_tasks", "'w',1,'1 minute'::interval"], ["list_deletion_files", "gen_random_uuid(), gen_random_uuid(), 1"], ["release_deletion_task", "gen_random_uuid(), gen_random_uuid()"]]) {
    await ok(`${fn}: anon e authenticated NÃO executam`, async () =>
      /permission denied/.test(await tryAs("anon", `select * from private.${fn}(${args})`)) && /permission denied/.test(await tryAs("authenticated", `select * from private.${fn}(${args})`)));
  }
  await ok("worker_claim_params_ok é interna: nem o service_role executa", async () => /permission denied/.test(await tryAs("service_role", `select private.worker_claim_params_ok('w',1,'1 minute')`)));
  for (const [args, re, label] of [["'',1,'1 minute'", /worker inválida/, "worker vazio"], ["'w',0,'1 minute'", /entre 1 e 100/, "limite 0"],
    ["'w',101,'1 minute'", /entre 1 e 100/, "limite 101"], ["'w',1,'10 seconds'", /30 segundos e 1 hora/, "prazo 10 s"], ["'w',1,'2 hours'", /30 segundos e 1 hora/, "prazo 2 h"]]) {
    await ok(`parâmetros inválidos recusados (${label})`, async () => re.test(await tryAs("service_role", `select * from private.claim_provider_actions(${args})`)));
  }
  await ok("estrutura: as reivindicações usam FOR UPDATE … SKIP LOCKED na fila (concorrência real só na 03B)", async () => {
    await su(); const r = await q(`select proname from pg_proc where proname in ('claim_provider_actions','claim_deletion_tasks') and prosrc ~* 'for update of r skip locked'`);
    return r.length === 2;
  });

  // -------- pedidos ao provedor
  await su();
  const pendingPA = (await q(`select id from provider_action_requests where status='pendente' order by id`)).map((r) => String(r.id));
  let paA = [], paB = [];
  await ok(`provedor: pré-condição — há ${pendingPA.length} pedidos pendentes (≥ 2)`, async () => pendingPA.length >= 2);
  await ok("provedor: worker A reivindica TODOS os pendentes; só as 7 colunas necessárias", async () => {
    paA = await claimPA("worker-A");
    const cols = Object.keys(paA[0] ?? {}).join();
    return cols === "action_id,claim_token,action,provider,provider_subscription_id,checkout_key,attempts"
      && JSON.stringify(paA.map((r) => String(r.action_id)).sort()) === JSON.stringify([...pendingPA].sort());
  });
  await ok("provedor: worker B não recebe nada enquanto os prazos de A estão vigentes", async () => (await claimPA("worker-B")).length === 0);
  await ok("provedor: o retorno não expõe ids de assinatura, assinante ou perfil", async () =>
    paA.every((r) => !("subscription_id" in r) && !("subscriber_id" in r) && !("profile_id" in r)));
  const victim = paA[0];
  await ok("provedor: prazo vencido → outro worker reivindica com token NOVO", async () => {
    await expire("provider_action", victim.action_id);
    paB = await claimPA("worker-B");
    return paB.length === 1 && String(paB[0].action_id) === String(victim.action_id) && paB[0].claim_token !== victim.claim_token;
  });
  await ok("provedor: token antigo (worker A, substituído) NÃO conclui; pedido segue pendente", async () => {
    const r = await tryAs("service_role", `select private.complete_claimed_provider_action($1,$2,true,null)`, [victim.action_id, victim.claim_token]);
    await su(); const st = (await one(`select status from provider_action_requests where id=$1`, [victim.action_id])).status;
    return /não reivindicada/.test(r) && st === "pendente";
  });
  await ok("provedor: token vigente (worker B) conclui; reivindicação removida", async () => {
    await svc(); await q(`select private.complete_claimed_provider_action($1,$2,true,null)`, [victim.action_id, paB[0].claim_token]);
    await su(); const st = (await one(`select status, completed_at from provider_action_requests where id=$1`, [victim.action_id]));
    const c = await q(`select 1 from private.worker_claims where queue='provider_action' and task_key=$1`, [String(victim.action_id)]);
    return st.status === "concluida" && st.completed_at && c.length === 0;
  });
  await ok("provedor: concluir de novo com o mesmo token é recusado", async () =>
    /não reivindicada/.test(await tryAs("service_role", `select private.complete_claimed_provider_action($1,$2,true,null)`, [victim.action_id, paB[0].claim_token])));
  await ok("provedor: falha registrada pelo token vigente (status 'falhou', erro truncado em 500)", async () => {
    const other = paA[1]; await svc();
    await q(`select private.complete_claimed_provider_action($1,$2,false,$3)`, [other.action_id, other.claim_token, "x".repeat(900)]);
    await su(); const r = await one(`select status, char_length(last_error) n from provider_action_requests where id=$1`, [other.action_id]);
    return r.status === "falhou" && r.n === 500;
  });
  await ok("provedor: pedidos concluídos/falhos nunca voltam na reivindicação; limite respeitado e conjuntos disjuntos", async () => {
    await su(); await q(`delete from private.worker_claims where queue='provider_action'`);
    const a = await claimPA("worker-A", 1), b = await claimPA("worker-B", 1);
    const done = [String(victim.action_id), String(paA[1].action_id)];
    const ids = [...a, ...b].map((r) => String(r.action_id));
    return a.length === 1 && b.length <= 1 && new Set(ids).size === ids.length && ids.every((i) => !done.includes(i));
  });

  // -------- exclusão de conta
  const DEL = {};
  await su();
  for (const k of ["wa", "wb", "wc", "wd", "we"]) {
    const authId = crypto.randomUUID();
    await q(`insert into auth.users (id, raw_user_meta_data) values ($1,$2)`, [authId, { role: "motoboy", full_name: `Worker ${k}`, phone: "11900000099" }]);
    DEL[k] = { auth: authId, profile: (await one(`select id from profiles where auth_user_id=$1`, [authId])).id };
  }
  const mkReq = async (k, stage, extra = {}) => {
    DEL[k].req = (await one(`insert into account_deletion_requests (profile_id, stage, db_anonymized_at, storage_cleaned_at, next_attempt_at)
      values ($1,$2,$3,$4,$5) returning id`, [DEL[k].profile, stage, extra.anon ?? null, extra.cleaned ?? null, extra.next ?? null])).id;
  };
  await mkReq("wa", "pendente");
  await mkReq("wb", "dados_anonimizados", { anon: new Date() });
  await mkReq("wc", "arquivos_removidos", { anon: new Date(), cleaned: new Date() });
  await mkReq("wd", "aguardando_cancelamento");
  await mkReq("we", "pendente", { next: new Date(Date.now() + 3600_000) });
  for (const [pth, del] of [["p1/a.jpg", null], ["p1/b.jpg", null], ["p1/c.jpg", new Date()]])
    await q(`insert into account_deletion_files (request_id, bucket, path, deleted_at) values ($1,'courier-photos',$2,$3)`, [DEL.wb.req, pth, del]);
  let dA = [];
  const byReq = (rows, k) => rows.find((r) => r.request_id === DEL[k].req);
  await ok("exclusão: reivindica 'pendente', 'dados_anonimizados' e 'arquivos_removidos'; só as 6 colunas necessárias", async () => {
    dA = await claimDel("worker-A");
    return Object.keys(dA[0] ?? {}).join() === "request_id,claim_token,stage,auth_user_id,auth_banned,attempts"
      && byReq(dA, "wa")?.stage === "pendente" && byReq(dA, "wb")?.stage === "dados_anonimizados" && byReq(dA, "wc")?.stage === "arquivos_removidos";
  });
  await ok("exclusão: NÃO entrega 'aguardando_cancelamento' nem tarefa com nova tentativa no futuro", async () => !byReq(dA, "wd") && !byReq(dA, "we"));
  await ok("exclusão: id do Auth só nas etapas que precisam dele (nulo em 'dados_anonimizados')", async () =>
    byReq(dA, "wa").auth_user_id === DEL.wa.auth && byReq(dA, "wc").auth_user_id === DEL.wc.auth && byReq(dA, "wb").auth_user_id === null);
  await ok("exclusão: o retorno não expõe profile_id", async () => dA.every((r) => !("profile_id" in r)));
  await ok("exclusão: worker B não recebe as tarefas reivindicadas por A", async () => {
    const b = await claimDel("worker-B"); return !b.some((r) => [DEL.wa.req, DEL.wb.req, DEL.wc.req].includes(r.request_id));
  });
  const tokB = () => byReq(dA, "wb").claim_token;
  await ok("arquivos: com token vigente, lista só os pendentes, só bucket e path", async () => {
    await svc(); const r = await q(`select * from private.list_deletion_files($1,$2,100)`, [DEL.wb.req, tokB()]);
    return Object.keys(r[0]).join() === "bucket,path" && JSON.stringify(r.map((x) => x.path)) === JSON.stringify(["p1/a.jpg", "p1/b.jpg"]);
  });
  await ok("arquivos: limite respeitado", async () => { await svc(); return (await q(`select * from private.list_deletion_files($1,$2,1)`, [DEL.wb.req, tokB()])).length === 1; });
  await ok("arquivos: limite fora de 1..1000 recusado", async () => /entre 1 e 1000/.test(await tryAs("service_role", `select * from private.list_deletion_files($1,$2,0)`, [DEL.wb.req, tokB()])));
  await ok("arquivos: token errado recusado", async () => /não reivindicada/.test(await tryAs("service_role", `select * from private.list_deletion_files($1,gen_random_uuid(),10)`, [DEL.wb.req])));
  await ok("arquivos: token de OUTRA tarefa recusado", async () => /não reivindicada/.test(await tryAs("service_role", `select * from private.list_deletion_files($1,$2,10)`, [DEL.wb.req, byReq(dA, "wa").claim_token])));
  await ok("arquivos: tarefa fora da etapa de limpeza recusada, mesmo com token válido", async () =>
    /etapa de limpeza/.test(await tryAs("service_role", `select * from private.list_deletion_files($1,$2,10)`, [DEL.wa.req, byReq(dA, "wa").claim_token])));
  await ok("arquivos: prazo vencido → token recusado; nova reivindicação gera token novo que funciona", async () => {
    await expire("account_deletion", DEL.wb.req);
    const oldTok = tokB();
    const old = await tryAs("service_role", `select * from private.list_deletion_files($1,$2,10)`, [DEL.wb.req, oldTok]);
    const re = byReq(await claimDel("worker-B"), "wb");
    await svc(); const r = await q(`select * from private.list_deletion_files($1,$2,10)`, [DEL.wb.req, re.claim_token]);
    dA = dA.map((x) => (x.request_id === DEL.wb.req ? re : x));
    return /não reivindicada/.test(old) && re && re.claim_token !== oldTok && r.length === 2;
  });
  await ok("liberação: token errado não libera; token certo libera; depois a listagem é recusada", async () => {
    await svc();
    const wrong = (await one(`select private.release_deletion_task($1, gen_random_uuid()) r`, [DEL.wb.req])).r;
    const right = (await one(`select private.release_deletion_task($1,$2) r`, [DEL.wb.req, tokB()])).r;
    const after = await tryAs("service_role", `select * from private.list_deletion_files($1,$2,10)`, [DEL.wb.req, tokB()]);
    return wrong === false && right === true && /não reivindicada/.test(after);
  });
  await ok("liberada, a tarefa volta a ser reivindicável na hora (sem esperar o prazo)", async () => !!byReq(await claimDel("worker-C"), "wb"));
  await ok("tarefa concluída não é mais entregue", async () => {
    await su(); await q(`delete from private.worker_claims where queue='account_deletion'`);
    await q(`update account_deletion_requests set stage='concluida', completed_at=now() where id=$1`, [DEL.wc.req]);
    return !byReq(await claimDel("worker-D"), "wc");
  });
}

// ---------------------------------------------------------------- Acesso de demonstração (20261215000100)
if (HAS_FILE("20261215000100")) {
  console.log("\n== Acesso de demonstração (homologação)");
  await su();
  const subsBefore = (await one(`select count(*)::int n from subscriptions`)).n;
  const covBefore = (await one(`select count(*)::int n from store_billing_coverage`)).n;
  await ok("chave demo_access_enabled existe e começa DESLIGADA", async () => (await one(`select value from private.app_settings where key='demo_access_enabled'`)).value === false);
  await ok("liberação com prazo acima de 30 dias é rejeitada", async () =>
    /demo_access_grants_window/.test(await tryAs("postgres", `insert into private.demo_access_grants (store_id, reason, expires_at) values ($1,'teste', now() + interval '31 days')`, [S.l5a])));
  await su(); await q(`insert into private.demo_access_grants (store_id, reason, expires_at) values ($1,'Demonstração para homologação', now() + interval '7 days')`, [S.l5a]);
  await as(A.l5);
  await denied("chave desligada + liberação: lojista continua sem busca paga", () => q(`select * from search_couriers('SP','São Paulo')`), /Assinatura/);
  await anon();
  await ok("chave desligada + liberação: loja continua oculta", async () => (await q(`select id from public_stores where id=$1`, [S.l5a])).length === 0);
  for (const role of ["anon", "authenticated"]) {
    await ok(`${role} não lê liberações de demonstração`, async () => /permission denied/.test(await tryAs(role, `select * from private.demo_access_grants`)));
    await ok(`${role} não grava liberações de demonstração`, async () => /permission denied/.test(await tryAs(role, `insert into private.demo_access_grants (store_id, reason, expires_at) values ($1,'x', now() + interval '1 day')`, [S.l5a])));
    await ok(`${role} não executa demo_access_active`, async () => /permission denied/.test(await tryAs(role, `select private.demo_access_active($1)`, [S.l5a])));
  }
  await ok("authenticated não liga a chave de demonstração", async () => /permission denied/.test(await tryAs("authenticated", `update private.app_settings set value='true' where key='demo_access_enabled'`)));
  await su(); await q(`update private.app_settings set value='true'::jsonb where key='demo_access_enabled'`);
  await as(A.l5);
  await ok("chave ligada + liberação válida: lojista busca motoboys", async () => (await q(`select * from search_couriers('SP','São Paulo')`)).length > 0);
  await ok("my_store_access: dono vê acesso pago e prazo da demonstração", async () => {
    const r = await q(`select * from my_store_access()`); const x = r.find((y) => y.store_id === S.l5a);
    return x && x.has_paid_access === true && x.demo_until !== null;
  });
  await as(A.l1);
  await ok("my_store_access: só lojas do próprio titular", async () => (await q(`select store_id from my_store_access()`)).every((r) => r.store_id !== S.l5a));
  await ok("anon não executa my_store_access", async () => /permission denied/.test(await tryAs("anon", `select * from my_store_access()`)));
  await anon();
  await ok("chave ligada + liberação válida: loja aparece ao público", async () => (await q(`select id from public_stores where id=$1`, [S.l5a])).length === 1);
  await ok("sem liberação, outra loja sem assinatura continua oculta (não é global)", async () => (await q(`select id from public_stores where id=$1`, [S.l3b])).length === 0);
  await su(); await q(`update private.demo_access_grants set created_at = now() - interval '2 days', expires_at = now() - interval '1 day' where store_id=$1`, [S.l5a]);
  await anon();
  await ok("liberação expirada: loja volta a ficar oculta", async () => (await q(`select id from public_stores where id=$1`, [S.l5a])).length === 0);
  await su();
  await ok("assinaturas e coberturas intocadas pela demonstração", async () =>
    (await one(`select count(*)::int n from subscriptions`)).n === subsBefore && (await one(`select count(*)::int n from store_billing_coverage`)).n === covBefore);
  await ok("limpeza: remove liberações e desliga a chave", async () => {
    await q(`delete from private.demo_access_grants`);
    await q(`update private.app_settings set value='false'::jsonb where key='demo_access_enabled'`);
    return (await one(`select count(*)::int n from private.demo_access_grants`)).n === 0;
  });
}

console.log(`\nRESULTADO: ${pass} passaram, ${fail} falharam`);
if (fail) console.log("FALHAS:\n - " + failures.join("\n - "));
process.exit(fail ? 1 : 0);
