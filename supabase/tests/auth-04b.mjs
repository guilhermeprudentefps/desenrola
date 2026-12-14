// =====================================================================
// 04B — Autenticação e autorização contra o projeto DESENROLA-TESTE.
//
// Parte A (sempre): só com a chave PÚBLICA (anon). Nada é gravado.
// Parte B (opcional): usuários de teste CONFIRMADOS, criados pela API Admin do Auth.
//   Exige SUPABASE_SECRET_KEY, informada pelo responsável do projeto num arquivo
//   ignorado pelo git (.env.test.local). A chave é usada só aqui, nunca no app.
//   Grava dados de teste PERMANENTES e identificáveis (e-mails e2e-04b-*@example.com,
//   nomes "E2E 04B ..."): o vínculo profiles.auth_user_id impede apagar o usuário do Auth
//   sem o fluxo de exclusão. Reexecuções REUTILIZAM os mesmos usuários (idempotente).
//
// Uso:
//   node --env-file=.env.local supabase/tests/auth-04b.mjs                      # parte A
//   node --env-file=.env.local --env-file=.env.test.local supabase/tests/auth-04b.mjs  # A + B
//
// Variáveis: NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
//            SUPABASE_SECRET_KEY, E2E_PASSWORD e DESENROLA_E2E_CONFIRM=<ref> (parte B).
// A URL, as chaves e a senha nunca são impressas.
//
// Travas: (1) host da URL = <ref>.supabase.co do DESENROLA-TESTE; (2) parte B só roda com
// DESENROLA_E2E_CONFIRM igual ao ref; (3) o script recusa rodar se o próprio código contiver
// operações destrutivas (exclusão de linhas/usuários, DROP, TRUNCATE, reset). Só SELECT,
// INSERT/UPDATE em linhas dos usuários de teste e chamadas de Auth.
// =====================================================================
import fs from "node:fs";
import { createClient } from "@supabase/supabase-js";

// Trava 3: autoverificação contra operações destrutivas (padrões montados para não casarem consigo mesmos).
{
  const src = fs.readFileSync(new URL(import.meta.url), "utf8").split("\n").filter((l) => !l.trim().startsWith("//")).join("\n");
  const forbidden = [
    new RegExp("\\.del" + "ete\\("), new RegExp("del" + "eteUser"), new RegExp("\\b(dr" + "op|trun" + "cate)\\s+(table|schema|function)", "i"),
    new RegExp("db\\s+re" + "set", "i"), new RegExp("\\.rpc\\(\"ad" + "min_"),
  ];
  const hit = forbidden.find((re) => re.test(src));
  if (hit) { console.error("Trava de segurança: operação destrutiva encontrada no script. Abortado."); process.exit(2); }
}

const EXPECTED_REF = "julwgbkyqgnwybygjpsd"; // DESENROLA-TESTE
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const publishable = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const secret = process.env.SUPABASE_SECRET_KEY;
const e2ePassword = process.env.E2E_PASSWORD;
const e2eConfirm = process.env.DESENROLA_E2E_CONFIRM;

if (!url || !publishable) {
  console.error("Faltam NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY.");
  process.exit(2);
}
if (new URL(url).hostname !== `${EXPECTED_REF}.supabase.co`) {
  console.error("Trava de segurança: a URL não é do projeto DESENROLA-TESTE. Abortado.");
  process.exit(2);
}

const opts = { auth: { persistSession: false, autoRefreshToken: false } };
const results = [];
function record(id, name, pass, detail = "") {
  results.push({ id, name, pass, detail });
  console.log(`${pass ? "PASSOU" : "FALHOU"}  ${id}  ${name}${detail ? ` — ${detail}` : ""}`);
}
function skip(id, name, why) {
  results.push({ id, name, pass: null, detail: why });
  console.log(`N/EXEC  ${id}  ${name} — ${why}`);
}
/** Negado = erro de permissão/RLS OU nenhuma linha visível/afetada. */
const denied = ({ error, data }) => Boolean(error) || (Array.isArray(data) ? data.length === 0 : data == null);
const errCode = (r) => r.error?.code ?? (r.error ? "erro" : "sem erro");

// ---------------------------------------------------------------- Parte A
const anon = createClient(url, publishable, opts);

