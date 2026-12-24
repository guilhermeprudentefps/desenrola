/**
 * Teste da PROPOSTA geo (supabase/proposals/20261217000100_geo_ranking.sql) em PGlite, com dados
 * SINTÉTICOS. Não toca no Supabase. Mesmos stubs de auth/storage/papéis de pglite-rls.test.mjs.
 *
 * Execução (fora do projeto, sem adicionar dependência):
 *   mkdir pgt && cd pgt && npm i @electric-sql/pglite@0.6.2
 *   node pglite-geo.test.mjs <repo>/supabase/migrations <repo>/supabase/proposals
 * A migration de acesso de demonstração (20261215000100) é ignorada: não está aplicada e a proposta não depende dela.
 */
import { PGlite } from "@electric-sql/pglite";
import { unaccent } from "@electric-sql/pglite/contrib/unaccent";
import fs from "node:fs";
import path from "node:path";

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

// ---------------------------------------------------------------- Migrations (+ propostas em revisão)
// Ignora também o teste gratuito (20261224000100): é posterior à geo e tem suíte própria
// (pglite-trial.test.mjs); aqui o rollback da geo precisa do estado da geo sozinha.
console.log("\n== Migrations + propostas (ignora 20261215000100 demonstração e 20261224000100 teste gratuito)");
const files = dirs.flatMap((d) => fs.readdirSync(d).filter((f) => f.endsWith(".sql") && !f.startsWith("20261215000100") && !f.startsWith("20261224000100")).map((f) => path.join(d, f)))
  .sort((a, b) => path.basename(a).localeCompare(path.basename(b)));
console.log("  arquivos: " + files.map((f) => path.basename(f)).join(", "));
if (!files.some((f) => path.basename(f).startsWith("20261217000100"))) { console.log("  ✗ proposta geo ausente"); process.exit(1); }
// Catálogo (estrutura + privilégios) para conferir que o rollback devolve o banco ao estado anterior.
const catalog = async () => JSON.stringify(await q(`
  select 'rel' k, n.nspname||'.'||c.relname||':'||c.relkind::text||':'||coalesce(c.relacl::text,'') v from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname in ('public','private')
  union all select 'col', n.nspname||'.'||c.relname||'.'||a.attname||':'||format_type(a.atttypid,a.atttypmod)||':'||coalesce(a.attacl::text,'')
    from pg_attribute a join pg_class c on c.oid=a.attrelid join pg_namespace n on n.oid=c.relnamespace where n.nspname in ('public','private') and a.attnum>0 and not a.attisdropped
  union all select 'fn', n.nspname||'.'||p.proname||'('||pg_get_function_identity_arguments(p.oid)||'):'||p.prosecdef||':'||coalesce(p.proacl::text,'')
    from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname in ('public','private')
  union all select 'trg', t.tgrelid::regclass::text||'.'||t.tgname from pg_trigger t join pg_class c on c.oid=t.tgrelid join pg_namespace n on n.oid=c.relnamespace where n.nspname in ('public','private') and not t.tgisinternal
  union all select 'pol', schemaname||'.'||tablename||'.'||policyname||':'||cmd||':'||coalesce(qual,'')||':'||coalesce(with_check,'') from pg_policies where schemaname in ('public','private')
  union all select 'con', conrelid::regclass::text||'.'||conname||':'||pg_get_constraintdef(oid) from pg_constraint where connamespace in ('public'::regnamespace,'private'::regnamespace)
  order by 1, 2`));
let catalogBefore = null, geoFile = null;
for (const fp of files) {
  if (path.basename(fp).startsWith("20261217000100")) { catalogBefore = await catalog(); geoFile = fp; }
  try { await db.exec(fs.readFileSync(fp, "utf8")); log(true, `${path.basename(fp)} aplicada`); }
  catch (e) { log(false, path.basename(fp), "→ " + e.message); console.log(`\nRESULTADO: ${pass} passaram, ${fail} falharam`); process.exit(1); }
}
await ok("RLS ligada em todas as tabelas de public e private", async () => (await q(`select c.relname from pg_class c join pg_namespace n on n.oid=c.relnamespace
  where n.nspname in ('public','private') and c.relkind='r' and not c.relrowsecurity`)).length === 0);

