// =====================================================================
// 03B — T6 / T6b / T6c: cobrança sob CONCORRÊNCIA REAL (conexões Postgres
// simultâneas). Complementa a prova sequencial do PGlite.
//
// NÃO EXECUTAR sem autorização explícita (Etapa 03B.2). Alvo previsto: projeto
// separado DESENROLA-TESTE. Grava dados de teste PERMANENTES (ver manifesto):
// payment_provider_events e audit_logs são imutáveis por desenho.
//
// Uso (a URL nunca é impressa nem gravada):
//   DESENROLA_DB_URL=postgresql://...   pooler em modo SESSÃO (porta 5432) ou conexão direta
//   DESENROLA_T6_CONFIRM=<project_ref>  precisa aparecer na URL (trava contra alvo errado)
//   DESENROLA_T6_MANIFEST_DIR=<pasta>   opcional; padrão ./t6-runs
//   node supabase/tests/concurrency-t6.mjs [repeticoes=50] [repeticoes_T6=20]
//
// Cenários:
//   T6   ativação concorrente conta × loja do mesmo lojista: 1 aplica, 1 conflito, zero cobertura parcial
//   T6b  mesmo evento entregue 2× ao mesmo tempo (pagamento existente e assinatura)
//   T6c  primeiro evento de um pagamento inexistente entregue 2× ao mesmo tempo
//   +    intercalação forçada (A segura a transação; commit/rollback) e árbitro pela PK sem lock consultivo
// =====================================================================
import pg from "pg";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const URL_ = process.env.DESENROLA_DB_URL;
const CONFIRM = process.env.DESENROLA_T6_CONFIRM;
const REPS = Number(process.argv[2] ?? 50);
const REPS_T6 = Number(process.argv[3] ?? 20);
const MANIFEST_DIR = process.env.DESENROLA_T6_MANIFEST_DIR ?? "t6-runs";
if (!URL_ || !CONFIRM || !URL_.includes(CONFIRM)) {
  console.error("Defina DESENROLA_DB_URL e DESENROLA_T6_CONFIRM (ref do projeto contida na URL). Abortado.");
  process.exit(2);
}

const RUN = `${new Date().toISOString().slice(0, 10).replace(/-/g, "")}_${crypto.randomUUID().slice(0, 8)}`;
const TAG = `t6_${RUN}`;                                       // marca de TODOS os dados desta execução
const BARRIER = 7_006_000 + Math.floor(Math.random() * 1000);  // chave do lock-barreira
const mk = () => new pg.Client({ connectionString: URL_, ssl: { rejectUnauthorized: false }, application_name: TAG });
const ctl = mk(), A = mk(), B = mk();
let pass = 0, fail = 0;
const results = [];
const log = (ok, name, extra = "") => {
  if (ok) pass++; else fail++;
  results.push({ ok, name, extra });
  console.log(`  ${ok ? "✓" : "✗"} ${name}${extra ? " " + extra : ""}`);
};
const one = async (c, sql, p) => (await c.query(sql, p)).rows[0];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// Registro de tudo o que esta execução cria (para o manifesto).
const created = { auth_users: [], profiles: [], stores: [], subscriptions: [], payment_keys: [], events: [] };

async function waitUntil(fn, what, ms = 10_000) {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) { if (await fn()) return; await sleep(20); }
  throw new Error(`timeout esperando: ${what}`);
}
// Sessão "servidor": papel service_role dentro da transação (postgres é membro de service_role).
const asServer = (c) => c.query("begin; set local role service_role; set local lock_timeout = '15s'; set local statement_timeout = '30s'");

async function newEvent(iso) {
  const pk = (await one(ctl, `select event_pk from private.record_provider_event('t6', $1, 't6.test', $2::timestamptz, '{}'::jsonb)`,
    [`${TAG}_${crypto.randomUUID()}`, iso])).event_pk;
  created.events.push(pk);
  return pk;
}
async function newLojista(label) {
  const authId = crypto.randomUUID();
  await ctl.query(`insert into auth.users (id, aud, role, email, raw_user_meta_data, created_at, updated_at)
                   values ($1, 'authenticated', 'authenticated', $2, $3, now(), now())`,
    [authId, `${TAG}_${label}@example.invalid`, { role: "lojista", full_name: `Teste ${TAG} ${label}`, phone: "11900000000" }]);
  const profileId = (await one(ctl, "select id from public.profiles where auth_user_id=$1", [authId])).id;
  created.auth_users.push(authId); created.profiles.push(profileId);
  return profileId;
}
async function newStore(owner, label) {
  const id = (await one(ctl, `insert into public.stores (owner_id, name, state, city, neighborhood)
                              values ($1, $2, 'SP', 'São Paulo', 'Teste T6') returning id`, [owner, `Loja ${TAG} ${label}`])).id;
  created.stores.push(id);
  return id;
}
async function checkout(owner, store, key) {
  const id = (await one(ctl, `select (private.begin_checkout($1, $2, 'mensal', 't6', $3))->>'subscription_id' s`,
    [owner, store, `${TAG}_${key}`])).s;
  created.subscriptions.push(id);
  return id;
}

