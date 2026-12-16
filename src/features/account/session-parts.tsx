import type { ReactNode } from "react";
import { unstable_rethrow } from "next/navigation";
import { logServerError } from "@/lib/observability/log";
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
export async function AccountSummary({ tone = "dark" }: { tone?: "dark" | "light" } = {}) {
  // Fica no layout (fora do error.tsx da área): falha aqui só esconde o nome.
  let session: Awaited<ReturnType<typeof getSession>>;
  try {
    session = await getSession();
  } catch (err) {
    unstable_rethrow(err);
    logServerError("layout.accountSummary", err);
    return null;
  }
  if (!session) return null;
  return (
    <div className="mb-1 min-w-0">
      <p className="truncate text-sm font-semibold">{session.profile?.fullName ?? "Sua conta"}</p>
      {session.email && <p className={tone === "light" ? "truncate text-xs text-muted" : "truncate text-xs text-ice/50"}>{session.email}</p>}
    </div>
  );
}