// ---------------------------------------------------------------- Privilégios
console.log("\n== Privilégios das funções e tabelas novas");
const NEW_PUBLIC = ["get_opportunity_address", "search_couriers_nearby", "search_stores_ranked"];
await ok("anon não executa nenhuma RPC de public (inclui as novas)", async () => (await q(`select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and has_function_privilege('anon', p.oid, 'execute')`)).length === 0);
await ok("authenticated executa as 3 RPCs novas", async () => {
  const r = await q(`select p.proname from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname = any($1) and has_function_privilege('authenticated', p.oid, 'execute')`, [NEW_PUBLIC]);
  return r.length === 3;
});
await ok("funções novas de private: authenticated só executa as 3 usadas em CHECK/RLS; PUBLIC/anon nenhuma", async () => {
  const names = ["valid_neighborhood_list", "distance_km", "store_active_plan", "store_address_fingerprint", "owns_opportunity", "can_edit_opportunity",
    "upsert_neighborhood_centroid", "stores_pending_geocode", "set_store_geocode", "store_geo_invalidate_from_private", "stores_geo_lifecycle"];
  const r = await q(`select p.proname, has_function_privilege('authenticated', p.oid, 'execute') a, has_function_privilege('anon', p.oid, 'execute') b,
      exists (select 1 from aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) x where x.grantee = 0) pub
    from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='private' and p.proname = any($1)`, [names]);
  const auth = r.filter((x) => x.a).map((x) => x.proname).sort().join(",");
  if (r.length !== names.length) throw new Error("faltam funções: " + r.length);
  if (r.some((x) => x.b || x.pub)) throw new Error("anon/PUBLIC executa: " + r.filter((x) => x.b || x.pub).map((x) => x.proname));
  if (auth !== "can_edit_opportunity,owns_opportunity,valid_neighborhood_list") throw new Error(auth);
});
await ok("service_role não executa nada além do necessário: importação, fila e gravação de geocodificação", async () => {
  const r = await q(`select p.proname from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='private'
    and p.proname in ('upsert_neighborhood_centroid','stores_pending_geocode','set_store_geocode') and has_function_privilege('service_role', p.oid, 'execute')`);
  return r.length === 3;
});
await ok("tabelas novas de private: nenhum acesso para anon/authenticated/service_role (nem leitura)", async () => {
  const r = await q(`select c.relname, r.r, p.p from pg_class c join pg_namespace n on n.oid=c.relnamespace
    cross join unnest(array['anon','authenticated','service_role']) r(r) cross join unnest(array['SELECT','INSERT','UPDATE','DELETE','TRUNCATE','TRIGGER','REFERENCES']) p(p)
    where n.nspname='private' and c.relname in ('neighborhood_centroids','store_geo') and has_table_privilege(r.r, c.oid, p.p)`);
  if (r.length) throw new Error(JSON.stringify(r));
});
await ok("opportunity_pickups: anon nada; authenticated SELECT/DELETE + INSERT/UPDATE só nas colunas previstas", async () => {
  const t = await q(`select r.r, p.p from unnest(array['anon','authenticated','service_role']) r(r) cross join unnest(array['SELECT','INSERT','UPDATE','DELETE','TRUNCATE','TRIGGER','REFERENCES']) p(p)
    where has_table_privilege(r.r, 'public.opportunity_pickups', p.p)`);
  const got = t.map((x) => `${x.r}:${x.p}`).sort().join(",");
  if (got !== "authenticated:DELETE,authenticated:SELECT") throw new Error(got);
  const cols = await q(`select column_name c, privilege_type p from information_schema.column_privileges where table_schema='public' and table_name='opportunity_pickups' and grantee='authenticated' and privilege_type in ('INSERT','UPDATE') order by 1,2`);
  return cols.map((x) => `${x.c}:${x.p}`).join(",") === "opportunity_id:INSERT,pickup_address:INSERT,pickup_address:UPDATE";
});
await ok("courier_profiles.served_neighborhoods: authenticated grava (INSERT/UPDATE de coluna)", async () => {
  const r = await one(`select has_column_privilege('authenticated','public.courier_profiles','served_neighborhoods','UPDATE') u, has_column_privilege('authenticated','public.courier_profiles','served_neighborhoods','INSERT') i, has_column_privilege('anon','public.courier_profiles','served_neighborhoods','SELECT') a`);
  return r.u && r.i && !r.a;
});
await ok("nenhum endereço residencial de motoboy existe no schema (courier_profiles/courier_private)", async () => {
  const r = await q(`select table_name||'.'||column_name c from information_schema.columns where table_schema='public' and table_name in ('courier_profiles','courier_private','profiles')
    and column_name ~* '(street|rua|endereco|address|postal|cep|complement|lat|lng)'`);
  if (r.length) throw new Error(r.map((x) => x.c).join(",")); return true;
});
await ok("índices: centroides por (lat,lng) e PK (UF, cidade, bairro)", async () => (await q(`select indexname from pg_indexes where schemaname='private' and tablename='neighborhood_centroids'`)).length >= 2);

