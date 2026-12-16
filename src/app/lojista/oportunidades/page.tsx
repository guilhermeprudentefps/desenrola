import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Plus } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { ButtonLink } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import { getCurrentStore } from "@/features/account/queries";
import { StoreOpportunityList } from "@/features/opportunities/live-forms";
import { getStoreOpportunities } from "@/features/opportunities/queries";
import { getInterestCountsByOpportunity } from "@/features/interests/queries";
import { requireRole } from "@/lib/auth/dal";
import { ONBOARDING_ROUTE } from "@/lib/auth/routes";

export const metadata: Metadata = { title: "Minhas oportunidades — Lojista" };

export default async function Page({ searchParams }: PageProps<"/lojista/oportunidades">) {
  await requireRole("lojista");
  const { current: store } = await getCurrentStore();
  if (!store) redirect(ONBOARDING_ROUTE);
  const published = (await searchParams).publicada;
  const [opportunities, interested] = await Promise.all([getStoreOpportunities(store.id, store.name), store.paid ? getInterestCountsByOpportunity(store.id) : Promise.resolve({} as Record<string, number>)]);
  const highlighted = typeof published === "string" ? opportunities.find((o) => o.id === published) : undefined;

  return (
    <>
      <PageHeader
        title="Minhas oportunidades"
        description={`Oportunidades de ${store.name}, por status. Toda edição fica no histórico; encerradas e expiradas não reabrem, e republicar cria uma nova.`}
        action={store.paid ? <ButtonLink href="/lojista/oportunidades/nova"><Plus className="size-4" aria-hidden /> Criar oportunidade</ButtonLink> : undefined}
      />
      {highlighted && (
        <Notice tone="success" title={highlighted.republishedFrom ? "Oportunidade republicada" : "Oportunidade publicada"} className="mb-6">
          Motoboys da região já podem vê-la, e quem está na fila de interesse da loja foi avisado.
        </Notice>
      )}
      {!store.paid && (
        <Notice tone="warning" title={`${store.name} está sem assinatura`} className="mb-6">
          Sem assinatura a loja fica oculta e não publica nem republica. Encerrar uma oportunidade continua permitido.
        </Notice>
      )}
      <StoreOpportunityList opportunities={opportunities} paid={store.paid} highlightId={highlighted?.id} interested={interested} />
    </>
  );
}
