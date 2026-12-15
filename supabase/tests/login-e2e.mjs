// =====================================================================
// E2E de login (sem mocks) contra um servidor Next REAL ligado ao DESENROLA-TESTE.
// Simula o navegador de um iPhone: chama a Server Action de login de verdade, guarda os
// cookies e percorre destino → /painel → páginas protegidas (documento e RSC) → sessão
// persistente → logout (POST /auth/sair) → bloqueio após logout.
// Sem credenciais, roda só os cenários anônimos (proteção de rotas, CSRF do logout, senha errada).
//
// Uso (servidor de produção local, mesmo build do manifest):
//   pnpm build && pnpm start -p 3100
//   node --env-file=.env.test.local supabase/tests/login-e2e.mjs http://localhost:3100 .
// .env.test.local (ignorado pelo git): E2E_EMAIL e E2E_PASSWORD de uma conta CONFIRMADA.
// Nunca imprime senha, tokens nem valores de cookies (só nomes e tamanhos).
// =====================================================================
import fs from "node:fs";
import path from "node:path";

const base = process.argv[2] ?? "http://localhost:3100";
const dir = process.argv[3] ?? process.cwd();
const manifest = JSON.parse(fs.readFileSync(path.join(dir, ".next/server/server-reference-manifest.json"), "utf8"));
const idOf = (name) => Object.entries(manifest.node).find(([, v]) => v.exportedName === name && /auth[\\/]actions/.test(v.filename))?.[0];

const UA = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1";
const jar = new Map();
const store = (res) => {
  for (const c of res.headers.getSetCookie()) {
    const [pair] = c.split(";");
    const i = pair.indexOf("=");
    const k = pair.slice(0, i), v = pair.slice(i + 1);
    if (!v || /max-age=0/i.test(c) || /expires=thu, 01 jan 1970/i.test(c)) jar.delete(k); else jar.set(k, v);
  }
};
const cookie = () => [...jar].map(([k, v]) => `${k}=${v}`).join("; ");
const authCookies = () => [...jar.keys()].filter((k) => k.startsWith("sb-")).map((k) => `${k}(${jar.get(k).length}b)`);

async function action(name, args, page = "/entrar") {
  const res = await fetch(base + page, {
    method: "POST",
    redirect: "manual",
    headers: {
      "user-agent": UA, accept: "text/x-component", "next-action": idOf(name),
      "content-type": "text/plain;charset=UTF-8", origin: base, cookie: cookie(),
    },
    body: JSON.stringify(args),
  });
  store(res);
  const body = await res.text();
  return { status: res.status, redirect: res.headers.get("x-action-redirect"), body };
}

async function nav(p, { rsc = false } = {}) {
  let url = base + p;
  const hops = [];
  for (let i = 0; i < 6; i++) {
    const res = await fetch(url, { redirect: "manual", headers: { "user-agent": UA, cookie: cookie(), ...(rsc ? { rsc: "1" } : {}) } });
    store(res);
    hops.push(`${res.status} ${new URL(url).pathname}${new URL(url).search}`);
    if (res.status >= 300 && res.status < 400) { url = new URL(res.headers.get("location"), url).href; continue; }
    const body = await res.text();
    const rscRedirect = body.match(/NEXT_REDIRECT;(?:replace|push);([^;]+);/);
    return { status: res.status, hops, body, final: new URL(url).pathname, rscRedirect: rscRedirect?.[1] };
  }
  return { status: 0, hops, body: "", final: "loop" };
}

const errorScreen = (b) => /Algo deu errado|Não foi possível carregar/.test(b);
const results = [];
const check = (name, ok, detail = "") => { results.push(ok); console.log(`${ok ? "PASSOU" : "FALHOU"}  ${name}${detail ? " — " + detail : ""}`); };

async function logoutPost(headers = {}) {
  const res = await fetch(base + "/auth/sair", { method: "POST", redirect: "manual", headers: { "user-agent": UA, cookie: cookie(), origin: base, "sec-fetch-site": "same-origin", ...headers } });
  store(res);
  return { status: res.status, location: res.headers.get("location") };
}

