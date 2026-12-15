/**
 * URL do site informada pela hospedagem, sem barra final, ou `undefined`.
 * Ordem: valor embutido no build (next.config `env`) → variáveis do Netlify em tempo de execução
 * → Vercel. Nunca vem do cabeçalho Host da requisição (evita host header injection).
 */
export function platformSiteUrl(): string | undefined {
  const candidates = [
    process.env.DESENROLA_PLATFORM_SITE_URL,
    process.env.NETLIFY ? (process.env.CONTEXT === "production" ? process.env.URL : process.env.DEPLOY_PRIME_URL || process.env.URL) : undefined,
    process.env.VERCEL && (process.env.VERCEL_BRANCH_URL || process.env.VERCEL_URL) ? `https://${process.env.VERCEL_BRANCH_URL || process.env.VERCEL_URL}` : undefined,
  ];
  for (const c of candidates) {
    const value = c?.trim();
    if (!value) continue;
    try {
      const url = new URL(value);
      if (url.protocol === "https:" || url.hostname === "localhost") return url.origin;
    } catch {
      /* ignora valor inválido e tenta o próximo */
    }
  }
  return undefined;
}
