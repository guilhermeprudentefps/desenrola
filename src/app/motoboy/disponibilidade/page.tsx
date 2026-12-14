import type { Metadata } from "next";
import { Eye, Search, ShieldCheck } from "lucide-react";
import { redirect } from "next/navigation";
import { PageHeader } from "@/components/layout/page-header";
import { LiveAvailability } from "@/features/account/live-availability";
import { getMyCourierProfile } from "@/features/account/queries";
import { requireRole } from "@/lib/auth/dal";
import { ONBOARDING_ROUTE } from "@/lib/auth/routes";
import { formatRelativeTime } from "@/lib/utils/text";

export const metadata: Metadata = { title: "Disponibilidade — Motoboy" };

const facts = [
  { icon: Search, title: "Aparece na busca", text: "Lojistas com assinatura ativa podem filtrar só motoboys disponíveis na região." },
  { icon: Eye, title: "Você controla", text: "Ligue quando quiser trabalhar e desligue quando estiver ocupado. A mudança vale na hora." },
  { icon: ShieldCheck, title: "Sem localização exata", text: "A busca usa só UF, cidade e bairro do seu perfil. Nunca o seu endereço." },
];

export default async function Page() {
  const { profile } = await requireRole("motoboy");
  const courier = await getMyCourierProfile(profile.id);
  if (!courier) redirect(ONBOARDING_ROUTE);

  return (
    <>
      <PageHeader title="Disponibilidade" description="Avise às lojas da região quando você está pronto para trabalhar." />
      <LiveAvailability isAvailable={courier.is_available} changedLabel={formatRelativeTime(courier.availability_changed_at)} />
      <ul className="mt-6 grid gap-4 sm:grid-cols-3">
        {facts.map(({ icon: Icon, title, text }) => (
          <li key={title} className="rounded-card border border-line bg-white p-5 shadow-card">
            <span className="grid size-10 place-items-center rounded-xl bg-brand-50 text-brand"><Icon className="size-5" aria-hidden /></span>
            <h2 className="mt-3 font-semibold">{title}</h2>
            <p className="mt-1 text-sm text-muted">{text}</p>
          </li>
        ))}
      </ul>
    </>
  );
}
