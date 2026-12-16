// =====================================================================
// E2E da ÁREA DO LOJISTA (sem mocks) contra um servidor Next REAL + DESENROLA-TESTE.
// Usa as Server Actions reais (cadastro, loja, edição, procura, login) e navega pelas telas.
//
// Conta de teste ÚNICA: se `.env.test.local` já tiver E2E_LOJISTA_EMAIL/E2E_LOJISTA_PASSWORD,
// reaproveita (só faz login). Senão, grava as credenciais no arquivo ANTES do cadastro (para
// nunca criar uma segunda conta numa nova execução) e cadastra:
//   - lojista "E2E Lojista Teste", e-mail desenrola-e2e-lojista-<timestamp>@mailinator.com;
//   - loja "Loja Teste E2E Desenrola" (fictícia), São Paulo/SP, Pinheiros, sem contatos.
// Não concede assinatura nem acesso: telas pagas devem mostrar o bloqueio.
// Nunca imprime senha, tokens nem cookies.
//
// Uso: pnpm build && pnpm start -p 3100
//      node supabase/tests/lojista-e2e.mjs http://localhost:3100 .
// E2E_READONLY=1: não grava nada além da sessão (pula edição da loja e troca do status de
// procura); exige a conta já existente em .env.test.local.
// =====================================================================
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

const base = process.argv[2] ?? "http://localhost:3100";
const READONLY = process.env.E2E_READONLY === "1";
const dir = process.argv[3] ?? process.cwd();
const ENV_FILE = path.join(dir, ".env.test.local");
const manifest = JSON.parse(fs.readFileSync(path.join(dir, ".next/server/server-reference-manifest.json"), "utf8"));
const idOf = (name) => Object.entries(manifest.node).find(([, v]) => v.exportedName === name)?.[0];

const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36";
const jar = new Map();
const keep = (res) => {
  for (const c of res.headers.getSetCookie()) {
    const [pair] = c.split(";");
    const i = pair.indexOf("=");
    const k = pair.slice(0, i), v = pair.slice(i + 1);
    if (!v || /max-age=0/i.test(c)) jar.delete(k); else jar.set(k, v);
  }
};
const cookie = () => [...jar].map(([k, v]) => `${k}=${v}`).join("; ");
const hasSession = () => [...jar.keys()].some((k) => k.startsWith("sb-") && k.includes("auth-token"));

async function action(name, args, page) {
  const id = idOf(name);
  if (!id) throw new Error(`action ${name} não encontrada no manifesto`);
  const res = await fetch(base + page, {
    method: "POST", redirect: "manual",
    headers: { "user-agent": UA, accept: "text/x-component", "next-action": id, "content-type": "text/plain;charset=UTF-8", origin: base, cookie: cookie() },
    body: JSON.stringify(args),
  });
  keep(res);
  const body = await res.text();
  return { status: res.status, result: body.match(/\{"ok":(?:[^{}]|\{[^{}]*\})*\}/)?.[0] ?? "", redirect: res.headers.get("x-action-redirect") };
}

async function nav(p) {
  let url = base + p;
  const hops = [];
  for (let i = 0; i < 6; i++) {
    const res = await fetch(url, { redirect: "manual", headers: { "user-agent": UA, cookie: cookie() } });
    keep(res);
    hops.push(`${res.status} ${new URL(url).pathname}`);
    if (res.status >= 300 && res.status < 400) { url = new URL(res.headers.get("location"), url).href; continue; }
    const body = await res.text();
    return { status: res.status, hops, body, final: new URL(url).pathname };
  }
  return { status: 0, hops, body: "", final: "loop" };
}

const errorScreen = (b) => /Algo deu errado|Não foi possível carregar esta página/.test(b);
const results = [];
const check = (name, ok, detail = "") => { results.push(ok); console.log(`${ok ? "PASSOU" : "FALHOU"}  ${name}${detail ? " — " + detail : ""}`); };
const dest = (r) => r.result.match(/"redirectTo":"([^"]+)"/)?.[1];
const safe = (s, email) => (email ? s.replaceAll(email, "[email]") : s).slice(0, 160);

