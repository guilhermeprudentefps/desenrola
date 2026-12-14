import { Suspense } from "react";
import { AppShell } from "@/components/layout/app-shell";
import { LoadingState, Skeleton } from "@/components/ui/states";
import { AccountSummary, RoleGate } from "@/features/account/session-parts";

// Área REAL (Fase 04B): exige login e papel "admin" lido do banco (DAL) + RLS.
// Contas admin não são criadas pelo cadastro (o banco recusa o papel no signup).
export default function Layout({ children }: LayoutProps<"/admin">) {
  return (
    <AppShell role="admin" account={<Suspense fallback={<Skeleton className="mb-2 h-9 bg-white/10" />}><AccountSummary /></Suspense>}>
      <Suspense fallback={<LoadingState />}>
        <RoleGate role="admin">{children}</RoleGate>
      </Suspense>
    </AppShell>
  );
}