// 0) Proteção sem sessão.
for (const p of ["/painel", "/motoboy", "/lojista", "/admin", "/bem-vindo"]) {
  const r = await nav(p);
  check(`${p} sem sessão → /entrar`, r.hops[0].startsWith("307") && r.final === "/entrar", r.hops.join(" → "));
}
{
  const r = await logoutPost({ origin: "https://evil.example", "sec-fetch-site": "cross-site" });
  check("logout de outra origem recusado (403)", r.status === 403, `status ${r.status}`);
  const ok = await logoutPost();
  check("logout sem sessão → 303 /entrar?aviso=saiu", ok.status === 303 && /\/entrar\?aviso=saiu$/.test(ok.location ?? ""), `${ok.status} ${ok.location}`);
}

// 1) Senha errada: action responde sem lançar e sem sessão.
{
  const r = await action("signInAction", [{ email: "nao-existe-e2e@example.com", password: "senha-errada-123", next: "/painel" }]);
  check("login com senha errada responde 200 sem sessão", r.status === 200 && authCookies().length === 0 && /incorretos|entrar/.test(r.body), `status ${r.status}`);
}

const email = process.env.E2E_EMAIL, password = process.env.E2E_PASSWORD;
if (!email || !password) {
  console.log("Sem E2E_EMAIL/E2E_PASSWORD: testes com sessão real não executados.");
  process.exit(results.every(Boolean) ? 0 : 1);
}

// 2) Login real.
const login = await action("signInAction", [{ email, password, next: undefined }]);
const dest = login.body.match(/"redirectTo":"([^"]+)"/)?.[1];
check("login real: action responde 200 com destino", login.status === 200 && !!dest, `status ${login.status}, destino ${dest ?? "-"}, x-action-redirect ${login.redirect ?? "nenhum"}`);
check("login real: cookies de sessão gravados", authCookies().length > 0, authCookies().join(", "));

// 3) Destino devolvido pelo login (navegação completa, como o iPhone fará) e o roteador /painel.
const first = await nav(dest);
check(`${dest} (destino do login) carrega sem tela de erro`, first.status === 200 && !errorScreen(first.body) && !first.rscRedirect, first.hops.join(" → ") + (first.rscRedirect ? " ⇒ " + first.rscRedirect : ""));
const painel = await nav("/painel");
check("/painel carrega sem tela de erro", painel.status === 200 && !errorScreen(painel.body), `${painel.hops.join(" → ")}${painel.rscRedirect ? " ⇒ " + painel.rscRedirect : ""}`);
const home = painel.rscRedirect ?? painel.final;
const area = await nav(home);
check(`${home} carrega sem tela de erro`, area.status === 200 && !errorScreen(area.body), area.hops.join(" → ") + (area.rscRedirect ? " ⇒ " + area.rscRedirect : ""));

// 4) Navegação entre páginas protegidas (RSC, como navegação no app) e documento.
const pages = home.startsWith("/motoboy")
  ? ["/motoboy/oportunidades", "/motoboy/perfil", "/motoboy/notificacoes", "/motoboy/interesses"]
  : home.startsWith("/lojista") ? ["/lojista/lojas", "/lojista/oportunidades", "/lojista/notificacoes", "/lojista/assinatura"] : [];
for (const p of pages) {
  const doc = await nav(p);
  check(`${p} (documento)`, doc.status === 200 && !errorScreen(doc.body), doc.hops.join(" → ") + (doc.rscRedirect ? " ⇒ " + doc.rscRedirect : ""));
  const rsc = await nav(p, { rsc: true });
  check(`${p} (RSC)`, rsc.status === 200, rsc.hops.join(" → "));
}

// 5) Sessão persistente: novo pedido com os mesmos cookies continua logado; guest-only manda para o painel.
const again = await nav("/entrar");
check("sessão persiste (/entrar → painel)", again.hops[0].startsWith("307") && again.hops.some((h) => h.includes("/painel")), again.hops.join(" → "));

// 6) Logout.
const out = await logoutPost();
check("logout responde 303 para /entrar", out.status === 303, `${out.status} ${out.location}`);
check("logout remove cookies de sessão", authCookies().length === 0, authCookies().join(", "));
const after = await nav(home);
check("área protegida após logout vai para /entrar", after.hops[0].startsWith("307") && after.final === "/entrar", after.hops.join(" → "));

process.exit(results.every(Boolean) ? 0 : 1);
