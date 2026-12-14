/**
 * URL pública do site para SEO (metadataBase, sitemap, robots, Open Graph).
 * Em produção defina NEXT_PUBLIC_SITE_URL (ex.: https://seu-dominio). Sem ela, usa localhost
 * e o build continua funcionando (útil em pré-visualizações).
 */
export function publicSiteUrl(): string {
  const raw = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  const vercelHost = process.env.VERCEL_BRANCH_URL || process.env.VERCEL_URL;
  const fallback = vercelHost ? `https://${vercelHost}` : "http://localhost:3000";
  return (raw || fallback).replace(/\/+$/, "");
}

export const siteInfo = {
  name: "Desenrola",
  tagline: "Mais que entregas. São oportunidades.",
  description: "Conexão profissional entre estabelecimentos que trabalham com delivery e motoboys da mesma região.",
  locale: "pt_BR",
} as const;
