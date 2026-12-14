// =====================================================================
// 05 — Caminho PAGO com sessões reais (lojista A com assinatura fictícia + motoboy).
//      Pré-requisitos: auth-04b.mjs (parte B) e supabase/scripts/grant-test-subscription.mjs.
//      Grava dados de teste PERMANENTES e identificáveis: oportunidades "E2E 05 …" da loja
//      "E2E 04B Loja A", entradas/saídas de fila e a notificação gerada pelo banco.
//
// Uso: node --env-file=.env.local --env-file=.env.test.local supabase/tests/fase05-pago.mjs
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
const denied = ({ error, data }) => Boolean(error) || (Array.isArray(data) ? data.length === 0 : data == null);
const errCode = (r) => r.error?.code ?? (r.error ? "erro" : "sem erro");

if (!secret || !e2ePassword || e2eConfirm !== EXPECTED_REF) {
  console.error("Requer .env.test.local configurado (SUPABASE_SECRET_KEY, E2E_PASSWORD, DESENROLA_E2E_CONFIRM). Nada executado.");
  process.exit(2);
}
async function login(tag) {
  const client = createClient(url, publishable, opts);
  const r = await client.auth.signInWithPassword({ email: `e2e-04b-${tag}@example.com`, password: e2ePassword });
  if (r.error) throw new Error(`login ${tag}: ${r.error.code}`);
  const { data: profile } = await client.from("profiles").select("id").eq("auth_user_id", r.data.user.id).single();
  return { client, profile };
}
const loj = await login("lojista-a");
const moto = await login("motoboy");
const lojB = await login("lojista-b");
const store = (await loj.client.rpc("list_my_stores").select("id, name, state, city, neighborhood")).data?.[0];
const stamp = new Date().toISOString().slice(0, 16);
const base = { store_id: store.id, state: "SP", city: "São Paulo", neighborhood: "Centro", modality: "fixo", remuneration: "E2E 05 diária fictícia de teste", pay_daily: 100 };

// P1 publicar
const pub = await loj.client.from("opportunities").insert({ ...base, shift: `E2E 05 turno ${stamp}` }).select("id").single();
record("P1", "lojista com plano publica oportunidade", !pub.error && Boolean(pub.data?.id), errCode(pub));
const oppId = pub.data?.id;

// P2 motoboy vê a vaga na view pública (loja visível)
const seen = await moto.client.from("public_opportunities").select("id").eq("id", oppId);
record("P2", "motoboy vê a vaga publicada", seen.data?.length === 1, errCode(seen));

// P3 busca de motoboys
const search = await loj.client.rpc("search_couriers", { p_state: "SP", p_city: "sao paulo" });
const found = (search.data ?? []).some((c) => c.user_id === moto.profile.id);
const noBirth = (search.data ?? []).every((c) => !("birth_date" in c));
record("P3", "busca encontra o motoboy de teste (sem data de nascimento)", !search.error && found && noBirth, `${search.data?.length ?? 0} resultados`);

// P4 entrar na fila
await moto.client.from("interests").update({ removed_at: new Date().toISOString() }).eq("store_id", store.id).eq("courier_id", moto.profile.id).is("removed_at", null);
const join = await moto.client.from("interests").insert({ store_id: store.id, courier_id: moto.profile.id, source_opportunity_id: oppId });
record("P4", "motoboy entra na fila da loja", !join.error, errCode(join));

// P5 lojista vê interessados + cartão
const queue = await loj.client.from("interests").select("courier_id").eq("store_id", store.id).is("removed_at", null);
const card = await loj.client.rpc("get_courier_card", { p_user_id: moto.profile.id });
record("P5", "lojista vê o interessado e o cartão", (queue.data ?? []).some((q) => q.courier_id === moto.profile.id) && card.data?.length === 1, errCode(queue));

// P6 lojista B (sem plano) não vê a fila da loja A
const other = await lojB.client.from("interests").select("id").eq("store_id", store.id);
record("P6", "outro lojista não vê a fila", denied(other), errCode(other));

// P7 nova publicação notifica quem está na fila
const pub2 = await loj.client.from("opportunities").insert({ ...base, modality: "freelancer", shift: `E2E 05 freela ${stamp}` }).select("id").single();
const notif = await moto.client.from("notifications").select("id, read_at").eq("opportunity_id", pub2.data?.id ?? "00000000-0000-4000-8000-000000000000");
record("P7", "publicação gera notificação para o motoboy da fila", notif.data?.length === 1, errCode(pub2));

// P8 marcar como lida
const read = await moto.client.from("notifications").update({ read_at: new Date().toISOString() }).eq("id", notif.data?.[0]?.id).select("read_at");
record("P8", "motoboy marca notificação como lida", Boolean(read.data?.[0]?.read_at), errCode(read));

// P9 editar gera histórico
const edit = await loj.client.from("opportunities").update({ remuneration: "E2E 05 diária fictícia editada" }).eq("id", oppId).select("id");
const revs = await loj.client.from("opportunity_revisions").select("id").eq("opportunity_id", oppId);
record("P9", "edição registra histórico", edit.data?.length === 1 && (revs.data?.length ?? 0) >= 1, errCode(edit));

// P10 encerrar
const close = await loj.client.rpc("close_opportunity", { p_opportunity_id: oppId });
const closed = await loj.client.from("opportunities").select("status, closed_at").eq("id", oppId).single();
record("P10", "encerrar", !close.error && closed.data?.status === "encerrada" && Boolean(closed.data?.closed_at), errCode(close));

// P11 encerrada não edita
const editClosed = await loj.client.from("opportunities").update({ shift: "E2E 05 indevido" }).eq("id", oppId).select("id");
record("P11", "encerrada não pode ser editada", denied(editClosed), errCode(editClosed));

// P12 republicar
const rep = await loj.client.from("opportunities").insert({ ...base, shift: `E2E 05 turno ${stamp} (republicada)`, republished_from: oppId }).select("id, root_opportunity_id").single();
record("P12", "republicar cria nova ligada à original", !rep.error && rep.data?.root_opportunity_id === oppId, errCode(rep));

// P13 sair da fila
const leave = await moto.client.from("interests").update({ removed_at: new Date().toISOString() }).eq("store_id", store.id).eq("courier_id", moto.profile.id).is("removed_at", null).select("removed_at");
record("P13", "motoboy sai da fila (histórico mantido)", leave.data?.length === 1, errCode(leave));

// Deixa as vagas de teste encerradas (não poluem a lista de vagas abertas).
for (const id of [pub2.data?.id, rep.data?.id].filter(Boolean)) await loj.client.rpc("close_opportunity", { p_opportunity_id: id });
for (const u of [loj, moto, lojB]) await u.client.auth.signOut();

const passed = results.filter((r) => r.pass === true).length;
const failed = results.filter((r) => r.pass === false).length;
const notRun = results.filter((r) => r.pass === null).length;
console.log(`\nResumo: ${passed} passaram, ${failed} falharam, ${notRun} não executados.`);
process.exit(failed ? 1 : 0);