// ---------------------------------------------------------------- Dados sintéticos
console.log("\n== Dados sintéticos");
const KM_PER_DEG = 6371.0088 * Math.PI / 180; // 111,195 km por grau de latitude (mesma esfera da função)
const O = { lat: -23.5, lng: -46.6 };
const north = (km) => O.lat + km / KM_PER_DEG;
await svc();
const centroid = (st, city, nb, lat, lng) => q(`select private.upsert_neighborhood_centroid($1,$2,$3,$4,$5,'manual_admin','teste sintético')`, [st, city, nb, lat, lng]);
await ok("service_role importa centroides sintéticos pela função", async () => {
  await centroid("SP", "São Paulo", "Bairro Loja", O.lat, O.lng);
  await centroid("SP", "São Paulo", "Bairro Perto", north(5), O.lng);
  await centroid("SP", "São Paulo", "Bairro Longe", north(10), O.lng);
  await centroid("SP", "Cidade Norte", "Bairro 29,9", north(29.9), O.lng);
  await centroid("SP", "Cidade Norte Dois", "Bairro 30,1", north(30.1), O.lng);
  await centroid("sp", "  São Paulo ", "Bairro Perto", north(5), O.lng); // idempotente (mesma chave normalizada)
  await su(); return (await one(`select count(*)::int n from private.neighborhood_centroids`)).n === 5;
});
await denied("coordenada fora do Brasil é rejeitada", async () => { await svc(); await centroid("SP", "X", "Y", 40.7, -74.0); }, /check/);
await denied("coordenada (0,0) é rejeitada", async () => { await svc(); await centroid("SP", "X", "Z", 0, 0); }, /check/);
await denied("authenticated não importa centroides", async () => { await su(); await q(`select set_config('request.jwt.claim.sub', '', false)`); await db.exec("set role authenticated"); await centroid("SP", "X", "W", -23, -46); }, /permission denied/);

await su();
const A = {}, P = {};
let n = 0;
const user = async (k, role) => { A[k] = `b0000000-0000-4000-8000-${String(++n).padStart(12, "0")}`; await su();
  await q(`insert into auth.users (id, raw_user_meta_data) values ($1,$2)`, [A[k], { role, full_name: `Pessoa ${k}`, phone: `119${String(n).padStart(8, "0")}` }]);
  P[k] = (await one(`select id from profiles where auth_user_id=$1`, [A[k]])).id; };
for (const k of ["m0", "mNear", "m299", "m301", "mNoCoord", "mFarNoCoord", "mUnavail", "mSusp"]) await user(k, "motoboy");
for (const k of ["lA", "lB", "lC", "lD", "lE", "lF", "lG", "lH", "lI"]) await user(k, "lojista");
const courier = async (k, city, nb, available = true) => { await as(A[k]);
  await q(`insert into courier_profiles (user_id, display_name, state, city, neighborhood, is_available, show_whatsapp) values ($1,$2,'SP',$3,$4,$5,true)`, [P[k], `Moto ${k}`, city, nb, available]);
  await q(`insert into courier_private (user_id, birth_date) values ($1, '1995-01-01')`, [P[k]]); };
await courier("m0", "São Paulo", "Bairro Loja");
await courier("mNear", "São Paulo", "Bairro Perto");
await courier("m299", "Cidade Norte", "Bairro 29,9");
await courier("m301", "Cidade Norte Dois", "Bairro 30,1");
await courier("mNoCoord", "São Paulo", "Bairro Sem Coordenada");
await courier("mFarNoCoord", "Outra Cidade", "Centro");
await courier("mUnavail", "São Paulo", "Bairro Perto", false);
await courier("mSusp", "São Paulo", "Bairro Perto");
await su(); await q(`update profiles set status='suspenso' where id=$1`, [P.mSusp]);

const S = {};
const store = async (k, owner, name, nb) => { await as(A[owner]); S[k] = (await one(`insert into stores (owner_id, name, state, city, neighborhood) values ($1,$2,'SP','São Paulo',$3) returning id`, [P[owner], name, nb])).id; };
await store("A", "lA", "Loja Anual Origem", "Bairro Loja");
await store("B", "lB", "Loja Mensal Perto", "Bairro Perto");
await store("C", "lC", "Loja Anual Longe", "Bairro Longe");
await store("D", "lD", "Loja Mensal Sem Coordenada", "Bairro Sem Coordenada");
await store("E", "lE", "Loja Anual Vencida", "Bairro Perto");
await store("F", "lF", "Loja Anual Inadimplente", "Bairro Perto");
await store("G", "lG", "Loja Mensal Sem Oportunidade", "Bairro Loja");
await store("H", "lH", "Loja Sem Assinatura", "Bairro Loja");
await store("I", "lI", "Loja Mensal Longe", "Bairro Longe");
await as(A.lA); await q(`insert into store_private (store_id, street, street_number, complement, postal_code, phone) values ($1,'Rua Comercial Sintética','100','Loja 2','01001000','1133334444')`, [S.A]);

