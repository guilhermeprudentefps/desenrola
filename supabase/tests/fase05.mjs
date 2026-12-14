// =====================================================================
// 05 — Persistência e funcionalidades principais (oportunidades, busca, fila, notificações)
//      contra o projeto DESENROLA-TESTE. Mesmas travas e usuários de teste da 04B.
//
// Parte A (sempre): chave pública (anon). Nada é gravado.
// Parte B (opcional): usuários e2e-04b-* (criados por auth-04b.mjs). Exige o mesmo
//   .env.test.local da 04B (SUPABASE_SECRET_KEY, E2E_PASSWORD, DESENROLA_E2E_CONFIRM).
//   Não cria assinatura: verifica o comportamento SEM acesso pago (o caminho pago depende
//   da cobrança, pendência 6). Grava apenas: disponibilidade do motoboy e "buscando" da loja A.
//
// Uso:
//   node --env-file=.env.local supabase/tests/fase05.mjs
//   node --env-file=.env.local --env-file=.env.test.local supabase/tests/fase05.mjs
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
const record = (id, name, pass, detail = "") => { results.push({ pass }); console.log(`${pass ? "PASSOU" : "FALHOU"}  ${id}  ${name}${detail ? ` — ${detail}` : ""}`); };
const skip = (id, name, why) => { results.push({ pass: null }); console.log(`N/EXEC  ${id}  ${name} — ${why}`); };
const denied = ({ error, data }) => Boolean(error) || (Array.isArray(data) ? data.length === 0 : data == null);
const errCode = (r) => r.error?.code ?? (r.error ? "erro" : "sem erro");
const fakeId = "00000000-0000-4000-8000-000000000000";

// ---------------------------------------------------------------- Parte A
const anon = createClient(url, publishable, opts);
{
  const r = await anon.from("opportunities").insert({ store_id: fakeId, state: "SP", city: "São Paulo", neighborhood: "Centro", modality: "fixo", shift: "E2E 05", remuneration: "E2E 05 teste" }).select("id");
  record("A1", "anônimo não publica oportunidade", denied(r), errCode(r));
}
{
  const r = await anon.rpc("search_couriers", { p_state: "SP", p_city: "São Paulo" });
  record("A2", "anônimo não busca motoboys", Boolean(r.error), errCode(r));
}
{
  const r = await anon.from("interests").insert({ store_id: fakeId, courier_id: fakeId });
  record("A3", "anônimo não entra em fila", denied(r), errCode(r));
}
{
  const r = await anon.from("notifications").select("id").limit(1);
  record("A4", "anônimo não lê notificações", denied(r), errCode(r));
}
{
  const r = await anon.rpc("close_opportunity", { p_opportunity_id: fakeId });
  record("A5", "anônimo não encerra oportunidade", Boolean(r.error), errCode(r));
}
{
  const r = await anon.from("opportunity_revisions").select("id").limit(1);
  record("A6", "anônimo não lê histórico de oportunidades", denied(r), errCode(r));
}
{
  const r = await anon.from("public_opportunities").select("id, store_id").limit(50);
  record("A7", "anônimo só vê oportunidades de lojas visíveis (view pública responde)", !r.error, `${r.data?.length ?? 0} visíveis`);
}

// ---------------------------------------------------------------- Parte B
const partB = [
  "B1 motoboy alterna disponibilidade (persistência)",
  "B2 lojista sem plano NÃO publica oportunidade (RLS paga)",
  "B3 lojista sem plano NÃO busca motoboys",
  "B4 motoboy NÃO entra na fila de loja sem plano (loja oculta)",
  "B5 lojista altera 'buscando motoboys' da própria loja",
  "B6 lojista B NÃO altera 'buscando' da loja A",
  "B7 encerrar oportunidade alheia/inexistente é recusado",
  "B8 notificações: cada um só vê as próprias; marcar como lida só nas próprias",
  "B9 motoboy NÃO lê fila (interests) de outros",
];