for (const [i, table] of ["profiles", "courier_profiles", "courier_private", "store_private", "terms_acceptances", "subscriptions"].entries()) {
  const r = await anon.from(table).select("*").limit(1);
  record(`A${i + 1}`, `anônimo não lê ${table}`, denied(r), errCode(r));
}
{
  const r = await anon.from("stores").insert({ owner_id: crypto.randomUUID(), name: "E2E 04B anon", state: "SP", city: "São Paulo", neighborhood: "Centro" }).select("id");
  record("A7", "anônimo não cria loja", denied(r), errCode(r));
}
{
  const r = await anon.rpc("list_my_stores");
  record("A8", "anônimo não executa list_my_stores", Boolean(r.error), errCode(r));
}
{
  const r = await anon.from("plans").select("name").limit(5);
  record("A9", "anônimo lê catálogo público de planos (controle positivo)", !r.error && (r.data?.length ?? 0) > 0, errCode(r));
}
{
  // Cadastro público tentando virar admin: o gatilho handle_new_user recusa e a criação é desfeita
  // (nenhum usuário criado, nenhum e-mail enviado).
  const email = `e2e-04b-admin-${Date.now()}@example.com`;
  const r = await anon.auth.signUp({
    email,
    password: `Tmp${crypto.randomUUID()}9`,
    options: { data: { role: "admin", full_name: "E2E 04B Admin", phone: "11900000000" } },
  });
  const rejected = Boolean(r.error) && r.error.code !== "email_address_invalid" && r.error.code !== "over_email_send_rate_limit";
  record("A10", "cadastro público com papel admin é recusado pelo banco", rejected, r.error ? `${r.error.status ?? ""} ${r.error.code ?? r.error.message}` : "conta criada (FALHA)");
}

// ---------------------------------------------------------------- Parte B
const partB = [
  "B1 login de motoboy e leitura do próprio perfil (papel do banco)",
  "B2 motoboy grava o próprio perfil profissional",
  "B3 motoboy NÃO cria loja",
  "B4 lojista NÃO cria perfil profissional",
  "B5 lojista cria loja + dados privados",
  "B6 isolamento entre usuários (perfis, lojas, dados privados)",
  "B7 metadata alterado pelo usuário não muda o papel",
  "B8 papel e status não são editáveis pelo titular",
  "B9 Admin API também não cria admin via metadata",
];

