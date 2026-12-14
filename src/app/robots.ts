import type { MetadataRoute } from "next";
import { publicSiteUrl } from "@/config/site";

/** Só as páginas públicas são indexáveis. Áreas logadas, autenticação e demonstração ficam fora. */
export default function robots(): MetadataRoute.Robots {
  const base = publicSiteUrl();
  const isProd = process.env.VERCEL_ENV ? process.env.VERCEL_ENV === "production" : process.env.DESENROLA_INDEXAVEL === "1";
  return {
    rules: isProd
      ? {
          userAgent: "*",
          allow: "/",
          disallow: ["/lojista", "/motoboy", "/admin", "/painel", "/conta", "/bem-vindo", "/auth", "/demo", "/dev", "/redefinir-senha", "/offline"],
        }
      : { userAgent: "*", disallow: "/" },
    sitemap: `${base}/sitemap.xml`,
  };
}