let evt = 0;
const activate = async (owner, storeKey, plan, status = "ativa", end = "now() + interval '30 days'") => {
  await svc();
  const sub = (await one(`select private.begin_checkout($1,$2,$3,'prov',$4) r`, [P[owner], S[storeKey], plan, `key-geo-${storeKey}-${plan}`])).r.subscription_id;
  const e = (await one(`select event_pk from private.record_provider_event('prov', $1, 'x', now(), '{}')`, [`geo_evt_${++evt}`])).event_pk;
  const r = (await one(`select private.apply_subscription_state($1,$2,'ativa', now() - interval '40 days', ${end}) r`, [sub, e])).r;
  if (status !== "ativa") { const e2 = (await one(`select event_pk from private.record_provider_event('prov', $1, 'x', now() + interval '1 second', '{}')`, [`geo_evt_${++evt}`])).event_pk;
    await q(`select private.apply_subscription_state($1,$2,$3)`, [sub, e2, status]); }
  return r;
};
await ok("assinaturas sintéticas (anual, mensal, vencida, inadimplente) pelo fluxo de eventos", async () => {
  for (const [o, s, p] of [["lA", "A", "anual"], ["lB", "B", "mensal"], ["lC", "C", "anual"], ["lD", "D", "mensal"], ["lG", "G", "mensal"], ["lI", "I", "mensal"], ["lF", "F", "anual"]]) await activate(o, s, p);
  await activate("lE", "E", "anual", "ativa", "now() - interval '1 day'"); // período terminou: vencida
  return true;
});
const open = async (owner, k) => { await as(A[owner]); return (await one(`insert into opportunities (store_id,state,city,neighborhood,modality,shift,remuneration) values ($1,'SP','São Paulo','Bairro Loja','fixo','Noite','R$ 100') returning id`, [S[k]])).id; };
const O1 = {};
await ok("oportunidades abertas nas lojas com acesso pago", async () => {
  for (const [o, k] of [["lA", "A"], ["lB", "B"], ["lC", "C"], ["lD", "D"], ["lI", "I"], ["lF", "F"]]) O1[k] = await open(o, k);
  O1.A2 = await open("lA", "A"); return true;
});
await denied("loja vencida não publica (sem acesso pago)", () => open("lE", "E"), /row-level security/);
await su(); { const sub = (await one(`select id from subscriptions where store_id=$1`, [S.F])).id;
  const e = (await one(`select event_pk from private.record_provider_event('prov', 'geo_evt_inad', 'x', now() + interval '2 seconds', '{}')`)).event_pk;
  await q(`select private.apply_subscription_state($1,$2,'inadimplente')`, [sub, e]); }
const paid = async (k) => { await su(); return (await one(`select private.store_has_paid_access($1) v`, [S[k]])).v; };
await ok("estado das assinaturas: A,B,C,D,G,I pagas; E vencida, F inadimplente, H sem assinatura", async () =>
  (await paid("A")) && (await paid("B")) && (await paid("C")) && (await paid("D")) && (await paid("G")) && (await paid("I")) && !(await paid("E")) && !(await paid("F")) && !(await paid("H")));
await as(A.lA); await q(`select set_config('app.opportunity_transition','on',false)`); await q(`select close_opportunity($1)`, [O1.A2]).catch(() => {}); await q(`select set_config('app.opportunity_transition','',false)`);

// ---------------------------------------------------------------- Busca do lojista (raio)
console.log("\n== Busca do lojista: motoboys em até 30 km");
const nearby = async (who, storeKey, radius = 30) => { await as(A[who]); return q(`select * from search_couriers_nearby($1, $2)`, [S[storeKey], radius]); };
let rows;
await ok("29,9 km dentro do raio; 30,1 km fora", async () => {
  rows = await nearby("lA", "A");
  const names = rows.map((r) => r.display_name);
  const d299 = rows.find((r) => r.display_name === "Moto m299")?.distance_km;
  if (!names.includes("Moto m299") || names.includes("Moto m301")) throw new Error(names.join(","));
  return Number(d299) === 29.9;
});
await ok("ordem por distância crescente; sem coordenada (mesma cidade) por último, sem distância e sem posição", async () => {
  const order = rows.map((r) => `${r.display_name}:${r.distance_km ?? "-"}`).join(" ");
  const last = rows.at(-1);
  if (order !== "Moto m0:0.0 Moto mNear:5.0 Moto m299:29.9 Moto mNoCoord:-") throw new Error(order);
  return last.lat === null && last.lng === null && last.distance_km === null;
});
await ok("indisponível, conta suspensa e motoboy sem coordenada de outra cidade ficam fora", async () => !rows.some((r) => ["Moto mUnavail", "Moto mSusp", "Moto mFarNoCoord"].includes(r.display_name)));
await ok("posição do motoboy = centroide do bairro; origem = centroide do bairro da loja", async () => {
  const r = rows.find((x) => x.display_name === "Moto mNear");
  return Math.abs(r.lat - north(5)) < 1e-9 && r.lng === O.lng && r.origin_precision === "bairro" && r.origin_lat === O.lat;
});
await ok("saída sem dado residencial ou privado (nem data de nascimento, nem telefone, nem rua)", async () => {
  const cols = Object.keys(rows[0]).sort().join(",");
  return cols === "age,availability_changed_at,display_name,distance_km,has_phone,has_whatsapp,is_available,lat,lng,neighborhood,origin_lat,origin_lng,origin_precision,photo_path,served_neighborhoods,skills,state,city,user_id".split(",").sort().join(",");
});
await ok("raio pedido acima de 30 km é limitado a 30 (30,1 km continua fora)", async () => !(await nearby("lA", "A", 500)).some((r) => r.display_name === "Moto m301"));
await denied("lojista de OUTRA conta não busca a partir da loja alheia", () => nearby("lB", "A"), /Assinatura ativa necessária/);
await denied("lojista sem assinatura não busca", () => nearby("lH", "H"), /Assinatura ativa necessária/);
await denied("lojista com assinatura vencida não busca", () => nearby("lE", "E"), /Assinatura ativa necessária/);
await denied("motoboy não usa a busca do lojista", async () => { await as(A.m0); await q(`select * from search_couriers_nearby($1)`, [S.A]); }, /Assinatura ativa necessária/);
await denied("anon não executa a busca", async () => { await anon(); await q(`select * from search_couriers_nearby($1)`, [S.A]); }, /permission denied/);
await ok("loja sem coordenada (bairro sem centroide): só motoboys da mesma cidade, sem distância", async () => {
  const r = await nearby("lD", "D");
  return r.length > 0 && r.every((x) => x.distance_km === null && x.city === "São Paulo") && !r.some((x) => x.display_name === "Moto m299");
});