// ---------------------------------------------------------------- conta
const envText = fs.existsSync(ENV_FILE) ? fs.readFileSync(ENV_FILE, "utf8") : "";
const envGet = (k) => envText.match(new RegExp(`^${k}=(.*)$`, "m"))?.[1]?.trim() || "";
let email = envGet("E2E_LOJISTA_EMAIL");
let password = envGet("E2E_LOJISTA_PASSWORD");
const STORE = {
  name: "Loja Teste E2E Desenrola", description: "Loja fictícia criada para teste automatizado da área do lojista.",
  cnpj: "", state: "SP", city: "São Paulo", neighborhood: "Pinheiros",
  storePhone: "", storeWhatsapp: "", showPhone: false, showWhatsapp: false,
};

if (READONLY && (!email || !password)) {
  console.error("E2E_READONLY=1 exige E2E_LOJISTA_EMAIL/E2E_LOJISTA_PASSWORD em .env.test.local (não cria conta).");
  process.exit(1);
}
if (!email || !password) {
  email = `desenrola-e2e-lojista-${Date.now()}@mailinator.com`;
  password = `E2e${crypto.randomBytes(12).toString("base64url")}9a`;
  // Grava ANTES do cadastro: uma nova execução reaproveita a conta em vez de criar outra.
  fs.appendFileSync(ENV_FILE, `${envText && !envText.endsWith("\n") ? "\n" : ""}# Conta fictícia de lojista (DESENROLA-TESTE), criada por supabase/tests/lojista-e2e.mjs\nE2E_LOJISTA_EMAIL=${email}\nE2E_LOJISTA_PASSWORD=${password}\n`, { mode: 0o600 });
  console.log("Credenciais da conta de teste gravadas em .env.test.local (não exibidas).");

  const account = { fullName: "E2E Lojista Teste", phone: "(11) 91234-5678", email, password, passwordConfirm: password };
  const signup = await action("signUpAction", [{ role: "lojista", account, consent: { acceptTerms: true } }], "/cadastro/lojista");
  check("cadastro do lojista (action real)", signup.status === 200 && /"ok":true/.test(signup.result), `HTTP ${signup.status}, destino ${dest(signup) ?? safe(signup.result, email)}`);
  check("cadastro abre sessão", hasSession());
  const welcome = await nav(dest(signup) ?? "/painel");
  check("primeiro acesso pede a loja", welcome.status === 200 && !errorScreen(welcome.body), welcome.hops.join(" → "));
  const created = await action("createStoreAction", [{ store: STORE }, { redirectTo: "/lojista" }], "/bem-vindo");
  check("loja criada (action real)", created.status === 200 && dest(created) === "/lojista", `HTTP ${created.status}, ${dest(created) ?? safe(created.result, email)}`);
} else {
  console.log("Reaproveitando a conta de teste existente (.env.test.local).");
  const login = await action("signInAction", [{ email, password }], "/entrar");
  check("login da conta existente", dest(login) === "/lojista", dest(login) ?? safe(login.result, email));
}

// ---------------------------------------------------------------- telas
const pages = [
  ["/lojista", /Procura por motoboys/, "Início"],
  ["/lojista/estabelecimento", /Prévia do perfil público/, "Meu estabelecimento"],
  ["/lojista/regiao", /Região do estabelecimento|Mapa e região/, "Mapa e região"],
  ["/lojista/motoboys", /Buscar motoboys/, "Buscar motoboys"],
  ["/lojista/oportunidades", /Minhas oportunidades/, "Minhas oportunidades"],
  ["/lojista/oportunidades/nova", /Criar oportunidade/, "Criar oportunidade"],
  ["/lojista/interessados", /Interessados/, "Interessados"],
  ["/lojista/contatos", /Histórico e contatos/, "Histórico e contatos"],
  ["/lojista/assinatura", /Planos e assinatura/, "Planos e assinatura"],
  ["/lojista/notificacoes", /Notifica/, "Notificações"],
  ["/lojista/configuracoes", /Configurações/, "Configurações"],
  ["/lojista/lojas", /Suas lojas/, "Lojas da conta"],
];
const bodies = {};
for (const [p, re, label] of pages) {
  const r = await nav(p);
  bodies[p] = r.body;
  check(`${label} (${p}) carrega`, r.status === 200 && r.final === p && !errorScreen(r.body) && re.test(r.body), r.hops.join(" → "));
}