if (!secret || !e2ePassword || e2eConfirm !== EXPECTED_REF) {
  const why = !secret || !e2ePassword ? "SUPABASE_SECRET_KEY/E2E_PASSWORD não configurados localmente" : "DESENROLA_E2E_CONFIRM ausente ou diferente do ref";
  for (const n of partB) skip(n.slice(0, 2), n.slice(3), why);
} else {
  async function login(tag) {
    const client = createClient(url, publishable, opts);
    const r = await client.auth.signInWithPassword({ email: `e2e-04b-${tag}@example.com`, password: e2ePassword });
    if (r.error) throw new Error(`login ${tag}: ${r.error.code} (rode auth-04b.mjs antes)`);
    const { data: profile } = await client.from("profiles").select("id").eq("auth_user_id", r.data.user.id).single();
    return { client, profile };
  }
  const moto = await login("motoboy");
  const lojA = await login("lojista-a");
  const lojB = await login("lojista-b");
  const storeA = (await lojA.client.rpc("list_my_stores").select("id")).data?.[0]?.id;

  {
    const before = (await moto.client.from("courier_profiles").select("is_available").eq("user_id", moto.profile.id).single()).data?.is_available;
    await moto.client.from("courier_profiles").update({ is_available: !before }).eq("user_id", moto.profile.id);
    const after = (await moto.client.from("courier_profiles").select("is_available").eq("user_id", moto.profile.id).single()).data?.is_available;
    await moto.client.from("courier_profiles").update({ is_available: false }).eq("user_id", moto.profile.id);
    record("B1", "motoboy alterna disponibilidade (persistência)", after === !before, `${before} → ${after}`);
  }
  {
    const r = await lojA.client.from("opportunities").insert({ store_id: storeA, state: "SP", city: "São Paulo", neighborhood: "Centro", modality: "fixo", shift: "E2E 05 turno", remuneration: "E2E 05 remuneração" }).select("id");
    record("B2", "lojista sem plano NÃO publica oportunidade", denied(r), errCode(r));
  }
  {
    const r = await lojA.client.rpc("search_couriers", { p_state: "SP", p_city: "São Paulo" });
    record("B3", "lojista sem plano NÃO busca motoboys", Boolean(r.error), errCode(r));
  }
  {
    const r = await moto.client.from("interests").insert({ store_id: storeA, courier_id: moto.profile.id });
    record("B4", "motoboy NÃO entra na fila de loja sem plano", denied(r), errCode(r));
  }
  {
    const r = await lojA.client.from("stores").update({ is_searching: true }).eq("id", storeA).select("is_searching");
    await lojA.client.from("stores").update({ is_searching: false }).eq("id", storeA);
    record("B5", "lojista altera 'buscando motoboys' da própria loja", !r.error && r.data?.[0]?.is_searching === true, errCode(r));
  }
  {
    const r = await lojB.client.from("stores").update({ is_searching: true }).eq("id", storeA).select("id");
    record("B6", "lojista B NÃO altera 'buscando' da loja A", denied(r), errCode(r));
  }
  {
    const r = await lojB.client.rpc("close_opportunity", { p_opportunity_id: fakeId });
    record("B7", "encerrar oportunidade alheia/inexistente é recusado", Boolean(r.error), errCode(r));
  }
  {
    const mine = await moto.client.from("notifications").select("recipient_id");
    const onlyMine = !mine.error && (mine.data ?? []).every((n) => n.recipient_id === moto.profile.id);
    const upd = await lojB.client.from("notifications").update({ read_at: new Date().toISOString() }).eq("recipient_id", moto.profile.id).select("id");
    record("B8", "notificações isoladas por destinatário", onlyMine && denied(upd), `${mine.data?.length ?? 0} próprias; update alheio: ${errCode(upd)}`);
  }
  {
    const r = await moto.client.from("interests").select("courier_id").neq("courier_id", moto.profile.id);
    record("B9", "motoboy NÃO lê fila de outros", denied(r), errCode(r));
  }
  for (const u of [moto, lojA, lojB]) await u.client.auth.signOut();
}

const passed = results.filter((r) => r.pass === true).length;
const failed = results.filter((r) => r.pass === false).length;
const notRun = results.filter((r) => r.pass === null).length;
console.log(`\nResumo: ${passed} passaram, ${failed} falharam, ${notRun} não executados.`);
process.exit(failed ? 1 : 0);