// A e B entram juntos (barreira) e executam cada um o seu comando; devolve [resA, resB].
async function race(jobA, jobB) {
  await ctl.query("select pg_advisory_lock($1)", [BARRIER]);
  const run = async (c, [sql, params]) => {
    try {
      await asServer(c);
      await c.query("select pg_advisory_xact_lock_shared($1)", [BARRIER]);
      const r = (await c.query(sql, params)).rows[0].r;
      await c.query("commit");
      return { r };
    } catch (e) { await c.query("rollback").catch(() => {}); return { err: `${e.code} ${e.message}` }; }
  };
  const pa = run(A, jobA), pb = run(B, jobB);
  try {
    await waitUntil(async () => (await one(ctl,
      `select count(*)::int n from pg_locks where locktype='advisory' and objid=$1 and not granted`, [BARRIER])).n === 2, "A e B na barreira");
  } finally { await ctl.query("select pg_advisory_unlock($1)", [BARRIER]); }
  return Promise.all([pa, pb]);
}
const same = (sql, params) => race([sql, params], [sql, params]);
const isWaiting = async (pid) => (await one(ctl, `select wait_event_type from pg_stat_activity where pid=$1`, [pid]))?.wait_event_type === "Lock";

async function main() {
  await Promise.all([ctl.connect(), A.connect(), B.connect()]);
  const pidB = (await one(B, "select pg_backend_pid() p")).p;
  console.log(`T6/T6b/T6c — execução ${RUN} (marca ${TAG}); ${REPS} repetições (T6b/T6c), ${REPS_T6} (T6)`);
  const base = Date.parse("2026-12-08T00:00:00Z");
  const at = (i) => new Date(base + i * 60_000).toISOString();

  // ---------- T6: ativação concorrente conta × loja (mesmo lojista, 2 lojas)
  console.log("\n== T6 ativação concorrente: assinatura por conta × assinatura por loja");
  let ok = 0; const errs = [];
  for (let i = 0; i < REPS_T6; i++) {
    const owner = await newLojista(`t6_${i}`);
    const s1 = await newStore(owner, `${i}a`); await newStore(owner, `${i}b`);
    const acc = await checkout(owner, null, `acc_${i}`), st = await checkout(owner, s1, `st_${i}`);
    const eA = await newEvent(at(i * 2)), eB = await newEvent(at(i * 2));
    const q = `select private.apply_subscription_state($1,$2,'ativa', now() - interval '1 day', now() + interval '30 days') r`;
    const [ra, rb] = await race([q, [acc, eA]], [q, [st, eB]]);
    const cov = await one(ctl, `select count(*) filter (where subscription_id=$1)::int acc, count(*) filter (where subscription_id=$2)::int st
                                from public.store_billing_coverage where subscription_id in ($1,$2)`, [acc, st]);
    const nr = await one(ctl, `select count(*) filter (where needs_review)::int n from public.subscriptions where id in ($1,$2)`, [acc, st]);
    const conf = await one(ctl, `select count(*)::int n from public.subscription_conflicts where subscription_id in ($1,$2)`, [acc, st]);
    const accWon = ra.r === "aplicado" && rb.r === "conflito", stWon = rb.r === "aplicado" && ra.r === "conflito";
    const coverageOk = (accWon && cov.acc === 2 && cov.st === 0) || (stWon && cov.st === 1 && cov.acc === 0);
    if ((accWon || stWon) && coverageOk && nr.n === 1 && conf.n >= 1) ok++;
    else errs.push({ i, ra, rb, cov, nr: nr.n, conf: conf.n });
  }
  log(ok === REPS_T6, `T6: ${ok}/${REPS_T6} com 1 aplicado + 1 conflito, cobertura integral do vencedor e zero do perdedor`, errs.length ? JSON.stringify(errs.slice(0, 3)) : "");

  // Fixture para T6b/T6c: um lojista, assinatura por conta pendente.
  const owner = await newLojista("billing");
  const subId = await checkout(owner, null, "billing");

  // ---------- T6b (pagamento existente): mesmo evento 'confirmado' entregue 2× ao mesmo tempo
  console.log("\n== T6b pagamento existente: mesmo evento entregue simultaneamente");
  ok = 0; errs.length = 0;
  for (let i = 0; i < REPS; i++) {
    const pid = `${TAG}_pay_${i}`; created.payment_keys.push(pid);
    await ctl.query("set role service_role");
    await one(ctl, `select private.apply_payment_state($1,$2,$3,59.99,'pendente') r`, [await newEvent(at(100 + 2 * i)), subId, pid]);
    await ctl.query("reset role");
    const ev = await newEvent(at(100 + 2 * i + 1));
    const res = await same(`select private.apply_payment_state($1,$2,$3,59.99,'confirmado', now()) r`, [ev, subId, pid]);
    const rs = res.map((x) => x.r ?? x.err).sort();
    const apps = await one(ctl, `select count(*)::int n, min(result) r from public.provider_event_applications where event_id=$1 and entity_type='payment' and entity_key=$2`, [ev, pid]);
    const pay = await one(ctl, `select count(*)::int n, min(status::text) s from public.payments where provider='t6' and provider_payment_id=$1`, [pid]);
    if (rs.join() === "aplicado,ignorado_repetido" && apps.n === 1 && apps.r === "aplicado" && pay.n === 1 && pay.s === "confirmado") ok++;
    else errs.push({ i, rs, apps, pay });
  }
  log(ok === REPS, `T6b pagamento: ${ok}/${REPS} com exatamente 1 aplicado + 1 ignorado_repetido, 1 aplicação, estado final 'confirmado'`, errs.length ? JSON.stringify(errs.slice(0, 3)) : "");

  // ---------- T6c: PRIMEIRO evento de um pagamento inexistente entregue 2× ao mesmo tempo
  console.log("\n== T6c primeiro evento de pagamento inexistente, simultâneo");
  ok = 0; errs.length = 0;
  for (let i = 0; i < REPS; i++) {
    const pid = `${TAG}_new_${i}`; created.payment_keys.push(pid);
    const ev = await newEvent(at(1000 + i));
    const res = await same(`select private.apply_payment_state($1,$2,$3,59.99,'pendente') r`, [ev, subId, pid]);
    const rs = res.map((x) => x.r ?? x.err).sort();
    const pay = await one(ctl, `select count(*)::int n from public.payments where provider='t6' and provider_payment_id=$1`, [pid]);
    const apps = await one(ctl, `select count(*)::int n from public.provider_event_applications where event_id=$1 and entity_type='payment' and entity_key=$2`, [ev, pid]);
    if (rs.join() === "aplicado,ignorado_repetido" && pay.n === 1 && apps.n === 1) ok++;
    else errs.push({ i, rs, pay, apps });
  }
  log(ok === REPS, `T6c: ${ok}/${REPS} sem erro de unicidade, 1 pagamento, 1 aplicação`, errs.length ? JSON.stringify(errs.slice(0, 3)) : "");

  // ---------- T6b (assinatura): mesmo evento entregue 2× ao mesmo tempo
  console.log("\n== T6b assinatura: mesmo evento entregue simultaneamente");
  ok = 0; errs.length = 0;
  for (let i = 0; i < REPS; i++) {
    const ev = await newEvent(at(2000 + i));
    const res = await same(`select private.apply_subscription_state($1,$2,'ativa', now() - interval '1 day', now() + interval '30 days') r`, [subId, ev]);
    const rs = res.map((x) => x.r ?? x.err).sort();
    const apps = await one(ctl, `select count(*)::int n from public.provider_event_applications where event_id=$1 and entity_type='subscription'`, [ev]);
    if (rs.join() === "aplicado,ignorado_repetido" && apps.n === 1) ok++;
    else errs.push({ i, rs, apps });
  }
  log(ok === REPS, `T6b assinatura: ${ok}/${REPS} com exatamente 1 aplicado + 1 ignorado_repetido`, errs.length ? JSON.stringify(errs.slice(0, 3)) : "");

  // ---------- Intercalação forçada: B espera A; A confirma → B ignora; A desfaz → B aplica
  console.log("\n== Intercalação forçada (A segura a transação aberta)");
  for (const outcome of ["commit", "rollback"]) {
    const pid = `${TAG}_forced_${outcome}`; created.payment_keys.push(pid);
    const ev = await newEvent(at(3000 + (outcome === "commit" ? 0 : 1)));
    await asServer(A);
    const ra = (await one(A, `select private.apply_payment_state($1,$2,$3,59.99,'pendente') r`, [ev, subId, pid])).r;
    await asServer(B);
    const pB = B.query(`select private.apply_payment_state($1,$2,$3,59.99,'pendente') r`, [ev, subId, pid]);
    await waitUntil(() => isWaiting(pidB), "B bloqueado esperando A");
    await A.query(outcome);
    const rb = (await pB).rows[0].r; await B.query("commit");
    const apps = await one(ctl, `select count(*)::int n from public.provider_event_applications where event_id=$1 and entity_type='payment' and entity_key=$2`, [ev, pid]);
    const expectB = outcome === "commit" ? "ignorado_repetido" : "aplicado";
    log(ra === "aplicado" && rb === expectB && apps.n === 1, `A ${outcome} → B '${rb}' (esperado '${expectB}'), 1 aplicação`);
  }

  // ---------- Árbitro = PK (sem o lock consultivo): claim direto em duas conexões
  console.log("\n== Reivindicação pela PK sem lock consultivo");
  for (const outcome of ["commit", "rollback"]) {
    const ev = await newEvent(at(3100 + (outcome === "commit" ? 0 : 1)));
    const key = `${TAG}_claim_${outcome}`;
    await A.query("begin"); await B.query("begin");
    const ca = (await one(A, `select private.claim_provider_event($1,'payment',$2) c`, [ev, key])).c;
    const pB = B.query(`select private.claim_provider_event($1,'payment',$2) c`, [ev, key]);
    await waitUntil(() => isWaiting(pidB), "B bloqueado no índice da PK");
    // commit fecha a aplicação como faria o fluxo oficial (não deixa 'em_processamento')
    if (outcome === "commit") await A.query(`select private.finish_provider_event($1,'payment',$2,'aplicado')`, [ev, key]);
    await A.query(outcome);
    const cb = (await pB).rows[0].c; await B.query("rollback");  // B só observa e desfaz
    const expectB = outcome !== "commit";   // A confirmou → B false; A desfez → B reivindica (true)
    log(ca === true && cb === expectB, `claim: A ${outcome} → B ${cb} (esperado ${expectB})`);
  }

  // ---------- T6w (proposta 14, se aplicada): dois workers reivindicam a fila AO MESMO TEMPO
  const hasWorkers = (await one(ctl, `select to_regprocedure('private.claim_provider_actions(text,integer,interval)') is not null ok`)).ok;
  if (hasWorkers) {
    console.log("\n== T6w reivindicação simultânea da fila de pedidos ao provedor (proposta 14)");
    const wOwner = await newLojista("workers");
    const mine = [];
    for (let i = 0; i <= 20; i++) {                // cada checkout substitui o anterior → 20 'cancelar_checkout'
      const sub = await checkout(wOwner, null, `w_${i}`);
      if (i < 20) mine.push(sub);
    }
    created.claimed_actions = (await ctl.query(`select id from public.provider_action_requests where subscription_id = any($1::uuid[])`, [mine])).rows.map((r) => String(r.id));
    const q = `select coalesce(array_agg(action_id::text), '{}') r from private.claim_provider_actions($1, 100, interval '5 minutes')`;
    const [ra, rb] = await race([q, [`${TAG}_wA`]], [q, [`${TAG}_wB`]]);
    const a = ra.r ?? [], b = rb.r ?? [];
    const inter = a.filter((x) => b.includes(x));
    const covered = created.claimed_actions.every((x) => a.includes(x) || b.includes(x));
    log(!ra.err && !rb.err && inter.length === 0 && covered && created.claimed_actions.length === 20,
      `T6w: conjuntos disjuntos (interseção ${inter.length}), todas as 20 tarefas entregues uma única vez (A ${a.length}, B ${b.length})`,
      ra.err || rb.err ? `${ra.err ?? ""} ${rb.err ?? ""}` : "");
  } else {
    console.log("\n== T6w ignorado: proposta 14 (filas dos workers) não aplicada no alvo");
  }

  // invariante: nenhuma aplicação 'em_processamento' sobrevive a transações concluídas
  const pend = await one(ctl, `select count(*)::int n from public.provider_event_applications where result='em_processamento'`);
  log(pend.n === 0, `nenhuma aplicação 'em_processamento' restante (${pend.n})`);
}

