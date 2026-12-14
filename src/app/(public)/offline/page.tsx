import type { Metadata } from "next";
import { WifiOff } from "lucide-react";
import { LogoMark } from "@/components/shared/logo";
import { RetryButton } from "@/features/pwa/retry-button";

export const metadata: Metadata = { title: "Sem conexão", robots: { index: false } };

/** Página estática servida pelo service worker quando não há rede. Não exibe dados da conta. */
export default function Page() {
  return (
    <main className="grid min-h-dvh place-items-center bg-ice px-5 py-10">
      <div className="flex w-full max-w-sm flex-col items-center gap-5 rounded-panel border border-line bg-white p-8 text-center shadow-card">
        <LogoMark className="size-12" />
        <span className="grid size-14 place-items-center rounded-2xl bg-brand-50 text-brand"><WifiOff className="size-7" aria-hidden /></span>
        <div className="flex flex-col gap-2">
          <h1 className="text-xl font-extrabold tracking-tight">Você está sem conexão</h1>
          <p className="text-sm text-muted">
            Oportunidades, disponibilidade e notificações mudam o tempo todo. Para não mostrar informação desatualizada,
            o DESENROLA só exibe esses dados com internet.
          </p>
        </div>
        <RetryButton />
      </div>
    </main>
  );
}
