import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { LOGIN_ROUTE, signOutDestinations } from "@/lib/auth/routes";
import { logServerError, logServerWarning } from "@/lib/observability/log";

/**
 * Logout por formulário (POST) com navegação completa: o navegador recebe 303 para /entrar
 * com os cookies de sessão apagados na mesma resposta. Funciona sem JavaScript e não depende
 * do redirecionamento interno de Server Actions. Só aceita POST da própria origem.
 */
export async function POST(request: NextRequest) {
  const fetchSite = request.headers.get("sec-fetch-site");
  const origin = request.headers.get("origin");
  const crossSite = fetchSite === "cross-site" || (origin !== null && origin !== "null" && new URL(origin).host !== request.nextUrl.host);
  if (crossSite) {
    logServerWarning("auth.signOut.rejected", { reason: "cross-site", fetchSite: fetchSite ?? undefined });
    return new NextResponse(null, { status: 403 });
  }

  try {
    const supabase = await createClient();
    // scope "local": encerra esta sessão (os outros aparelhos continuam logados).
    const { error } = await supabase.auth.signOut({ scope: "local" });
    if (error) logServerError("auth.signOut", error);
  } catch (err) {
    logServerError("auth.signOut", err);
  }

  // Destino opcional (ex.: "Sair e criar conta de motoboy"), só da lista fechada.
  let next: string = LOGIN_ROUTE;
  try {
    const form = await request.formData();
    const value = form.get("next");
    if (typeof value === "string" && (signOutDestinations as readonly string[]).includes(value)) next = value;
  } catch {
    /* corpo ausente ou inválido: usa /entrar */
  }
  const target = next === LOGIN_ROUTE ? `${LOGIN_ROUTE}?aviso=saiu` : next;
  const response = NextResponse.redirect(new URL(target, request.nextUrl.origin), 303);
  response.headers.set("Cache-Control", "private, no-store");
  // Garante a limpeza dos cookies de sessão mesmo se o Supabase não respondeu.
  for (const c of request.cookies.getAll()) {
    if (/^sb-.+-auth-token(\.\d+)?$/.test(c.name)) response.cookies.set(c.name, "", { path: "/", maxAge: 0 });
  }
  return response;
}
