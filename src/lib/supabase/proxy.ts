import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { getPublicEnv } from "@/lib/env";
import { logServerError, safePath } from "@/lib/observability/log";
import type { Database } from "./database.types";

/**
 * Renova a sessão do Supabase a cada requisição (grava cookies atualizados na resposta)
 * e devolve as claims verificadas do JWT, ou `null` sem sessão.
 * Não consulta tabelas: decisões aqui são só otimistas.
 */
export async function updateSession(request: NextRequest) {
  const env = getPublicEnv();
  let response = NextResponse.next({ request });

  const supabase = createServerClient<Database>(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        Object.entries(headers ?? {}).forEach(([key, value]) => response.headers.set(key, value));
      },
    },
  });

  // Não coloque código entre a criação do cliente e getClaims(): é aqui que o token é renovado.
  try {
    const { data, error } = await supabase.auth.getClaims();
    // Sem sessão é o caso normal. Outros erros (refresh token inválido, rede) ficam registrados.
    if (error && error.name !== "AuthSessionMissingError") {
      logServerError("proxy.getClaims", error, { path: safePath(request.nextUrl.pathname) });
    }
    return { response, claims: data?.claims ?? null };
  } catch (err) {
    // Falha inesperada (ex.: rede até o Supabase): segue SEM sessão, o que mantém as rotas
    // protegidas bloqueadas (o proxy manda para o login) em vez de quebrar com erro 500.
    logServerError("proxy.getClaims", err, { path: safePath(request.nextUrl.pathname) });
    return { response, claims: null };
  }
}