// ---------------------------------------------------------------- Bairros atendidos
console.log("\n== Bairros atendidos");
await ok("motoboy grava os próprios bairros atendidos", async () => { await as(A.mNear); await q(`update courier_profiles set served_neighborhoods = array['Bairro Perto','Bairro Loja'] where user_id=$1`, [P.mNear]); return true; });
await denied("mais de 20 bairros é rejeitado", async () => { await as(A.mNear); await q(`update courier_profiles set served_neighborhoods = $2 where user_id=$1`, [P.mNear, Array.from({ length: 21 }, (_, i) => `Bairro ${i}`)]); }, /courier_served_neighborhoods_valid/);
await denied("nome de bairro vazio é rejeitado", async () => { await as(A.mNear); await q(`update courier_profiles set served_neighborhoods = array[' '] where user_id=$1`, [P.mNear]); }, /courier_served_neighborhoods_valid/);
await ok("CHECK da coluna nova não quebra escrita do servidor: service_role executa a validação", async () => {
  await su(); return (await one(`select has_function_privilege('service_role', 'private.valid_neighborhood_list(text[])', 'execute') e`)).e;
});
await ok("escrita em courier_profiles por papel com DML (ex.: servidor sem a migration 12) continua funcionando", async () => {
  await su();
  try {
    await db.exec(`begin; grant select (user_id, is_available), update (is_available, served_neighborhoods) on public.courier_profiles to service_role; set local role service_role;
      update public.courier_profiles set is_available = is_available, served_neighborhoods = array['Bairro Teste'] where user_id = '${P.mNear}';`);
    return true;
  } finally { await db.exec("rollback"); }
});
await ok("motoboy não altera bairros de OUTRO motoboy (RLS: 0 linhas)", async () => { await as(A.m0); const r = await db.query(`update courier_profiles set served_neighborhoods = array['X1'] where user_id=$1`, [P.mNear]); return r.affectedRows === 0; });
await ok("lojista vê os bairros atendidos pela busca paga", async () => (await nearby("lA", "A")).find((r) => r.display_name === "Moto mNear").served_neighborhoods.join("|") === "Bairro Perto|Bairro Loja");

// ---------------------------------------------------------------- Busca do motoboy (ranking)
console.log("\n== Busca do motoboy: filtros, selo e ranking");
const ranked = async (who, extra = {}) => { await as(A[who]);
  return q(`select * from search_stores_ranked('SP', $1, $2, $3, false, 24, 0)`, [extra.city ?? "sao paulo", extra.nbs ?? null, extra.onlyOpen ?? true]); };
