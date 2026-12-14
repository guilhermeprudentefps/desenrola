import type { MetadataRoute } from "next";

/** Manifesto do app instalável (identidade DESENROLA). */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "DESENROLA",
    short_name: "Desenrola",
    description: "Conexão profissional entre estabelecimentos com delivery e motoboys da mesma região.",
    lang: "pt-BR",
    dir: "ltr",
    start_url: "/painel",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#f5f5f5",
    theme_color: "#ff4d00",
    categories: ["business", "productivity"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-192.png", sizes: "192x192", type: "image/png", purpose: "maskable" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    // Atalho neutro: /painel encaminha cada papel para a sua área (atalhos por papel enviariam
    // lojistas para rotas de motoboy e vice-versa).
    shortcuts: [
      { name: "Meu painel", url: "/painel", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
    ],
    prefer_related_applications: false,
  };
}
