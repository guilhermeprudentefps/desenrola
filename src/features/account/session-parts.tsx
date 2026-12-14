import type { ReactNode } from "react";
import { getSession, requireRole } from "@/lib/auth/dal";
import type { AppRole } from "@/lib/auth/routes";

/**
 * Guarda de área (servidor): confere sessão, papel no banco e cadastro completo.
 * Cada página repete requireRole (deduplicado por requisição) como defesa em profundidade;
 * os dados em si continuam protegidos pelo RLS.
 */
export async function RoleGate({ role, children }: { role: AppRole; children: ReactNode }) {
  await requireRole(role);
  return <>{children}</>;
}

/** Nome e e-mail do usuário logado (sidebar). */
export async function AccountSummary() {
  const session = await getSession();
  if (!session) return null;
  return (
    <div className="mb-1 min-w-0">
      <p className="truncate text-sm font-semibold">{session.profile?.fullName ?? "Sua conta"}</p>
      {session.email && <p className="truncate text-xs text-ice/50">{session.email}</p>}
    </div>
  );
}