await ok("busca de lojas: colunas exatas (sem endereço, telefone, CNPJ nem dados do dono); origem = bairro do próprio motoboy", async () => {
  const r = await ranked("m0");
  const cols = Object.keys(r[0]).sort().join(",");
  const want = "city,description,distance_km,id,is_annual,is_searching,lat,lng,logo_path,name,neighborhood,open_opportunities,origin_lat,origin_lng,show_phone,show_whatsapp,state,total_count".split(",").sort().join(",");
  if (cols !== want) throw new Error(cols);
  const l = await ranked("lB");
  return r.every((x) => x.origin_lat === O.lat && x.origin_lng === O.lng) && l.every((x) => x.origin_lat === null && x.origin_lng === null);
});
await ok("anuais antes das mensais; distância crescente em cada grupo; sem coordenada por último", async () => {
  const r = await ranked("m0");
  const got = r.map((x) => `${x.name}:${x.is_annual ? "A" : "M"}:${x.distance_km ?? "-"}`).join(" | ");
  const exp = "Loja Anual Origem:A:0.0 | Loja Anual Longe:A:10.0 | Loja Mensal Perto:M:5.0 | Loja Mensal Longe:M:10.0 | Loja Mensal Sem Coordenada:M:-";
  if (got !== exp) throw new Error(got); return true;
});
await ok("selo: só anual ativa; vencida, inadimplente e sem assinatura não aparecem (sem selo e sem prioridade)", async () => {
  const r = await ranked("m0", { onlyOpen: false });
  const names = r.map((x) => x.name);
  return r.filter((x) => x.is_annual).map((x) => x.name).sort().join(",") === "Loja Anual Longe,Loja Anual Origem"
    && !names.some((nm) => /Vencida|Inadimplente|Sem Assinatura/.test(nm));
});
await ok("só lojas com oportunidade aberta; opção inclui as demais (pagas)", async () => {
  const a = (await ranked("m0")).map((x) => x.name), b = (await ranked("m0", { onlyOpen: false })).map((x) => x.name);
  return !a.includes("Loja Mensal Sem Oportunidade") && b.includes("Loja Mensal Sem Oportunidade");
});
await ok("vários bairros, sem acento/caixa, aplicados no servidor", async () => {
  const r = await ranked("m0", { nbs: ["bairro PERTO", "Bairro Lônge"] });
  return r.map((x) => x.name).join(",") === "Loja Anual Longe,Loja Mensal Perto,Loja Mensal Longe" && r.every((x) => Number(x.total_count) === 3);
});
await ok("cidade sem acento encontra 'São Paulo'; cidade inexistente → vazio", async () => (await ranked("m0", { city: "SÃO PAULO" })).length === 5 && (await ranked("m0", { city: "Cidade Inexistente" })).length === 0);
await denied("mais de 10 bairros é recusado", () => ranked("m0", { nbs: Array.from({ length: 11 }, (_, i) => `B${i}`) }), /máximo 10 bairros/);
await ok("loja sem coordenada: sem posição (lat/lng nulos) e sem distância", async () => { const x = (await ranked("m0")).find((r) => r.name === "Loja Mensal Sem Coordenada"); return x.lat === null && x.lng === null && x.distance_km === null; });
await ok("lojista (não motoboy) vê o ranking sem distância (não há bairro de origem)", async () => (await ranked("lB")).every((x) => x.distance_km === null));
await ok("motoboy sem coordenada no bairro: ranking por plano e nome, sem distância", async () => { const r = await ranked("mNoCoord"); return r.every((x) => x.distance_km === null) && r[0].is_annual && r[1].is_annual && !r[2].is_annual; });
await denied("anon não executa a busca de lojas", async () => { await anon(); await q(`select * from search_stores_ranked('SP','São Paulo')`); }, /permission denied/);
await denied("conta suspensa não executa a busca", async () => { await as(A.mSusp); await q(`select * from search_stores_ranked('SP','São Paulo')`); }, /Sessão inválida/);
await ok("busca de lojas ignora o endereço geocodificado: posição E distância pelo centroide do bairro (sem triangulação)", async () => {
  await svc(); const fp = (await q(`select store_id, address_fingerprint from private.stores_pending_geocode(50)`)).find((r) => r.store_id === S.A)?.address_fingerprint;
  await q(`select private.set_store_geocode($1, $2, $3, 'manual_admin', $4)`, [S.A, north(1), O.lng, fp]);
  const x = (await ranked("m0")).find((r) => r.name === "Loja Anual Origem");
  // Com o endereço a 1 km do centroide, a distância continua 0,0 (centroide a centroide).
  return x.lat === O.lat && x.lng === O.lng && Number(x.distance_km) === 0;
});
await ok("triangulação: de outro bairro, a distância é até o CENTROIDE da loja, não até o endereço", async () => {
  const x = (await ranked("mNear")).find((r) => r.name === "Loja Anual Origem"); // mNear a 5 km ao norte do centroide
  return Number(x.distance_km) === 5.0; // até o endereço (1 km ao norte) seriam 4,0
});

// ---------------------------------------------------------------- Geocodificação comercial
console.log("\n== Coordenada do endereço comercial");
await ok("origem da busca do lojista passa a ser o endereço geocodificado", async () => { const r = await nearby("lA", "A"); return r[0].origin_precision === "endereco" && Number(r.find((x) => x.display_name === "Moto m0").distance_km) === 1.0; });
await denied("geocodificação com impressão digital antiga é recusada", async () => { await svc(); await q(`select private.set_store_geocode($1, -23.4, -46.6, 'manual_admin', $2)`, [S.A, "0".repeat(32)]); }, /mudou/);
await denied("authenticated não grava geocodificação", async () => { await as(A.lA); await q(`select private.set_store_geocode($1, -23.4, -46.6, 'manual_admin', $2)`, [S.A, "0".repeat(32)]); }, /permission denied/);
await ok("mudar o endereço descarta a coordenada e a loja volta à fila do worker", async () => {
  await as(A.lA); await q(`update store_private set street_number='101' where store_id=$1`, [S.A]);
  await su(); const g = await q(`select 1 from private.store_geo where store_id=$1`, [S.A]);
  await svc(); const pend = await q(`select store_id from private.stores_pending_geocode(10)`);
  return g.length === 0 && pend.some((p) => p.store_id === S.A);
});
await ok("loja oculta (sem assinatura) não entra na fila de geocodificação", async () => { await as(A.lH); await q(`insert into store_private (store_id, street, street_number) values ($1,'Rua X','1')`, [S.H]); await svc(); return !(await q(`select store_id from private.stores_pending_geocode(10)`)).some((p) => p.store_id === S.H); });
await denied("authenticated não lê a fila de geocodificação", async () => { await as(A.lA); await q(`select * from private.stores_pending_geocode(10)`); }, /permission denied/);
await denied("authenticated não lê centroides diretamente", async () => { await as(A.m0); await q(`select * from private.neighborhood_centroids`); }, /permission denied/);

