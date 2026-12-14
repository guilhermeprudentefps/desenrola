import { Suspense } from "react";
import { AppShell } from "@/components/layout/app-shell";
import { LoadingState, Skeleton } from "@/components/ui/states";
import { AccountSummary, RoleGate } from "@/features/account/session-parts";
import { LojistaTopbar } from "@/features/account/lojista-topbar";
import { NotificationBell } from "@/features/notifications/notification-bell";

// Área REAL (Fase 04B): exige login e papel "lojista" lido do banco (DAL) + RLS.
// A versão demonstrativa fica em /demo/lojista.
export default function Layout({ children }: LayoutProps<"/lojista">) {
  return (
    <AppShell role="lojista" topbar={
        <div className="flex items-center gap-1">
          <Suspense fallback={<Skeleton className="h-10 w-48 rounded-full" />}><LojistaTopbar /></Suspense>
          <Suspense fallback={null}><NotificationBell href="/lojista/notificacoes" /></Suspense>
        </div>
      } account={<Suspense fallback={<Skeleton className="mb-2 h-9 bg-white/10" />}><AccountSummary /></Suspense>}>
      <Suspense fallback={<LoadingState />}>
        <RoleGate role="lojista">{children}</RoleGate>
      </Suspense>
    </AppShell>
  );
}