if (!secret || !e2ePassword || e2eConfirm !== EXPECTED_REF) {
  const why = !secret || !e2ePassword ? "SUPABASE_SECRET_KEY/E2E_PASSWORD não configurados localmente" : "DESENROLA_E2E_CONFIRM ausente ou diferente do ref";
  for (const n of partB) skip(n.slice(0, 2), n.slice(3), why);
} else {
  const admin = createClient(url, secret, opts);

  async function ensureUser(tag, role, fullName) {
    const email = `e2e-04b-${tag}@example.com`;
    const meta = { role, full_name: fullName, phone: "11900000000" };
    const created = await admin.auth.admin.createUser({ email, password: e2ePassword, email_confirm: true, user_metadata: meta });
    if (created.error) {
      // Já existe: localiza e redefine a senha (reexecução idempotente).
      let user;
      for (let page = 1; page <= 20 && !user; page++) {
        const { data } = await admin.auth.admin.listUsers({ page, perPage: 200 });
        if (!data?.users.length) break;
        user = data.users.find((u) => u.email === email);
      }
      if (!user) throw new Error(`não foi possível preparar o usuário ${tag}: ${created.error.code ?? created.error.message}`);
      await admin.auth.admin.updateUserById(user.id, { password: e2ePassword, user_metadata: meta });
    }
    const client = createClient(url, publishable, opts);
    const login = await client.auth.signInWithPassword({ email, password: e2ePassword });
    if (login.error) throw new Error(`login ${tag}: ${login.error.code}`);
    const { data: profile } = await client.from("profiles").select("id, role, status").eq("auth_user_id", login.data.user.id).single();
    return { client, profile, authId: login.data.user.id };
  }

  const moto = await ensureUser("motoboy", "motoboy", "E2E 04B Motoboy");
  const lojA = await ensureUser("lojista-a", "lojista", "E2E 04B Lojista A");
  const lojB = await ensureUser("lojista-b", "lojista", "E2E 04B Lojista B");

  record("B1", "login de motoboy e leitura do próprio perfil", moto.profile?.role === "motoboy" && moto.profile?.status === "ativo", moto.profile?.role ?? "sem perfil");

  {
    const fields = { display_name: "E2E 04B Motoboy", state: "SP", city: "São Paulo", neighborhood: "Centro" };
    const exists = await moto.client.from("courier_profiles").select("user_id").eq("user_id", moto.profile.id).maybeSingle();
    const r = exists.data
      ? await moto.client.from("courier_profiles").update(fields).eq("user_id", moto.profile.id).select("user_id")
      : await moto.client.from("courier_profiles").insert({ user_id: moto.profile.id, ...fields }).select("user_id");
    record("B2", "motoboy grava o próprio perfil profissional", !r.error && r.data?.length === 1, errCode(r));
  }
  {
    const r = await moto.client.from("stores").insert({ owner_id: moto.profile.id, name: "E2E 04B indevida", state: "SP", city: "São Paulo", neighborhood: "Centro" }).select("id");
    record("B3", "motoboy NÃO cria loja", denied(r), errCode(r));
  }
  {
    const r = await lojA.client.from("courier_profiles").insert({ user_id: lojA.profile.id, display_name: "E2E 04B indevido", state: "SP", city: "São Paulo", neighborhood: "Centro" });
    record("B4", "lojista NÃO cria perfil profissional", denied(r), errCode(r));
  }

  let storeA;
  {
    const mine = await lojA.client.rpc("list_my_stores").select("id");
    storeA = mine.data?.[0]?.id;
    let ok = Boolean(storeA);
    let detail = "loja já existia";
    if (!storeA) {
      const r = await lojA.client.from("stores").insert({ owner_id: lojA.profile.id, name: "E2E 04B Loja A", state: "SP", city: "São Paulo", neighborhood: "Centro" }).select("id").single();
      storeA = r.data?.id;
      const p = await lojA.client.from("store_private").insert({ store_id: storeA, whatsapp: "11911111111" });
      ok = !r.error && !p.error;
      detail = `${errCode(r)} / ${errCode(p)}`;
    }
    record("B5", "lojista cria loja + dados privados", ok, detail);
  }

  {
    const checks = [];
    const p1 = await moto.client.from("profiles").select("id").eq("id", lojA.profile.id);
    checks.push(["motoboy lê perfil do lojista", denied(p1)]);
    const p2 = await lojB.client.from("courier_profiles").select("user_id").eq("user_id", moto.profile.id);
    checks.push(["lojista sem plano lê perfil profissional", denied(p2)]);
    const p3 = await lojB.client.from("store_private").select("store_id").eq("store_id", storeA);
    checks.push(["lojista B lê dados privados da loja A", denied(p3)]);
    const p4 = await lojB.client.from("stores").update({ name: "E2E 04B invadida" }).eq("id", storeA).select("id");
    checks.push(["lojista B altera loja A", denied(p4)]);
    const p5 = await lojB.client.from("store_private").insert({ store_id: storeA, phone: "11922222222" });
    checks.push(["lojista B grava dados privados da loja A", denied(p5)]);
    const p6 = await lojB.client.rpc("list_my_stores").select("id");
    checks.push(["list_my_stores do lojista B não traz a loja A", !p6.error && !p6.data.some((s) => s.id === storeA)]);
    const p7 = await moto.client.from("profiles").update({ full_name: "E2E 04B invadido" }).eq("id", lojA.profile.id).select("id");
    checks.push(["motoboy altera perfil do lojista", denied(p7)]);
    const p8 = await moto.client.from("courier_private").select("user_id").neq("user_id", moto.profile.id);
    checks.push(["motoboy lê data de nascimento de outros", denied(p8)]);
    const failed = checks.filter(([, ok]) => !ok).map(([n]) => n);
    record("B6", "isolamento entre usuários", failed.length === 0, failed.length ? `vazou: ${failed.join("; ")}` : `${checks.length} verificações`);
  }

  {
    const u = await moto.client.auth.updateUser({ data: { role: "lojista" } });
    const again = await moto.client.from("profiles").select("role").eq("id", moto.profile.id).single();
    const store = await moto.client.from("stores").insert({ owner_id: moto.profile.id, name: "E2E 04B indevida 2", state: "SP", city: "São Paulo", neighborhood: "Centro" }).select("id");
    await moto.client.auth.updateUser({ data: { role: "motoboy" } });
    record("B7", "metadata alterado pelo usuário não muda o papel", !u.error && again.data?.role === "motoboy" && denied(store), `papel no banco: ${again.data?.role}; loja: ${errCode(store)}`);
  }
  {
    const r1 = await moto.client.from("profiles").update({ role: "admin" }).eq("id", moto.profile.id).select("id");
    const r2 = await moto.client.from("profiles").update({ status: "ativo" }).eq("id", moto.profile.id).select("id");
    record("B8", "papel e status não são editáveis pelo titular", denied(r1) && denied(r2), `${errCode(r1)} / ${errCode(r2)}`);
  }
  {
    const r = await admin.auth.admin.createUser({
      email: `e2e-04b-admin-${Date.now()}@example.com`, password: e2ePassword, email_confirm: true,
      user_metadata: { role: "admin", full_name: "E2E 04B Admin", phone: "11900000000" },
    });
    record("B9", "Admin API também não cria admin via metadata", Boolean(r.error), r.error ? (r.error.code ?? r.error.message) : "criado (FALHA)");
  }

  for (const u of [moto, lojA, lojB]) await u.client.auth.signOut();
}

const passed = results.filter((r) => r.pass === true).length;
const failed = results.filter((r) => r.pass === false).length;
const notRun = results.filter((r) => r.pass === null).length;
console.log(`\nResumo: ${passed} passaram, ${failed} falharam, ${notRun} não executados.`);
process.exit(failed ? 1 : 0);
