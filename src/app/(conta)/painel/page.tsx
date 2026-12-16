import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ArrowRight, LogOut, Motorbike, Store, UserRound } from "lucide-react";
import { ErrorState, Spinner } from "@/components/ui/states";
import { ButtonLink } from "@/components/ui/button";
import { roleLabels } from "@/config/navigation";
import { getOnboardingState, requireSession, type Profile } from "@/lib/auth/dal";
import { ACTIVE_SESSION_NOTICE, ONBOARDING_ROUTE, roleHome, type AppRole } from "@/lib/auth/routes";

export const metadata: Metadata = { title: "Painel" };

const roleIcons = { motoboy: Motorbike, lojista: Store, admin: UserRound } as const;

/** Decide o destino com o papel REAL (banco), não com o metadata do token. */
async function DashboardRouter({ searchParams }: { searchParams: PageProps<"/painel">["searchParams"] }) {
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
  const home = onboarding.complete ? roleHome[profile.role] : ONBOARDING_ROUTE;

  const { aviso, perfil } = await searchParams;
  const wanted = perfil === "motoboy" || perfil === "lojista" || perfil === "admin" ? perfil : null;
  // Aviso só quando a pessoa tentou abrir outro perfil, o cadastro ou o login com a conta aberta.
  if (aviso === ACTIVE_SESSION_NOTICE && wanted !== profile.role) {
    return <ActiveSession profile={profile} email={session.email} wanted={wanted} home={home} />;
  }
  redirect(home);
}

/**
 * Cada conta tem um único perfil (motoboy OU lojista), definido no cadastro e guardado no banco.
 * Esta tela substitui o redirecionamento silencioso que fazia "Sou motoboy" e "Sou lojista"
 * levarem ao mesmo painel quando já havia uma conta aberta no aparelho.
 */
function ActiveSession({ profile, email, wanted, home }: { profile: Profile; email: string | null; wanted: AppRole | null; home: string }) {
  const Icon = roleIcons[profile.role];
  const current = roleLabels[profile.role].toLowerCase();
  const other = wanted && wanted !== "admin" ? wanted : null;
  return (
    <div className="flex flex-col items-center gap-5 rounded-card border border-line bg-white px-6 py-10 text-center shadow-card">
      <span className="grid size-16 place-items-center rounded-2xl bg-brand-50 text-brand"><Icon className="size-8" aria-hidden /></span>
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl font-bold">Você já está conectado como {current}</h1>
        <p className="max-w-md text-sm text-muted">
          {email ? <>Conta <strong className="break-all text-ink">{email}</strong>. </> : null}
          Cada conta do Desenrola tem um único perfil.
          {other
            ? <> Para usar como {roleLabels[other].toLowerCase()}, saia desta conta e crie outra com um e-mail diferente.</>
            : <> Para entrar com outra conta, saia primeiro.</>}
        </p>
      </div>
      <div className="flex w-full max-w-sm flex-col gap-2">
        <ButtonLink href={home} fullWidth>Ir para o meu painel de {current} <ArrowRight className="size-4" aria-hidden /></ButtonLink>
        <form action="/auth/sair" method="post" className="w-full">
          <input type="hidden" name="next" value={other ? `/cadastro/${other}` : "/entrar"} />
          <button type="submit" className="inline-flex w-full items-center justify-center gap-2 rounded-control px-4 py-2.5 text-sm font-semibold text-ink ring-1 ring-line transition-colors hover:bg-ink/5">
            <LogOut className="size-4" aria-hidden />
            {other ? `Sair e criar conta de ${roleLabels[other].toLowerCase()}` : "Sair e entrar com outra conta"}
          </button>
        </form>
      </div>
    </div>
  );
}

export default function Page({ searchParams }: PageProps<"/painel">) {
  return (
    <Suspense fallback={<div className="grid flex-1 place-items-center"><Spinner label="Abrindo seu painel" /></div>}>
      <DashboardRouter searchParams={searchParams} />
    </Suspense>
  );
}
