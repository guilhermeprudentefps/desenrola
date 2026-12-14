import type { MetadataRoute } from "next";
import { legalDocuments } from "@/config/legal";
import { publicSiteUrl } from "@/config/site";

export default function sitemap(): MetadataRoute.Sitemap {
  const base = publicSiteUrl();
  return [
    { url: `${base}/`, changeFrequency: "weekly", priority: 1 },
    { url: `${base}/cadastro/lojista`, changeFrequency: "monthly", priority: 0.8 },
    { url: `${base}/cadastro/motoboy`, changeFrequency: "monthly", priority: 0.8 },
    { url: `${base}/entrar`, changeFrequency: "yearly", priority: 0.3 },
    ...legalDocuments.map((d) => ({ url: `${base}/${d.slug}`, lastModified: d.updatedAt, changeFrequency: "monthly" as const, priority: 0.2 })),
  ];
}
