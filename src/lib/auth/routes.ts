/**
 * Regras de rota da autenticação (sem dependências de servidor: usadas pelo proxy,
 * pelas Server Actions e pelos componentes).
 */
export type AppRole = "motoboy" | "lojista" | "admin";

/** Área principal de cada papel. */
export const roleHome: Record<AppRole, string> = {
  motoboy: "/motoboy",
  lojista: "/lojista",
  admin: "/admin",
};

/** Distribui o usuário logado para a área certa (resolve papel e cadastro no servidor). */
export const DASHBOARD_ROUTER = "/painel";
export const LOGIN_ROUTE = "/entrar";
export const ONBOARDING_ROUTE = "/bem-vindo";

/** Prefixos que exigem sessão. A autorização real (papel no banco + RLS) fica na DAL. */
export const protectedPrefixes = ["/motoboy", "/lojista", "/admin", DASHBOARD_ROUTER, ONBOARDING_ROUTE, "/redefinir-senha"];

/** Páginas só para visitantes: com sessão ativa, o proxy manda para o painel. */
export const guestOnlyPrefixes = [LOGIN_ROUTE, "/cadastro", "/esqueci-senha"];

export function matchesPrefix(pathname: string, prefixes: readonly string[]) {
  return prefixes.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

/**
 * Aceita só caminhos internos ("/x"), nunca URLs absolutas ou "//host" (open redirect).
 */
export function safeNextPath(value: unknown, fallback = DASHBOARD_ROUTER): string {
  if (typeof value !== "string" || value.length === 0 || value.length > 512) return fallback;
  if (!value.startsWith("/") || value.startsWith("//") || value.includes("\\")) return fallback;
  try {
    const url = new URL(value, "http://local.invalid");
    // Normalizações como "/a/../..//host" podem virar "//host" (URL relativa ao protocolo).
    if (url.origin !== "http://local.invalid" || url.pathname.startsWith("//")) return fallback;
    return `${url.pathname}${url.search}`;
  } catch {
    return fallback;
  }
}
