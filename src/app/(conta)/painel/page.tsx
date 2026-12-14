import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ErrorState, Spinner } from "@/components/ui/states";
import { getOnboardingState, requireSession } from "@/lib/auth/dal";
import { ONBOARDING_ROUTE, roleHome } from "@/lib/auth/routes";

export const metadata: Metadata = { title: "Painel" };

/** Decide o destino com o papel REAL (banco), não com o metadata do token. */
async function DashboardRouter() {
  const session = await requireSession();
  const profile = session.profile;

  if (!profile || profile.status !== "ativo") {
    return (
      <ErrorState
        title="Conta indisponível"
        description="Não encontramos um perfil ativo para este acesso. Se a conta foi suspensa ou está em exclusão, fale com o suporte. Use “Sair” no topo para entrar com outra conta."
      />
    );
  }

  const onboarding = await getOnboardingState(profile);
  redirect(onboarding.complete ? roleHome[profile.role] : ONBOARDING_ROUTE);
}

export default function Page() {
  return (
    <Suspense fallback={<div className="grid flex-1 place-items-center"><Spinner label="Abrindo seu painel" /></div>}>
      <DashboardRouter />
    </Suspense>
  );
}
