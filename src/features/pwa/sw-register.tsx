"use client";

import { useEffect } from "react";

/** Registra o service worker só em produção (em dev o cache de estáticos atrapalharia o HMR). */
export function ServiceWorkerRegister() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" }).catch(() => {
      /* sem SW o app funciona normalmente, só sem a página offline */
    });
  }, []);
  return null;
}
