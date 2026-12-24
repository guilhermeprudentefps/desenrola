/**
 * Teste da PROPOSTA de teste gratuito (supabase/proposals/20261224000100_free_trial.sql) em PGlite,
 * com dados SINTÉTICOS. Não toca no Supabase. Mesmos stubs de auth/storage/papéis de pglite-geo.test.mjs.
 *
 * Execução (fora do projeto, sem adicionar dependência; PGlite 0.3.x = PostgreSQL 17):
 *   mkdir pgt && cd pgt && npm i @electric-sql/pglite@0.3
 *   node pglite-trial.test.mjs <repo>/supabase/migrations <repo>/supabase/proposals
 * Ignora 20261215000100_demo_access (não aplicada; conflita com esta proposta, ver docs).
 *
 * Roteiro: aplica tudo ATÉ a geo, cria dados, tira um retrato do comportamento; aplica a proposta
 * com a campanha DESLIGADA e confere que nada mudou; ativa; testa janelas, expiração exata,
 * selo/prioridade anual, todos os caminhos pagos (RLS, RPCs, Storage, contato, notificação),
 * privilégios; encerra; e confere que o down devolve o catálogo e o comportamento originais.
 * O "relógio" é simulado movendo activated_at/created_at para o passado (só no teste, como dono).
 */
import { PGlite } from "@electric-sql/pglite";
import { unaccent } from "@electric-sql/pglite/contrib/unaccent";
import fs from "node:fs";
import path from "node:path";

const dirs = process.argv.slice(2);
const TRIAL = "20261224000100";
const db = new PGlite({ extensions: { unaccent } });
let pass = 0, fail = 0;
const failures = [];
const log = (ok, name, extra = "") => { if (ok) pass++; else { fail++; failures.push(name); } console.log(`  ${ok ? "✓" : "✗"} ${name}${extra ? " " + extra : ""}`); };
const q = async (sql, p) => (await db.query(sql, p)).rows;
const one = async (sql, p) => (await q(sql, p))[0];
async function ok(name, fn) { try { const r = await fn(); if (r === false) throw new Error("assert false"); log(true, name); } catch (e) { log(false, name, "→ " + e.message); } }
async function denied(name, fn, re = /.*/) {
  try { await fn(); log(false, name, "→ deveria falhar"); }
  catch (e) { if (re.test(e.message)) log(true, name, `(${e.message.slice(0, 80)})`); else log(false, name, "→ erro inesperado: " + e.message); }
}
async function su() { await db.exec(`reset role; select set_config('request.jwt.claim.sub', '', false);`); }
async function as(authId) { await db.exec(`reset role; select set_config('request.jwt.claim.sub', '${authId}', false); set role authenticated;`); }
async function anon() { await db.exec(`reset role; select set_config('request.jwt.claim.sub', '', false); set role anon;`); }
async function svc() { await db.exec(`reset role; select set_config('request.jwt.claim.sub', '', false); set role service_role;`); }

// ---------------------------------------------------------------- Stubs Supabase (iguais aos da geo)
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
  alter default privileges for role postgres in schema public grant truncate, references, trigger, maintain on tables to anon, authenticated, service_role;
  alter default privileges for role postgres in schema public revoke all on sequences from public;
  alter default privileges for role postgres in schema public revoke execute on functions from public;
  alter default privileges for role postgres in schema storage grant all on tables to anon, authenticated, service_role;
  alter default privileges for role postgres in schema storage grant all on sequences to anon, authenticated, service_role;
  alter default privileges for role postgres in schema storage grant all on functions to anon, authenticated, service_role;
  set check_function_bodies = on;
