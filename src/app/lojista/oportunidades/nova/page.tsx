import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PageHeader } from "@/components/layout/page-header";
import { Notice } from "@/components/ui/notice";
import { getCurrentStore } from "@/features/account/queries";
import { BillingGate } from "@/features/lojista/billing-gate";
import { PublishOpportunityForm } from "@/features/opportunities/live-forms";
import { getOpportunity, isUnavailable } from "@/features/opportunities/queries";
import { requireRole } from "@/lib/auth/dal";
import { ONBOARDING_ROUTE } from "@/lib/auth/routes";
import type { OpportunityValues } from "@/lib/validations/opportunity";

export const metadata: Metadata = { title: "Criar oportunidade — Lojista" };

const money = (v: number | null) => (v === null ? "" : Number(v).toFixed(2).replace(".", ","));

export default async function Page({ searchParams }: PageProps<"/lojista/oportunidades/nova">) {
  await requireRole("lojista");
  const { stores, current: store } = await getCurrentStore();
  if (!store) redirect(ONBOARDING_ROUTE);

  const republicar = (await searchParams).republicar;
  // Republicação: só de oportunidade da loja ativa que já esteja encerrada/expirada (o banco confere de novo).
  const source = typeof republicar === "string" ? await getOpportunity(republicar) : null;
  const sourceOk = source && source.store_id === store.id && isUnavailable(source);

  const defaults: OpportunityValues = sourceOk
    ? {
        modality: source.modality, shift: source.shift, remuneration: source.remuneration,
        payDaily: money(source.pay_daily), payPerKm: money(source.pay_per_km), description: source.description ?? "",
        state: source.state, city: source.city, neighborhood: source.neighborhood,
      }
    : { modality: "fixo", shift: "", remuneration: "", payDaily: "", payPerKm: "", description: "", state: store.state, city: store.city, neighborhood: store.neighborhood };

  return (
    <>
      <PageHeader
        title={sourceOk ? "Republicar oportunidade" : "Criar oportunidade"}
        description={sourceOk ? "Cria uma NOVA oportunidade ligada à anterior, com os mesmos dados para você ajustar." : "Turno e remuneração são obrigatórios. Motoboys na fila de interesse da loja são avisados."}
      />
      {typeof republicar === "string" && !sourceOk && (
        <Notice tone="warning" className="mb-6">Só é possível republicar oportunidades encerradas ou expiradas da loja ativa. Preencha uma nova abaixo.</Notice>
      )}
      {store.paid ? (
        <PublishOpportunityForm key={store.id} storeId={store.id} storeName={store.name} defaultValues={defaults} republishedFrom={sourceOk ? source.id : undefined} />
      ) : (
        <BillingGate storeName={store.name} action="publicar oportunidades" storeCount={stores.length} storesHref="/lojista/lojas" />
      )}
    </>
  );
}
