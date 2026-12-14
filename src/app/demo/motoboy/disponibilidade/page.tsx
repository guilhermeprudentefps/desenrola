import type { Metadata } from "next";
import { Eye, Search, ShieldCheck } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { DemoNotice } from "@/features/demo/demo-notice";
import { AvailabilityPanel } from "@/features/motoboy/availability";

export const metadata: Metadata = { title: "Disponibilidade — Motoboy" };

const facts = [
  { icon: Search, title: "Aparece na busca", text: "Lojistas com assinatura ativa podem filtrar só motoboys disponíveis na região." },
  { icon: Eye, title: "Você controla", text: "Ligue quando quiser trabalhar e desligue quando estiver ocupado. A mudança vale na hora." },
  { icon: ShieldCheck, title: "Sem localização exata", text: "A busca usa só UF, cidade e bairro do seu perfil. Nunca o seu endereço." },
];

export default function Page() {
  return (
    <>
      <PageHeader title="Disponibilidade" description="Avise às lojas da região quando você está pronto para trabalhar." />
      <DemoNotice>A alteração vale só nesta sessão e não é enviada ao servidor.</DemoNotice>
      <AvailabilityPanel />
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
