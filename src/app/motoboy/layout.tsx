import { Suspense } from "react";
import { AppShell } from "@/components/layout/app-shell";
import { LoadingState, Skeleton } from "@/components/ui/states";
import { AccountSummary, RoleGate } from "@/features/account/session-parts";
import { NotificationBell } from "@/features/notifications/notification-bell";

// Área REAL (Fase 04B): exige login e papel "motoboy" lido do banco (DAL) + RLS.
// A versão demonstrativa fica em /demo/motoboy.
export default function Layout({ children }: LayoutProps<"/motoboy">) {
  return (
    <AppShell role="motoboy" topbar={<Suspense fallback={null}><NotificationBell href="/motoboy/notificacoes" /></Suspense>} account={<Suspense fallback={<Skeleton className="mb-2 h-9 bg-white/10" />}><AccountSummary /></Suspense>}>
      <Suspense fallback={<LoadingState />}>
        <RoleGate role="motoboy">{children}</RoleGate>
      </Suspense>
    </AppShell>
  );
}
