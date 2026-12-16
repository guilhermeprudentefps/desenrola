import { Suspense, type ReactNode } from "react";
import { AppShell } from "@/components/layout/app-shell";
import { LoadingState, Skeleton } from "@/components/ui/states";
import { AccountSummary } from "@/features/account/session-parts";
import { requireRole } from "@/lib/auth/dal";

// Área REAL (Fase 04B): exige login e papel "admin" lido do banco (DAL) + RLS.
// Contas admin não são criadas pelo cadastro (o banco recusa o papel no signup).
//
// A autorização acontece ANTES de renderizar qualquer parte administrativa: o shell
// estático (pré-renderizado e servido a todos) contém só um carregamento neutro. Menu,
// navegação e conteúdo do admin só são enviados depois que o servidor confirma o papel.
// Motoboy e lojista já são desviados no proxy; aqui está a garantia definitiva.
export default function Layout({ children }: LayoutProps<"/admin">) {
  return (
    <Suspense fallback={<LoadingState />}>
      <AdminArea>{children}</AdminArea>
    </Suspense>
  );
}

async function AdminArea({ children }: { children: ReactNode }) {
  await requireRole("admin");
  return (
    <AppShell role="admin" account={<Suspense fallback={<Skeleton className="mb-2 h-9 bg-white/10" />}><AccountSummary /></Suspense>}>
      <Suspense fallback={<LoadingState />}>{children}</Suspense>
    </AppShell>
  );
}