// ---------------------------------------------------------------- Endereço na oportunidade
console.log("\n== Endereço completo na oportunidade pública");
const addr = async (who, opp) => { await as(A[who]); return one(`select * from get_opportunity_address($1)`, [opp]); };
await ok("dono grava o endereço de retirada (oportunidade aberta, acesso pago)", async () => { await as(A.lA); await q(`insert into opportunity_pickups (opportunity_id, pickup_address) values ($1,'Rua de Retirada, 50 - fundos')`, [O1.A]); return true; });
await ok("QUALQUER motoboy vê rua, número, complemento, CEP e retirada ao abrir a oportunidade (sem interesse/contato)", async () => {
  const r = await addr("m299", O1.A);
  return r.street === "Rua Comercial Sintética" && r.street_number === "101" && r.complement === "Loja 2" && r.postal_code === "01001000" && r.pickup_address === "Rua de Retirada, 50 - fundos" && r.city === "São Paulo";
});
await ok("o endereço não traz telefone, WhatsApp nem CNPJ", async () => Object.keys(await addr("m0", O1.A)).sort().join(",") === "city,complement,neighborhood,opportunity_id,pickup_address,postal_code,state,store_id,store_name,street,street_number");
await ok("oportunidade sem retirada: endereço comercial com retirada nula", async () => (await addr("m0", O1.B)).pickup_address === null);
await denied("motoboy: oportunidade encerrada → indisponível", () => addr("m0", O1.A2), /indisponível/);
await denied("motoboy: loja inadimplente (oculta) → indisponível", () => addr("m0", O1.F), /indisponível/);
await denied("lojista de OUTRA conta não lê o endereço", () => addr("lB", O1.A), /indisponível/);
await denied("oportunidade inexistente → mesmo erro (não revela existência)", () => addr("m0", "00000000-0000-4000-8000-000000000000"), /indisponível/);
await denied("anon não executa", async () => { await anon(); await q(`select * from get_opportunity_address($1)`, [O1.A]); }, /permission denied/);
await ok("dono lê o próprio endereço mesmo com a oportunidade encerrada", async () => (await addr("lA", O1.A2)).street === "Rua Comercial Sintética");
await ok("motoboy não lê opportunity_pickups diretamente (RLS: 0 linhas)", async () => { await as(A.m0); return (await q(`select * from opportunity_pickups`)).length === 0; });
await ok("lojista de outra conta não lê retiradas alheias (0 linhas)", async () => { await as(A.lB); return (await q(`select * from opportunity_pickups`)).length === 0; });
await denied("lojista de outra conta não grava retirada em oportunidade alheia", async () => { await as(A.lB); await q(`insert into opportunity_pickups (opportunity_id, pickup_address) values ($1,'Rua Invasora, 1')`, [O1.A2]); }, /row-level security/);
await denied("dono não grava retirada em oportunidade encerrada", async () => { await as(A.lA); await q(`insert into opportunity_pickups (opportunity_id, pickup_address) values ($1,'Rua Tarde, 1')`, [O1.A2]); }, /row-level security/);
await denied("retirada muito curta é rejeitada", async () => { await as(A.lB); await q(`insert into opportunity_pickups (opportunity_id, pickup_address) values ($1,'R1')`, [O1.B]); }, /check/);
await denied("anon não lê opportunity_pickups", async () => { await anon(); await q(`select * from opportunity_pickups`); }, /permission denied/);

// ---------------------------------------------------------------- LGPD
console.log("\n== Anonimização da loja");
await ok("anonimizar a loja remove coordenada comercial e endereços de retirada", async () => {
  await svc(); const fp = (await q(`select store_id, address_fingerprint from private.stores_pending_geocode(50)`)).find((r) => r.store_id === S.A)?.address_fingerprint;
  await q(`select private.set_store_geocode($1, $2, $3, 'manual_admin', $4)`, [S.A, north(1), O.lng, fp]);
  await su();
  const before = (await q(`select 1 from private.store_geo where store_id=$1`, [S.A])).length === 1
    && (await q(`select 1 from opportunity_pickups where opportunity_id = any($1)`, [[O1.A, O1.A2]])).length > 0;
  // anonymize_store recusa loja com assinatura vigente: encerra a assinatura sintética antes.
  const sub = (await one(`select id from subscriptions where store_id=$1`, [S.A])).id;
  const e = (await one(`select event_pk from private.record_provider_event('prov', 'geo_evt_cancel_A', 'x', now() + interval '3 seconds', '{}')`)).event_pk;
  await q(`select private.apply_subscription_state($1,$2,'cancelada')`, [sub, e]);
  await svc(); await q(`select private.anonymize_store($1)`, [S.A]);
  await su();
  const g = await q(`select 1 from private.store_geo where store_id=$1`, [S.A]);
  const p = await q(`select 1 from opportunity_pickups where opportunity_id = any($1)`, [[O1.A, O1.A2]]);
  return before && g.length === 0 && p.length === 0;
});

