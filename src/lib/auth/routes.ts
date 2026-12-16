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

/**
 * Quem já está logado e abre cadastro/login, ou a área de outro perfil, vai para o painel
 * com este aviso: a tela explica que cada conta tem um único perfil e oferece sair.
 * `perfil` = o perfil que a pessoa tentou abrir (quando dá para saber).
 */
export const ACTIVE_SESSION_NOTICE = "conta-ativa";

export function activeSessionUrl(wanted?: "motoboy" | "lojista" | "admin" | null) {
  const params = new URLSearchParams({ aviso: ACTIVE_SESSION_NOTICE });
  if (wanted) params.set("perfil", wanted);
  return `${DASHBOARD_ROUTER}?${params.toString()}`;
}

/** Perfil pretendido a partir do caminho (cadastro específico ou área). */
export function wantedRoleFromPath(pathname: string): "motoboy" | "lojista" | "admin" | null {
  if (pathname === "/cadastro/motoboy" || pathname === roleHome.motoboy || pathname.startsWith(`${roleHome.motoboy}/`)) return "motoboy";
  if (pathname === "/cadastro/lojista" || pathname === roleHome.lojista || pathname.startsWith(`${roleHome.lojista}/`)) return "lojista";
  if (pathname === roleHome.admin || pathname.startsWith(`${roleHome.admin}/`)) return "admin";
  return null;
}

/** Destinos permitidos depois de "Sair" (formulário de logout). */
export const signOutDestinations = ["/entrar", "/cadastro", "/cadastro/motoboy", "/cadastro/lojista"] as const;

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
