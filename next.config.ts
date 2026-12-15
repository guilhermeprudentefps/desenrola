import type { NextConfig } from "next";

/**
 * URL pública fornecida pela hospedagem durante o build, usada quando NEXT_PUBLIC_SITE_URL não
 * foi definida. Netlify: `CONTEXT` = production → `URL` (domínio principal do site); deploy
 * previews e branches → `DEPLOY_PRIME_URL`. Fica embutida no build (é pública, não é segredo).
 */
const platformSiteUrl = process.env.NETLIFY
  ? (process.env.CONTEXT === "production" ? process.env.URL : process.env.DEPLOY_PRIME_URL || process.env.URL) ?? ""
  : "";

const nextConfig: NextConfig = {
  env: { DESENROLA_PLATFORM_SITE_URL: platformSiteUrl },
  cacheComponents: true,
  partialPrefetching: true,
  experimental: {
    // Detecta queda de conexão e repete navegações/Server Actions ao voltar (aviso: OfflineBanner).
    useOffline: true,
  },
  poweredByHeader: false,
  async headers() {
    return [
      {
        // Cabeçalhos de segurança básicos para todas as rotas. HSTS fica a cargo da hospedagem
        // (só faz sentido com HTTPS no domínio final; ver docs/DEPLOY.md).
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
        ],
      },
      {
        source: "/sw.js",
        headers: [
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Content-Security-Policy", value: "default-src 'self'; script-src 'self'" },
        ],
      },
    ];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
