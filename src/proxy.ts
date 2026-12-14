import { NextResponse, type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/proxy";
import {
  DASHBOARD_ROUTER, LOGIN_ROUTE, guestOnlyPrefixes, matchesPrefix, protectedPrefixes, roleHome,
} from "@/lib/auth/routes";

/**
 * Proxy (antigo middleware): renova a sessão e faz redirecionamentos OTIMISTAS.
 * A autorização de verdade acontece na DAL (papel lido do banco) e no RLS do Postgres.
 */
export async function proxy(request: NextRequest) {
  const { response, claims } = await updateSession(request);
  const { pathname, search } = request.nextUrl;

  const redirectTo = (path: string, params?: Record<string, string>) => {
    const url = request.nextUrl.clone();
    url.pathname = path;
    url.search = "";
    Object.entries(params ?? {}).forEach(([k, v]) => url.searchParams.set(k, v));
    const redirect = NextResponse.redirect(url);
    // Mantém os cookies de sessão renovados neste mesmo ciclo.
    response.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie));
    redirect.headers.set("Cache-Control", "private, no-store");
    return redirect;
  };

  if (!claims) {
    if (matchesPrefix(pathname, protectedPrefixes)) {
      if (pathname === "/redefinir-senha") return redirectTo("/esqueci-senha", { aviso: "link-expirado" });
      return redirectTo(LOGIN_ROUTE, { next: `${pathname}${search}` });
    }
    return response;
  }

  if (matchesPrefix(pathname, guestOnlyPrefixes)) return redirectTo(DASHBOARD_ROUTER);

  // Papel do metadata serve só para evitar uma ida desnecessária à página errada.
  // O metadata é editável pelo usuário: a DAL confere o papel real no banco.
  const hintedRole = (claims.user_metadata as { role?: unknown } | undefined)?.role;
  if (hintedRole === "motoboy" || hintedRole === "lojista") {
    const other = hintedRole === "motoboy" ? roleHome.lojista : roleHome.motoboy;
    if (matchesPrefix(pathname, [other])) return redirectTo(DASHBOARD_ROUTER);
  }

  return response;
}

export const config = {
  matcher: [
    // Tudo, exceto estáticos, imagens e metadados. A demonstração (/demo) também passa
    // pelo proxy apenas para manter a sessão renovada; ela não exige login.
    "/((?!_next/static|_next/image|favicon.ico|sitemap.xml|robots.txt|sw.js|manifest.webmanifest|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|txt|xml)$).*)",
  ],
};