// ---------- Manifesto: TODO registro persistente criado por esta execução, por tabela.
async function writeManifest(error) {
  const ids = (a) => a.map(String);
  const count = async (sql, p) => { try { return (await one(ctl, sql, p)).n; } catch (e) { return `erro: ${e.message}`; } };
  const subs = created.subscriptions, profs = created.profiles;
  const tables = {
    "auth.users": { n: created.auth_users.length, ids: created.auth_users, removivel: "sim, pela API Admin do Auth (o perfil fica, com auth_user_id NULL)" },
    "public.profiles": { n: await count(`select count(*)::int n from public.profiles where id = any($1::uuid[])`, [profs]), ids: profs, removivel: "não pelo fluxo normal; anonimização (LGPD)" },
    "public.stores": { n: await count(`select count(*)::int n from public.stores where id = any($1::uuid[])`, [created.stores]), ids: created.stores, removivel: "exclusão lógica (deleted_at)" },
    "public.subscriptions": { n: await count(`select count(*)::int n from public.subscriptions where id = any($1::uuid[])`, [subs]), ids: subs, removivel: "não (FKs restrict de histórico/pagamentos)" },
    "public.subscription_status_history": { n: await count(`select count(*)::int n from public.subscription_status_history where subscription_id = any($1::uuid[])`, [subs]), removivel: "não (histórico)" },
    "public.store_billing_coverage": { n: await count(`select count(*)::int n from public.store_billing_coverage where subscription_id = any($1::uuid[])`, [subs]), removivel: "só por fluxo de cobrança" },
    "public.subscription_conflicts": { n: await count(`select count(*)::int n from public.subscription_conflicts where subscription_id = any($1::uuid[])`, [subs]), removivel: "não (revisão)" },
    "public.provider_action_requests": { n: await count(`select count(*)::int n from public.provider_action_requests where subscription_id = any($1::uuid[])`, [subs]), removivel: "não (fila auditável)" },
    "public.payments": { n: await count(`select count(*)::int n from public.payments where provider='t6' and provider_payment_id like $1`, [`${TAG}_%`]), removivel: "não (FKs restrict)" },
    "public.payment_conflicts": { n: await count(`select count(*)::int n from public.payment_conflicts c join public.payments p on p.id=c.payment_id where p.provider_payment_id like $1`, [`${TAG}_%`]), removivel: "não" },
    "public.payment_provider_events": { n: await count(`select count(*)::int n from public.payment_provider_events where provider='t6' and event_id like $1`, [`${TAG}_%`]), ids: ids(created.events), removivel: "NÃO: imutável por desenho" },
    "public.provider_event_applications": { n: await count(`select count(*)::int n from public.provider_event_applications where event_id = any($1::bigint[])`, [created.events]), removivel: "não (rastreabilidade)" },
    "private.worker_claims": { n: created.claimed_actions
        ? await count(`select count(*)::int n from private.worker_claims where claimed_by like $1`, [`${TAG}_%`]) : 0,
      ids: created.claimed_actions ?? [], removivel: "sim (estado operacional; o dono pode apagar)" },
    "public.audit_logs": { n: await count(`select count(*)::int n from public.audit_logs a where a.actor_id = any($1::uuid[]) or a.entity_id = any($2::text[])
        or a.entity_id in (select id::text from public.payments where provider_payment_id like $3)`, [profs, [...subs, ...profs, ...created.stores], `${TAG}_%`]), removivel: "NÃO: imutável por desenho (inclusive TRUNCATE)" },
  };
  const manifest = {
    run: RUN, tag: TAG, started_by: "concurrency-t6.mjs", finished_at: new Date().toISOString(),
    target_ref: CONFIRM, repetitions: { t6b_t6c: REPS, t6: REPS_T6 },
    summary: { pass, fail, error: error ? String(error) : null }, results,
    identify_by: { text_marker: TAG, payment_provider: "t6", email_pattern: `${TAG}_*@example.invalid` },
    permanent_records: tables,
  };
  fs.mkdirSync(MANIFEST_DIR, { recursive: true });
  const file = path.join(MANIFEST_DIR, `${TAG}.json`);
  fs.writeFileSync(file, JSON.stringify(manifest, null, 1) + "\n");
  console.log(`\nManifesto dos dados criados: ${file}`);
}

let fatal = null;
main().catch((e) => { fatal = `${e.code ?? ""} ${e.message}`; console.error("ERRO:", fatal); fail++; })
  .finally(async () => {
    await writeManifest(fatal).catch((e) => console.error("Manifesto não gravado:", e.message));
    console.log(`\nRESULTADO T6/T6b/T6c: ${pass} passaram, ${fail} falharam (execução ${RUN})`);
    await Promise.allSettled([ctl.end(), A.end(), B.end()]);
    process.exit(fail ? 1 : 0);
  });
