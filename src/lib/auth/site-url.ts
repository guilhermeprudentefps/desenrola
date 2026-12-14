import "server-only";
import { getPublicEnv } from "@/lib/env";

/**
 * URL base para links enviados por e-mail (confirmação e recuperação).
 * Vem da configuração, nunca do cabeçalho Host da requisição (evita host header injection).
 * O Supabase também só aceita destinos presentes na lista de Redirect URLs do projeto.
 */
export function getSiteUrl() {
  const fromEnv = getPublicEnv().NEXT_PUBLIC_SITE_URL;
  if (fromEnv) return fromEnv.replace(/\/+$/, "");
  const vercelHost = process.env.VERCEL_BRANCH_URL || process.env.VERCEL_URL;
  if (process.env.VERCEL && vercelHost) return `https://${vercelHost}`;
  if (process.env.NODE_ENV !== "production") return "http://localhost:3000";
  throw new Error("Defina NEXT_PUBLIC_SITE_URL para enviar links de autenticação.");
}

export function authCallbackUrl(next: string) {
  return `${getSiteUrl()}/auth/callback?next=${encodeURIComponent(next)}`;
}
