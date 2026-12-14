import { Suspense } from "react";
import { Lightbulb } from "lucide-react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LoadingState } from "@/components/ui/states";
import { Badge } from "@/components/ui/badge";
import { CourierProfileForm, StoreCreateForm } from "@/features/account/profile-forms";
import { getOnboardingState, requireProfile } from "@/lib/auth/dal";
import { roleHome } from "@/lib/auth/routes";
import { JourneyProgress } from "@/features/onboarding/journey";

export const metadata: Metadata = { title: "Complete seu cadastro" };

/** Primeiro acesso: perfil profissional (motoboy) ou primeira loja (lojista). */
async function Onboarding() {
  const { profile } = await requireProfile();
  if (profile.role === "admin") redirect(roleHome.admin);
  const state = await getOnboardingState(profile);
  if (state.complete) redirect(roleHome[profile.role]);

  const firstName = profile.fullName.split(" ")[0];

  return (
    <>
      <JourneyProgress role={profile.role} current={2} className="mb-8" />
      <Badge tone={profile.role === "motoboy" ? "success" : "brand"} className="self-start">E-mail confirmado</Badge>
      <h1 className="mt-3 text-3xl font-bold tracking-tight">Olá, {firstName}!</h1>
      {profile.role === "motoboy" ? (
        <>
          <p className="mt-2 text-muted">
            Falta só o seu perfil profissional. É ele que os lojistas encontram na busca por região.
          </p>
          <Tips items={[
            "Use um nome de exibição que os lojistas reconheçam (ex.: Rafael S.).",
            "Escolha a cidade e o bairro onde você quer trabalhar, não o endereço de casa.",
            "Os canais de contato começam desligados. Ligue só os que você quer que as lojas recebam.",
            "Depois, no perfil, você pode adicionar foto e habilidades.",
          ]} />
          <div className="rounded-card border border-line bg-white p-5 shadow-card sm:p-8">
            <CourierProfileForm
              mode="onboarding"
              defaultValues={{ displayName: "", birthDate: "", state: "", city: "", neighborhood: "", showPhone: false, showWhatsapp: false }}
            />
          </div>
        </>
      ) : (
        <>
          <p className="mt-2 text-muted">
            Cadastre sua primeira loja. Ela só fica visível para motoboys depois que você ativar um plano.
          </p>
          <Tips items={[
            "Use o nome que aparece na fachada; é assim que os motoboys reconhecem a loja.",
            "A região (cidade e bairro) define quais motoboys aparecem na sua busca.",
            "Logo e fotos da fachada podem ser enviados depois, em Minhas lojas.",
            "Tem mais de uma unidade? Cadastre as outras depois, na mesma conta.",
          ]} />
          <div className="rounded-card border border-line bg-white p-5 shadow-card sm:p-8">
            <StoreCreateForm redirectTo="/lojista" />
          </div>
        </>
      )}
    </>
  );
}

function Tips({ items }: { items: string[] }) {
  return (
    <ul className="mt-5 mb-8 grid gap-2 rounded-2xl bg-white/60 p-4 text-sm ring-1 ring-line sm:grid-cols-2">
      {items.map((t) => (
        <li key={t} className="flex gap-2 text-muted"><Lightbulb className="mt-0.5 size-4 shrink-0 text-brand" aria-hidden />{t}</li>
      ))}
    </ul>
  );
}

export default function Page() {
  return (
    <Suspense fallback={<LoadingState label="Carregando seu cadastro" />}>
      <Onboarding />
    </Suspense>
  );
}
