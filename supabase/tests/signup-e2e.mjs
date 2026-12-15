// =====================================================================
// E2E do CADASTRO de motoboy (sem mocks) contra um servidor Next REAL + DESENROLA-TESTE,
// com a confirmação de e-mail DESATIVADA no projeto.
// Fluxo: cadastro → sessão aberta → /bem-vindo → perfil profissional → /motoboy e páginas
// internas → nova tentativa com o mesmo e-mail (sem duplicar) → logout → login → /motoboy.
// Cria um usuário de teste PERMANENTE e identificável ("E2E Cadastro Motoboy", e-mail
// desenrola-e2e-motoboy-<timestamp>@mailinator.com). Nenhum e-mail é enviado.
// Nunca imprime senha, tokens nem valores de cookies.
//
// Uso: pnpm build && pnpm start -p 3100
//      node supabase/tests/signup-e2e.mjs http://localhost:3100 .
// =====================================================================
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

const base = process.argv[2] ?? "http://localhost:3100";
const dir = process.argv[3] ?? process.cwd();
const manifest = JSON.parse(fs.readFileSync(path.join(dir, ".next/server/server-reference-manifest.json"), "utf8"));
const idOf = (name) => Object.entries(manifest.node).find(([, v]) => v.exportedName === name)?.[0];

const UA = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1";
const jar = new Map();
const store = (res) => {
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
  const res = await fetch(base + page, {
    method: "POST", redirect: "manual",
    headers: { "user-agent": UA, accept: "text/x-component", "next-action": idOf(name), "content-type": "text/plain;charset=UTF-8", origin: base, cookie: cookie() },
    body: JSON.stringify(args),
  });
  store(res);
  const body = await res.text();
  return { status: res.status, result: body.match(/\{"ok":(?:[^{}]|\{[^{}]*\})*\}/)?.[0] ?? "", redirect: res.headers.get("x-action-redirect") };
}

async function nav(p) {
  let url = base + p;
  const hops = [];
  for (let i = 0; i < 6; i++) {
    const res = await fetch(url, { redirect: "manual", headers: { "user-agent": UA, cookie: cookie() } });
    store(res);
    hops.push(`${res.status} ${new URL(url).pathname}`);
    if (res.status >= 300 && res.status < 400) { url = new URL(res.headers.get("location"), url).href; continue; }
    const body = await res.text();
    return { status: res.status, hops, body, final: new URL(url).pathname, rscRedirect: body.match(/NEXT_REDIRECT;(?:replace|push);([^;]+);/)?.[1] };
  }
  return { status: 0, hops, body: "", final: "loop" };
}

const errorScreen = (b) => /Algo deu errado|Não foi possível carregar/.test(b);
const results = [];
const check = (name, ok, detail = "") => { results.push(ok); console.log(`${ok ? "PASSOU" : "FALHOU"}  ${name}${detail ? " — " + detail : ""}`); };
const dest = (r) => r.result.match(/"redirectTo":"([^"]+)"/)?.[1];

const email = `desenrola-e2e-motoboy-${Date.now()}@mailinator.com`;
const password = `E2e${crypto.randomBytes(9).toString("base64url")}9a`;
const account = { fullName: "E2E Cadastro Motoboy", phone: "(11) 91234-5678", email, password, passwordConfirm: password };

// 1) Cadastro.
const signup = await action("signUpAction", [{ role: "motoboy", account, consent: { acceptTerms: true } }], "/cadastro/motoboy");
check("cadastro: action 200 com destino, sem redirect interno", signup.status === 200 && !!dest(signup) && !signup.redirect, `HTTP ${signup.status}, destino ${dest(signup) ?? signup.result.slice(0, 120)}`);
check("cadastro: sessão aberta (cookies)", hasSession());

// 2) Primeiro acesso.
const welcome = await nav(dest(signup) ?? "/painel");
check(`${dest(signup)} carrega o formulário do perfil`, welcome.status === 200 && !errorScreen(welcome.body) && /perfil profissional/i.test(welcome.body), welcome.hops.join(" → "));

// 3) Perfil profissional.
const profile = await action("saveCourierProfileAction", [
  { displayName: "E2E Motoboy", birthDate: "1995-05-10", state: "SP", city: "São Paulo", neighborhood: "Pinheiros", showPhone: false, showWhatsapp: false },
  { redirectTo: "/motoboy" },
], "/bem-vindo");
check("perfil profissional salvo", profile.status === 200 && dest(profile) === "/motoboy", `HTTP ${profile.status}, ${dest(profile) ?? profile.result.slice(0, 120)}`);

// 4) Área do motoboy e páginas internas.
for (const p of ["/motoboy", "/motoboy/perfil", "/motoboy/oportunidades", "/motoboy/notificacoes", "/painel"]) {
  const r = await nav(p);
  check(`${p} carrega`, r.status === 200 && !errorScreen(r.body) && (p !== "/painel" || r.rscRedirect === "/motoboy"), r.hops.join(" → ") + (r.rscRedirect ? ` ⇒ ${r.rscRedirect}` : ""));
}

// 5) Nova tentativa com o mesmo e-mail: não duplica.
const saved = new Map(jar); jar.clear();
const again = await action("signUpAction", [{ role: "motoboy", account, consent: { acceptTerms: true } }], "/cadastro/motoboy");
check("nova tentativa com o mesmo e-mail é recusada sem duplicar", again.status === 200 && /"ok":false/.test(again.result) && /user_already_exists|email_exists/.test(again.result), again.result.replace(email, "[email]").slice(0, 160));
jar.clear(); saved.forEach((v, k) => jar.set(k, v));

// 6) Logout.
const out = await fetch(base + "/auth/sair", { method: "POST", redirect: "manual", headers: { "user-agent": UA, cookie: cookie(), origin: base, "sec-fetch-site": "same-origin" } });
store(out);
check("logout 303 e sem sessão", out.status === 303 && !hasSession(), `${out.status}`);
const blocked = await nav("/motoboy");
check("/motoboy após logout → /entrar", blocked.final === "/entrar", blocked.hops.join(" → "));

// 7) Login de novo: vai direto para a área (perfil completo).
const login = await action("signInAction", [{ email, password }], "/entrar");
check("login devolve /motoboy", dest(login) === "/motoboy", dest(login) ?? login.result.slice(0, 120));
const home = await nav("/motoboy");
check("/motoboy após login", home.status === 200 && !errorScreen(home.body), home.hops.join(" → "));

process.exit(results.every(Boolean) ? 0 : 1);
