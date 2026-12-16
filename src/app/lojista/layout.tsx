import { Suspense } from "react";
import { LoadingState, Skeleton } from "@/components/ui/states";
import { AccountSummary, RoleGate } from "@/features/account/session-parts";
import { LojistaTopbar } from "@/features/account/lojista-topbar";
import { LojistaShell } from "@/features/lojista/shell/lojista-shell";
import { NotificationBell } from "@/features/notifications/notification-bell";

// Área REAL (Fase 04B): exige login e papel "lojista" lido do banco (DAL) + RLS.
// Casca própria de painel de gestão (LojistaShell); a versão demonstrativa fica em /demo/lojista.
export default function Layout({ children }: LayoutProps<"/lojista">) {
  return (
    <LojistaShell
      store={<Suspense fallback={<Skeleton className="h-10 w-full rounded-full" />}><LojistaTopbar /></Suspense>}
      bell={<Suspense fallback={null}><NotificationBell href="/lojista/notificacoes" /></Suspense>}
      account={<Suspense fallback={<Skeleton className="mb-2 h-9" />}><AccountSummary tone="light" /></Suspense>}
    >
      <Suspense fallback={<LoadingState />}>
        <RoleGate role="lojista">{children}</RoleGate>
      </Suspense>
    </LojistaShell>
  );
}
