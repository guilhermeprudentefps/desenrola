"use client";

import { useOffline } from "next/offline";
import { WifiOff } from "lucide-react";

/**
 * Aviso persistente sem conexão. Com `experimental.useOffline`, navegações e Server Actions
 * ficam pendentes e são repetidas ao voltar a rede; o aviso deixa claro que o que está
 * na tela pode estar desatualizado.
 */
export function OfflineBanner() {
  const offline = useOffline();
  if (!offline) return null;
  return (
    <div role="status" className="sticky top-0 z-40 flex items-center justify-center gap-2 bg-ink px-4 py-2 text-center text-sm font-medium text-white">
      <WifiOff className="size-4 shrink-0" aria-hidden />
      Sem conexão. As informações na tela podem estar desatualizadas; ações serão enviadas quando a internet voltar.
    </div>
  );
}