// ---------------------------------------------------------------- Rollback
const DOWN = path.join(path.dirname(geoFile), "rollback", "20261217000100_geo_ranking.down.sql");
const DISABLE = DOWN.replace(".down.sql", ".disable.sql"), ENABLE = DOWN.replace(".down.sql", ".enable.sql");
if (fs.existsSync(DISABLE) && fs.existsSync(ENABLE)) {
  console.log("\n== Desligar / religar sem perda de dados");
  // Dado de usuário para conferir a preservação (a loja A foi anonimizada acima; usa B).
  await as(A.lB); await q(`insert into opportunity_pickups (opportunity_id, pickup_address) values ($1,'Rua Retirada B, 5') on conflict do nothing`, [O1.B]);
  await as(A.mNear); await q(`update courier_profiles set served_neighborhoods = array['Bairro Perto'] where user_id=$1`, [P.mNear]);
  await su();
  await ok("desligar aplica sem erro", async () => { await db.exec(fs.readFileSync(DISABLE, "utf8")); return true; });
  await denied("desligado: RPC responde 'permission denied for function' (a aplicação trata como indisponível)", async () => { await as(A.m0); await q(`select * from search_stores_ranked('SP','São Paulo')`); }, /permission denied for function/);
  await denied("desligado: endereço da oportunidade também", async () => { await as(A.m0); await q(`select * from get_opportunity_address($1)`, [O1.B]); }, /permission denied for function/);
  await denied("desligado: lojista não lê retiradas", async () => { await as(A.lB); await q(`select * from opportunity_pickups`); }, /permission denied for table/);
  await ok("desligado: dados preservados (retirada e bairros atendidos)", async () => { await su();
    return (await q(`select 1 from opportunity_pickups where opportunity_id=$1`, [O1.B])).length === 1
      && (await one(`select served_neighborhoods s from courier_profiles where user_id=$1`, [P.mNear])).s.join() === "Bairro Perto"; });
  await ok("desligado: perfil do motoboy continua editável (disponibilidade)", async () => { await as(A.mNear); await q(`update courier_profiles set is_available = is_available where user_id=$1`, [P.mNear]); return true; });
  await ok("religar aplica sem erro e a busca volta", async () => { await su(); await db.exec(fs.readFileSync(ENABLE, "utf8")); await as(A.m0); return (await q(`select * from search_stores_ranked('SP','São Paulo')`)).length > 0; });
}
if (fs.existsSync(DOWN)) {
  console.log("\n== Rollback (supabase/proposals/rollback), com os dados sintéticos ainda no banco");
  await su();
  await ok("rollback aplica sem erro", async () => { await db.exec(fs.readFileSync(DOWN, "utf8")); return true; });
  await ok("rollback arquiva os dados dos usuários antes de remover (bairros atendidos, retiradas, coordenadas, centroides)", async () => {
    const t = (await q(`select c.relname from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='geo_rollback_archive' and c.relkind='r'`)).map((r) => r.relname);
    const get = (prefix) => t.find((x) => x.startsWith(prefix));
    const served = await q(`select * from geo_rollback_archive.${get("served_neighborhoods_")} where user_id=$1`, [P.mNear]);
    const pick = await q(`select * from geo_rollback_archive.${get("opportunity_pickups_")} where opportunity_id=$1`, [O1.B]);
    const cent = await q(`select count(*)::int n from geo_rollback_archive.${get("neighborhood_centroids_")}`);
    return t.length === 4 && served[0]?.served_neighborhoods.join() === "Bairro Perto" && pick[0]?.pickup_address === "Rua Retirada B, 5" && cent[0].n > 0;
  });
  await ok("arquivo inacessível para anon, authenticated e service_role (sem USAGE no schema)", async () =>
    (await q(`select r from unnest(array['anon','authenticated','service_role']) r where has_schema_privilege(r, 'geo_rollback_archive', 'usage')`)).length === 0);
  await ok("catálogo volta exatamente ao estado anterior à migration (tabelas, colunas, funções, gatilhos, políticas, restrições e privilégios)", async () => {
    const after = await catalog();
    if (after === catalogBefore) return true;
    const a = new Set(JSON.parse(catalogBefore).map((r) => r.k + " " + r.v)), b = new Set(JSON.parse(after).map((r) => r.k + " " + r.v));
    throw new Error([...[...a].filter((x) => !b.has(x)).map((x) => "-" + x), ...[...b].filter((x) => !a.has(x)).map((x) => "+" + x)].slice(0, 6).join(" | "));
  });
  await ok("dados existentes preservados (lojas, oportunidades e perfis sintéticos continuam lá)", async () =>
    Number((await one(`select (select count(*) from stores) + (select count(*) from opportunities) + (select count(*) from courier_profiles) n`)).n) > 10);
  await ok("rollback é idempotente (segunda execução não falha)", async () => { await db.exec(fs.readFileSync(DOWN, "utf8")); return true; });
} else console.log("\n(rollback não encontrado: " + DOWN + ")");

console.log(`\nRESULTADO: ${pass} passaram, ${fail} falharam`);
if (fail) console.log("Falhas: " + failures.join(" | "));
process.exit(fail ? 1 : 0);