`);

// ---------------------------------------------------------------- Migrations até a geo
console.log("\n== Migrations + geo (sem a de demonstração 20261215000100)");
const all = dirs.flatMap((d) => fs.readdirSync(d).filter((f) => f.endsWith(".sql") && !f.startsWith("20261215000100")).map((f) => path.join(d, f)))
  .sort((a, b) => path.basename(a).localeCompare(path.basename(b)));
const trialFile = all.find((f) => path.basename(f).startsWith(TRIAL));
const downFile = path.join(path.dirname(trialFile ?? "."), "rollback", `${TRIAL}_free_trial.down.sql`);
const activateFile = path.join(path.dirname(trialFile ?? "."), "campaign", "free_trial.activate.sql");
if (!trialFile || !fs.existsSync(downFile)) { console.log("  ✗ proposta ou down ausente"); process.exit(1); }
const before = all.filter((f) => path.basename(f) < TRIAL);
const after = all.filter((f) => path.basename(f) > path.basename(trialFile));
if (after.length) { console.log("  ✗ arquivos posteriores à proposta: " + after.map((f) => path.basename(f))); process.exit(1); }
for (const fp of before) {
  try { await db.exec(fs.readFileSync(fp, "utf8")); log(true, `${path.basename(fp)} aplicada`); }
  catch (e) { log(false, path.basename(fp), "→ " + e.message); process.exit(1); }
}

const catalog = async () => JSON.stringify(await q(`
  select 'rel' k, n.nspname||'.'||c.relname||':'||c.relkind::text||':'||coalesce(c.relacl::text,'') v from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname in ('public','private')
  union all select 'col', n.nspname||'.'||c.relname||'.'||a.attname||':'||format_type(a.atttypid,a.atttypmod)||':'||coalesce(a.attacl::text,'')
    from pg_attribute a join pg_class c on c.oid=a.attrelid join pg_namespace n on n.oid=c.relnamespace where n.nspname in ('public','private') and a.attnum>0 and not a.attisdropped
  union all select 'fn', n.nspname||'.'||p.proname||'('||pg_get_function_identity_arguments(p.oid)||'):'||p.prosecdef||':'||p.provolatile::text||':'||coalesce(p.proacl::text,'')||':'||md5(p.prosrc)
    from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname in ('public','private')
  union all select 'trg', t.tgrelid::regclass::text||'.'||t.tgname from pg_trigger t join pg_class c on c.oid=t.tgrelid join pg_namespace n on n.oid=c.relnamespace where n.nspname in ('public','private') and not t.tgisinternal
  union all select 'pol', schemaname||'.'||tablename||'.'||policyname||':'||cmd||':'||coalesce(qual,'')||':'||coalesce(with_check,'') from pg_policies where schemaname in ('public','private')
  union all select 'con', conrelid::regclass::text||'.'||conname||':'||pg_get_constraintdef(oid) from pg_constraint where connamespace in ('public'::regnamespace,'private'::regnamespace)
  order by 1, 2`));

// ---------------------------------------------------------------- Dados sintéticos
console.log("\n== Dados sintéticos (antes da proposta)");
const A = {}, P = {}, S = {};
let n = 0;
const user = async (k, role) => { A[k] = `c0000000-0000-4000-8000-${String(++n).padStart(12, "0")}`; await su();
  await q(`insert into auth.users (id, raw_user_meta_data) values ($1,$2)`, [A[k], { role, full_name: `Pessoa ${k}`, phone: `119${String(n).padStart(8, "0")}` }]);
  P[k] = (await one(`select id from profiles where auth_user_id=$1`, [A[k]])).id; };
const LOJ = ["lOld", "lOld2", "lNew", "lLate", "lAnnual", "lMonthly", "lSusp", "lDel"];
for (const k of ["mA", "mB"]) await user(k, "motoboy");
for (const k of LOJ) await user(k, "lojista");
await user("adm", "motoboy"); await su(); await q(`update profiles set role='admin' where id=$1`, [P.adm]);
for (const k of ["mA", "mB"]) { await as(A[k]);
  await q(`insert into courier_profiles (user_id, display_name, state, city, neighborhood, is_available, show_whatsapp) values ($1,$2,'SP','São Paulo','Centro',true,true)`, [P[k], `Moto ${k}`]);
  await q(`insert into courier_private (user_id, birth_date) values ($1, '1995-01-01')`, [P[k]]); }
const store = async (k, owner, name) => { await as(A[owner]); S[k] = (await one(`insert into stores (owner_id, name, state, city, neighborhood) values ($1,$2,'SP','São Paulo','Centro') returning id`, [P[owner], name])).id; };
await store("old", "lOld", "Loja B Teste"); await store("old2", "lOld", "Loja C Teste Segunda");
await store("oldB", "lOld2", "Loja D Teste");
await store("new", "lNew", "Loja E Nova"); await store("late", "lLate", "Loja F Tardia");
await store("annual", "lAnnual", "Loja Z Anual"); await store("monthly", "lMonthly", "Loja A Mensal");
await store("susp", "lSusp", "Loja G Suspensa"); await store("del", "lDel", "Loja H Exclusao");
let evt = 0;
const subscribe = async (owner, storeKey, plan) => {
  await svc();
  const sub = (await one(`select private.begin_checkout($1,$2,$3,'prov',$4) r`, [P[owner], S[storeKey], plan, `key-trial-${storeKey}-${plan}`])).r.subscription_id;
  const e = (await one(`select event_pk from private.record_provider_event('prov', $1, 'x', now(), '{}')`, [`trial_evt_${++evt}`])).event_pk;
  await q(`select private.apply_subscription_state($1,$2,'ativa', now() - interval '1 day', now() + interval '300 days')`, [sub, e]);
};
await ok("assinaturas sintéticas: anual (Z) e mensal (A) pelo fluxo de eventos", async () => { await subscribe("lAnnual", "annual", "anual"); await subscribe("lMonthly", "monthly", "mensal"); return true; });
await su(); await q(`update profiles set status='suspenso' where id=$1`, [P.lSusp]);
await as(A.lDel); await q(`select request_account_deletion()`);
// Cadastro antigo para todos (o "agora" do teste é sempre now() real; o passado é simulado).
await su(); await q(`update profiles set created_at = now() - interval '60 days' where role in ('lojista','motoboy','admin')`);

const paidMap = async () => { await su(); return Object.fromEntries(await Promise.all(Object.entries(S).map(async ([k, id]) => [k, (await one(`select private.store_has_paid_access($1) v`, [id])).v]))); };
const planMap = async () => { await su(); return Object.fromEntries(await Promise.all(Object.entries(S).map(async ([k, id]) => [k, (await one(`select private.store_active_plan($1) v`, [id])).v]))); };
const ranked = async (who = "mA") => { await as(A[who]); return (await q(`select name, is_annual from search_stores_ranked('SP','São Paulo',null,false,false,50,0)`)).map((r) => `${r.name}${r.is_annual ? "*" : ""}`); };

const B = { paid: await paidMap(), plan: await planMap(), ranked: await ranked() };
console.log("  antes: busca do motoboy = " + B.ranked.join(", "));
await ok("antes: só a assinatura anual e a mensal têm acesso; anual primeiro", async () =>
  JSON.stringify(Object.entries(B.paid).filter(([, v]) => v).map(([k]) => k).sort()) === JSON.stringify(["annual", "monthly"]) && B.ranked.join() === "Loja Z Anual*,Loja A Mensal");
const catalogBefore = await catalog();

// ---------------------------------------------------------------- Proposta, campanha desligada
console.log("\n== Proposta aplicada com a campanha DESLIGADA");
await ok(`${path.basename(trialFile)} aplicada`, async () => { await su(); await db.exec(fs.readFileSync(trialFile, "utf8")); return true; });
await ok("campanha nasce desligada (1 linha, activated_at nulo)", async () => { const r = await q(`select * from private.free_trial_campaign`); return r.length === 1 && r[0].activated_at === null && r[0].stopped_at === null; });
await ok("desligada: acesso, plano e busca IDÊNTICOS ao estado anterior", async () => {
  const now = { paid: await paidMap(), plan: await planMap(), ranked: await ranked() };
  if (JSON.stringify(now) !== JSON.stringify(B)) throw new Error(JSON.stringify(now)); return true;
});
await ok("RLS ligada em todas as tabelas de public e private (inclui a campanha)", async () => (await q(`select c.relname from pg_class c join pg_namespace n on n.oid=c.relnamespace
  where n.nspname in ('public','private') and c.relkind='r' and not c.relrowsecurity`)).length === 0);

// ---------------------------------------------------------------- Privilégios
console.log("\n== Privilégios");
await ok("campanha: nenhum privilégio (nem leitura) para anon, authenticated, service_role", async () => {
  const r = await q(`select r.r, p.p from unnest(array['anon','authenticated','service_role']) r(r) cross join unnest(array['SELECT','INSERT','UPDATE','DELETE','TRUNCATE','TRIGGER','REFERENCES']) p(p)
    where has_table_privilege(r.r, 'private.free_trial_campaign', p.p)`);
  if (r.length) throw new Error(JSON.stringify(r)); return true;
});
await ok("funções internas novas: nenhum EXECUTE para PUBLIC, anon, authenticated, service_role", async () => {
  const names = ["free_trial_length", "free_trial_campaign_guard", "free_trial_campaign_audit", "owner_free_trial", "owner_free_trial_until", "store_has_active_subscription"];
  const r = await q(`select p.proname, has_function_privilege('anon', p.oid, 'execute') a, has_function_privilege('authenticated', p.oid, 'execute') b, has_function_privilege('service_role', p.oid, 'execute') s,
      exists (select 1 from aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) x where x.grantee = 0) pub
    from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='private' and p.proname = any($1)`, [names]);
  if (r.length !== names.length) throw new Error("faltam: " + r.length);
  const bad = r.filter((x) => x.a || x.b || x.s || x.pub); if (bad.length) throw new Error(bad.map((x) => x.proname).join(","));
  return true;
});
await ok("RPCs novas: só authenticated executa (anon e service_role não)", async () => {
  const r = await q(`select p.proname, has_function_privilege('anon', p.oid, 'execute') a, has_function_privilege('authenticated', p.oid, 'execute') b, has_function_privilege('service_role', p.oid, 'execute') s
    from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname in ('my_store_entitlements','admin_store_entitlements')`);
  return r.length === 2 && r.every((x) => !x.a && x.b && !x.s);
});
await ok("store_has_paid_access mantém os GRANTs (authenticated executa; anon não)", async () => {
  const r = await one(`select has_function_privilege('authenticated','private.store_has_paid_access(uuid)','execute') a, has_function_privilege('anon','private.store_has_paid_access(uuid)','execute') b`);
  return r.a && !r.b;
});
await ok("anon não executa nenhuma RPC de public", async () => (await q(`select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and has_function_privilege('anon', p.oid, 'execute')`)).length === 0);
await denied("authenticated não lê a campanha", async () => { await as(A.lOld); await q(`select * from private.free_trial_campaign`); }, /permission denied/);
await denied("authenticated não ativa a campanha", async () => { await as(A.lOld); await q(`update private.free_trial_campaign set activated_at = now()`); }, /permission denied/);
await denied("service_role não ativa a campanha", async () => { await svc(); await q(`update private.free_trial_campaign set activated_at = now()`); }, /permission denied/);
await denied("lojista não altera a própria data de cadastro (base da janela)", async () => { await as(A.lLate); await q(`update profiles set created_at = now() where id=$1`, [P.lLate]); }, /permission denied/);
await denied("lojista não chama as funções internas do teste", async () => { await as(A.lOld); await q(`select private.owner_free_trial_until($1)`, [P.lOld]); }, /permission denied/);

// ---------------------------------------------------------------- Ativação real (gatilho)
console.log("\n== Ativação (pelo script revisado e pelo gatilho)");
await ok("script de ativação: confere e desfaz (termina em ROLLBACK)", async () => {
  await su(); await db.exec(fs.readFileSync(activateFile, "utf8"));
  return (await one(`select activated_at from private.free_trial_campaign`)).activated_at === null;
});
await ok("ativação grava o relógio do banco, ignorando a data informada", async () => {
  await su(); await q(`update private.free_trial_campaign set activated_at = '2000-01-01'`);
  const r = await one(`select extract(epoch from now() - activated_at) d from private.free_trial_campaign`);
  return Math.abs(Number(r.d)) < 5;
});
await ok("ativação registrada em audit_logs (com o fim da inscrição)", async () => (await q(`select 1 from audit_logs where action='free_trial.activated' and (metadata->>'enrollment_ends_at')::timestamptz = (metadata->>'activated_at')::timestamptz + interval '168 hours'`)).length === 1);
await denied("data de ativação não muda depois", async () => { await su(); await q(`update private.free_trial_campaign set activated_at = now() - interval '1 day'`); }, /não muda/);
await denied("campanha não pode ser apagada", async () => { await su(); await q(`delete from private.free_trial_campaign`); }, /não pode ser apagada/);
await denied("campanha não pode ser truncada", async () => { await su(); await q(`truncate private.free_trial_campaign`); }, /não pode ser apagada/);
await denied("não existe segunda campanha", async () => { await su(); await q(`insert into private.free_trial_campaign (id) values (true)`); }, /duplicate|não/);

// Relógio simulado: move a ativação para o passado sem passar pelo gatilho (só no teste).
const setCampaign = async (activated, stopped = "null") => { await su();
  await db.exec(`alter table private.free_trial_campaign disable trigger free_trial_campaign_guard;
    update private.free_trial_campaign set activated_at = ${activated}, stopped_at = ${stopped};
    alter table private.free_trial_campaign enable trigger free_trial_campaign_guard;`); };
const setCreated = async (k, sql) => { await su(); await q(`update profiles set created_at = ${sql} where id=$1`, [P[k]]); };
const trial = async (k) => { await su(); return one(`select starts_at, ends_at, extract(epoch from ends_at - starts_at)::bigint secs from private.owner_free_trial($1)`, [P[k]]); };
const until = async (k) => { await su(); return (await one(`select private.owner_free_trial_until($1) v`, [P[k]])).v; };
const paid = async (k) => { await su(); return (await one(`select private.store_has_paid_access($1) v`, [S[k]])).v; };

// ---------------------------------------------------------------- Janelas
console.log("\n== Janelas: existentes, novos na inscrição, tardios");
await setCampaign("now() - interval '48 hours'");
await setCreated("lNew", "now() - interval '24 hours'");   // cadastro dentro da janela, depois da ativação
await ok("lojista existente: de T até T + 168 h exatas (604800 s)", async () => {
  const t = await trial("lOld"); const c = await one(`select activated_at from private.free_trial_campaign`);
  return Number(t.secs) === 604800 && t.starts_at.getTime() === c.activated_at.getTime();
});
await ok("lojista novo na janela: do próprio cadastro até + 168 h exatas", async () => {
  const t = await trial("lNew"); const c = await one(`select created_at from profiles where id=$1`, [P.lNew]);
  return Number(t.secs) === 604800 && t.starts_at.getTime() === c.created_at.getTime();
});
await ok("168 h exatas também com fuso America/Sao_Paulo na sessão", async () => {
  await su(); await q(`set timezone = 'America/Sao_Paulo'`); const t = await trial("lOld"); await q(`reset timezone`); return Number(t.secs) === 604800;
});
await ok("ativos agora: lojas de lOld (as duas), lOld2 e lNew", async () => (await paid("old")) && (await paid("old2")) && (await paid("oldB")) && (await paid("new")));
await ok("responsável suspenso NÃO recebe teste", async () => !(await paid("susp")));
await ok("responsável com exclusão em andamento NÃO recebe teste", async () => !(await paid("del")));
await ok("motoboy e admin não têm janela de teste", async () => !(await trial("mA")) && !(await trial("adm")));

await setCampaign("now() - interval '200 hours'");            // inscrição terminou há 32 h
await setCreated("lNew", "now() - interval '100 hours'");     // dentro da janela [T, T+168h)
await setCreated("lLate", "now() - interval '24 hours'");     // depois da janela
await ok("existente com T há 200 h: expirou (sem acesso, até = nulo)", async () => !(await paid("old")) && (await until("lOld")) === null);
await ok("novo na janela (cadastro há 100 h): ainda ativo, fim = cadastro + 168 h", async () => (await paid("new")) && Number((await trial("lNew")).secs) === 604800);
await ok("cadastro depois da janela de inscrição: sem teste", async () => !(await trial("lLate")) && !(await paid("late")));
await ok("limite da inscrição: cadastro em T + 168 h − 1 s entra; em T + 168 h não entra", async () => {
  await setCreated("lLate", "(select activated_at from private.free_trial_campaign) + interval '168 hours' - interval '1 second'");
  const a = !!(await trial("lLate"));
  await setCreated("lLate", "(select activated_at from private.free_trial_campaign) + interval '168 hours'");
  const b = !!(await trial("lLate"));
  await setCreated("lLate", "now() - interval '24 hours'");
  return a && !b;
});

console.log("\n== Expiração exata, sem ninguém acessar");
await ok("T = agora − 168 h + 3 s: ainda ativo", async () => { await setCampaign("now() - interval '168 hours' + interval '3 seconds'"); return paid("old"); });
await ok("T = agora − 168 h: já expirado (fim não incluso)", async () => { await setCampaign("now() - interval '168 hours'"); return !(await paid("old")); });
await ok("expirado também na leitura do próprio titular (my_store_entitlements)", async () => {
  await as(A.lOld); const r = await q(`select * from my_store_entitlements()`); return r.length === 2 && r.every((x) => !x.has_paid_access && x.free_trial_ends_at === null);
});

// ---------------------------------------------------------------- Selo e prioridade anual
console.log("\n== Selo e prioridade anual (só assinatura anual)");
await setCampaign("now() - interval '1 hour'");
await setCreated("lNew", "now() - interval '30 minutes'");
await setCreated("lLate", "now() - interval '60 days'");   // cadastro antigo: existente, entra no teste
await ok("store_active_plan: anual e mensal por assinatura; lojas só em teste = nulo", async () => {
  const p = await planMap(); return p.annual === "anual" && p.monthly === "mensal" && p.old === null && p.old2 === null && p.new === null;
});
await ok("busca: lojas em teste aparecem, sem selo; anual primeiro, depois as demais por nome", async () => {
  const r = await ranked();
  const want = ["Loja Z Anual*", "Loja A Mensal", "Loja B Teste", "Loja C Teste Segunda", "Loja D Teste", "Loja E Nova", "Loja F Tardia"];
  if (r.join() !== want.join()) throw new Error(r.join()); return true;
});
await ok("só a assinatura anual tem is_annual (contagem exata = 1)", async () => (await ranked()).filter((x) => x.endsWith("*")).length === 1);
await ok("teste não cria assinatura, pagamento nem cobertura", async () => { await su(); const r = await one(`select (select count(*) from subscriptions)::int s, (select count(*) from payments)::int p, (select count(*) from store_billing_coverage)::int c`); return r.s === 2 && r.c === 2 && r.p === 0; });
await ok("my_store_entitlements: loja em teste = acesso, sem plano, com data de fim", async () => {
  await as(A.lOld); const r = await q(`select * from my_store_entitlements() order by store_id`);
  const c = await (async () => { await su(); return one(`select activated_at + interval '168 hours' e from private.free_trial_campaign`); })();
  return r.length === 2 && r.every((x) => x.has_paid_access && x.active_plan === null && x.free_trial_ends_at.getTime() === c.e.getTime());
});
await ok("my_store_entitlements: assinante anual = plano anual (teste em paralelo não muda o plano)", async () => {
  await as(A.lAnnual); const r = await q(`select * from my_store_entitlements()`); return r.length === 1 && r[0].active_plan === "anual" && r[0].has_paid_access;
});
await ok("my_store_entitlements só devolve as lojas do próprio titular", async () => { await as(A.lOld2); const r = await q(`select store_id from my_store_entitlements()`); return r.length === 1 && r[0].store_id === S.oldB; });
await denied("admin_store_entitlements recusa lojista", async () => { await as(A.lOld); await q(`select * from admin_store_entitlements($1::uuid[])`, [[S.old]]); }, /restrito/);
await ok("admin_store_entitlements: admin vê teste e plano por loja", async () => {
  await as(A.adm); const r = await q(`select * from admin_store_entitlements($1::uuid[])`, [[S.old, S.annual, S.susp]]);
  const m = Object.fromEntries(r.map((x) => [x.store_id, x]));
  return r.length === 3 && !!m[S.old].free_trial_ends_at && !m[S.old].active_plan && m[S.annual].active_plan === "anual" && !m[S.susp].has_paid_access && m[S.susp].free_trial_ends_at === null;
});

// ---------------------------------------------------------------- Caminhos pagos com teste ativo
console.log("\n== Caminhos pagos durante o teste (RLS, RPCs, Storage, notificação, contato)");
let opp;
await ok("interesse: motoboy entra na fila da loja em teste (loja pública)", async () => { await as(A.mA); await q(`insert into interests (store_id, courier_id) values ($1,$2)`, [S.old, P.mA]); return true; });
await ok("RLS: loja em teste publica oportunidade", async () => { await as(A.lOld);
  opp = (await one(`insert into opportunities (store_id,state,city,neighborhood,modality,shift,remuneration) values ($1,'SP','São Paulo','Centro','fixo','Noite','R$ 100') returning id`, [S.old])).id; return !!opp; });
await ok("notificação: motoboy da fila recebe 'nova_oportunidade'", async () => { await as(A.mA); return (await q(`select 1 from notifications where type='nova_oportunidade' and opportunity_id=$1`, [opp])).length === 1; });
await ok("RLS: titular vê a fila de interessados", async () => { await as(A.lOld); return (await q(`select 1 from interests where store_id=$1`, [S.old])).length === 1; });
await ok("visitante (anon) vê a loja e a oportunidade em teste", async () => { await anon(); return (await q(`select 1 from stores where id=$1`, [S.old])).length === 1 && (await q(`select 1 from opportunities where id=$1`, [opp])).length === 1; });
await ok("RPC: search_couriers e get_courier_card liberados", async () => { await as(A.lOld); return (await q(`select * from search_couriers('SP','São Paulo',null,false,10,0)`)).length === 2 && (await q(`select * from get_courier_card($1)`, [P.mA])).length === 1; });
await ok("RPC: search_couriers_nearby liberado para a loja em teste", async () => { await as(A.lOld); await q(`select * from search_couriers_nearby($1, 30, 10)`, [S.old]); return true; });
await ok("contato: request_contact devolve o WhatsApp autorizado do motoboy", async () => { await as(A.lOld); return !!(await one(`select request_contact('motoboy',$1,'whatsapp','busca',null,$2) n`, [P.mA, S.old])).n; });
await ok("Storage: viewer_has_paid_access (fotos de motoboy) verdadeiro para o titular em teste", async () => { await as(A.lOld); return (await one(`select private.viewer_has_paid_access() v`)).v; });
await ok("geo: endereço da oportunidade aberta da loja em teste para motoboy ativo", async () => { await as(A.mA); return (await q(`select * from get_opportunity_address($1)`, [opp])).length === 1; });

console.log("\n== Os mesmos caminhos depois da expiração");
await setCampaign("now() - interval '169 hours'");
await denied("RLS: não publica oportunidade", async () => { await as(A.lOld); await q(`insert into opportunities (store_id,state,city,neighborhood,modality,shift,remuneration) values ($1,'SP','São Paulo','Centro','fixo','Noite','R$ 100')`, [S.old]); }, /row-level security/);
await ok("RLS: não vê mais a fila de interessados", async () => { await as(A.lOld); return (await q(`select 1 from interests where store_id=$1`, [S.old])).length === 0; });
await ok("visitante (anon) não vê mais a loja nem a oportunidade", async () => { await anon(); return (await q(`select 1 from stores where id=$1`, [S.old])).length === 0 && (await q(`select 1 from opportunities where id=$1`, [opp])).length === 0; });
await denied("RPC: search_couriers recusado", async () => { await as(A.lOld); await q(`select * from search_couriers('SP','São Paulo',null,false,10,0)`); }, /Assinatura/);
await denied("RPC: search_couriers_nearby recusado", async () => { await as(A.lOld); await q(`select * from search_couriers_nearby($1, 30, 10)`, [S.old]); }, /Assinatura/);
await denied("contato: request_contact recusado", async () => { await as(A.lOld); await q(`select request_contact('motoboy',$1,'whatsapp','busca',null,$2)`, [P.mA, S.old]); }, /Assinatura/);
await ok("Storage: viewer_has_paid_access falso", async () => { await as(A.lOld); return !(await one(`select private.viewer_has_paid_access() v`)).v; });
await denied("interesse: motoboy não entra mais na fila", async () => { await as(A.mB); await q(`insert into interests (store_id, courier_id) values ($1,$2)`, [S.old, P.mB]); }, /row-level security/);
await ok("busca do motoboy volta a ter só as assinaturas", async () => (await ranked()).join() === "Loja Z Anual*,Loja A Mensal");

// ---------------------------------------------------------------- Encerramento antecipado
console.log("\n== Encerramento antecipado (stop)");
await setCampaign("now() - interval '1 hour'");
await ok("antes do stop: loja em teste com acesso", async () => paid("old"));
await ok("stop pelo gatilho: grava now() e encerra todos os testes na hora", async () => {
  await su(); await q(`update private.free_trial_campaign set stopped_at = '2100-01-01'`);
  const r = await one(`select extract(epoch from now() - stopped_at) d from private.free_trial_campaign`);
  return Math.abs(Number(r.d)) < 5 && !(await paid("old")) && !(await paid("new")) && (await paid("annual")) && (await paid("monthly"));
});
await ok("stop registrado em audit_logs", async () => (await q(`select 1 from audit_logs where action='free_trial.stopped'`)).length === 1);
await denied("stop é irreversível", async () => { await su(); await q(`update private.free_trial_campaign set stopped_at = null`); }, /irreversível/);
await ok("cadastro depois do stop: sem teste", async () => { await setCreated("lLate", "now()"); return !(await trial("lLate")); });

// ---------------------------------------------------------------- Down
console.log("\n== Down: volta ao estado anterior");
await ok("down aplicado", async () => { await su(); await db.exec(fs.readFileSync(downFile, "utf8")); return true; });
await ok("catálogo (estrutura, GRANTs, corpo das funções) = antes da proposta", async () => {
  const now = await catalog(); if (now === catalogBefore) return true;
  const a = new Set(JSON.parse(catalogBefore).map((r) => `${r.k} ${r.v}`)), b = new Set(JSON.parse(now).map((r) => `${r.k} ${r.v}`));
  throw new Error("só antes: " + [...a].filter((x) => !b.has(x)).join(" | ") + " || só depois: " + [...b].filter((x) => !a.has(x)).join(" | "));
});
await ok("comportamento = antes da proposta (acesso, plano, busca)", async () => {
  await setCreated("lNew", "now() - interval '60 days'"); await setCreated("lLate", "now() - interval '60 days'");
  const now = { paid: await paidMap(), plan: await planMap(), ranked: await ranked() };
  if (JSON.stringify(now) !== JSON.stringify(B)) throw new Error(JSON.stringify(now)); return true;
});

console.log(`\nRESULTADO: ${pass} passaram, ${fail} falharam${failures.length ? "\n  falhas: " + failures.join(" | ") : ""}`);
process.exit(fail ? 1 : 0);
