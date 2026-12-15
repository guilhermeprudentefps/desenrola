import "server-only";
import { getPublicEnv } from "@/lib/env";
import { platformSiteUrl } from "./platform-url";

/**
 * URL base para links enviados por e-mail (confirmação e recuperação).
 * Vem da configuração ou da hospedagem (Netlify/Vercel), nunca do cabeçalho Host da requisição.
 * O Supabase também só aceita destinos presentes na lista de Redirect URLs do projeto.
 * Devolve `null` quando não há como saber a URL (as actions registram e avisam, sem lançar).
 */
export function getSiteUrl(): string | null {
  const fromEnv = getPublicEnv().NEXT_PUBLIC_SITE_URL;
  if (fromEnv) return fromEnv.replace(/\/+$/, "");
  const fromPlatform = platformSiteUrl();
  if (fromPlatform) return fromPlatform;
  if (process.env.NODE_ENV !== "production") return "http://localhost:3000";
  return null;
}

export function authCallbackUrl(next: string): string | null {
  const base = getSiteUrl();
  return base ? `${base}/auth/callback?next=${encodeURIComponent(next)}` : null;
}