// Regras comerciais: sem assinatura, telas pagas mostram o bloqueio (nada é contornado).
const gate = /Requer assinatura|Ver assinatura e planos|assinatura ativa/i;
for (const p of ["/lojista/motoboys", "/lojista/interessados", "/lojista/oportunidades/nova", "/lojista/regiao"]) {
  check(`${p}: bloqueio de assinatura respeitado`, gate.test(bodies[p]) && !/role="search"/.test(bodies[p]));
}
check("Início: loja sem assinatura aparece como oculta", /Loja oculta para motoboys/.test(bodies["/lojista"]) && /Sem assinatura/.test(bodies["/lojista"]));
check("Planos: mensal R$ 59,99 e anual R$ 480,00", /59,99/.test(bodies["/lojista/assinatura"]) && /480,00/.test(bodies["/lojista/assinatura"]));
check("Planos: checkout indisponível", /checkout está indisponível/i.test(bodies["/lojista/assinatura"]));
check("Configurações: e-mail da sessão exibido", bodies["/lojista/configuracoes"].includes(email));

// ---------------------------------------------------------------- edição
const storeId = bodies["/lojista/estabelecimento"].match(/\/lojista\/lojas\/([0-9a-f-]{36})\/editar/)?.[1];
check("id da loja visível no link de edição", Boolean(storeId));
if (storeId) {
  const edit = await nav(`/lojista/lojas/${storeId}/editar`);
  check("tela de edição carrega", edit.status === 200 && !errorScreen(edit.body) && /Editar loja/.test(edit.body), edit.hops.join(" → "));
}
if (storeId && READONLY) console.log("Somente leitura: edição da loja e status de procura não foram alterados.");
if (storeId && !READONLY) {
  const stamp = new Date().toISOString().slice(0, 16).replace("T", " ");
  const description = `Loja fictícia criada para teste automatizado da área do lojista. Editada em ${stamp}.`;
  const upd = await action("updateStoreAction", [storeId, { ...STORE, description }], `/lojista/lojas/${storeId}/editar`);
  check("edição salva (action real)", upd.status === 200 && /"ok":true/.test(upd.result), safe(upd.result, email));
  const after = await nav("/lojista/estabelecimento");
  check("edição aparece em Meu estabelecimento", after.body.includes(`Editada em ${stamp}`));

  // ---------------------------------------------------------------- procura
  const radio = (b, label) => new RegExp(`aria-checked="(true|false)"[^>]*>(?:(?!</button>).)*${label}`, "s").exec(b)?.[1];
  const initial = radio(after.body, "Procurando motoboys");
  for (const value of [true, false]) {
    const res = await action("setStoreSearchingAction", [storeId, value], "/lojista");
    const page = await nav("/lojista");
    check(`procura = ${value ? "Procurando motoboys" : "Não estamos procurando"} persiste`, /"ok":true/.test(res.result) && radio(page.body, "Procurando motoboys") === String(value), `antes: ${initial}`);
  }
}

// ---------------------------------------------------------------- permissões
for (const p of ["/motoboy", "/admin"]) {
  const r = await nav(p);
  check(`lojista não entra em ${p}`, r.final !== p || !r.body.includes("Navegação principal") || /conta-ativa|Você já está conectado/.test(r.body), r.hops.join(" → "));
}

// ---------------------------------------------------------------- logout / login
const out = await fetch(base + "/auth/sair", { method: "POST", redirect: "manual", headers: { "user-agent": UA, cookie: cookie(), origin: base, "sec-fetch-site": "same-origin" } });
keep(out);
check("logout 303 e sem sessão", out.status === 303 && !hasSession(), String(out.status));
const blocked = await nav("/lojista/estabelecimento");
check("/lojista/estabelecimento após logout → /entrar", blocked.final === "/entrar", blocked.hops.join(" → "));
const login = await action("signInAction", [{ email, password }], "/entrar");
check("login de novo → /lojista", dest(login) === "/lojista", dest(login) ?? safe(login.result, email));
const home = await nav("/lojista");
check("/lojista após login", home.status === 200 && !errorScreen(home.body), home.hops.join(" → "));

const passed = results.filter(Boolean).length;
console.log(`\nRESULTADO: ${passed}/${results.length} passaram`);
process.exit(passed === results.length ? 0 : 1);
