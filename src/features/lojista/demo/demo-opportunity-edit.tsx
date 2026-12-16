"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Briefcase } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/states";
import { OpportunityEditor } from "@/features/opportunities/opportunity-editor";
import { BillingGate } from "../billing-gate";
import { useLojistaDemo } from "../lojista-demo-context";
import { demoHref } from "./demo-shell-parts";

/** Edição de uma oportunidade ABERTA da loja fictícia (estado local; espelha a edição real). */
export function DemoOpportunityEdit() {
  const router = useRouter();
  const id = useSearchParams().get("id");
  const { stores, currentStore, opportunities, hasPaidAccess, update } = useLojistaDemo();
  const o = opportunities.find((x) => x.id === id && x.storeId === currentStore.id);
  const header = <PageHeader title="Editar oportunidade" description="Só oportunidades abertas podem ser editadas. Encerradas e expiradas não reabrem; republicar cria uma nova." />;

  if (!o) {
    return <>{header}<div className="rounded-card border border-line bg-white"><EmptyState icon={Briefcase} title="Oportunidade não encontrada" description="Ela não pertence à loja ativa desta demonstração." action={<ButtonLink href={demoHref("/oportunidades")} size="sm" variant="outline">Minhas oportunidades</ButtonLink>} /></div></>;
  }
  if (!hasPaidAccess(currentStore.id)) return <>{header}<BillingGate storeName={currentStore.name} action="editar oportunidades" storeCount={stores.length} storesHref={demoHref("/lojas")} /></>;
  if (o.status !== "aberta") {
    return <>{header}<div className="rounded-card border border-line bg-white"><EmptyState icon={Briefcase} title="Esta oportunidade não está aberta" description="Encerradas e expiradas não podem ser editadas. Use “Republicar” na lista para criar uma nova." action={<ButtonLink href={demoHref("/oportunidades")} size="sm" variant="outline">Minhas oportunidades</ButtonLink>} /></div></>;
  }

  return (
    <>
      {header}
      <OpportunityEditor
        key={o.id}
        storeId={currentStore.id}
        storeName={currentStore.name}
        submitLabel="Salvar alterações"
        cancelHref={demoHref("/oportunidades")}
        defaultValues={{
          modality: o.modality, shift: o.shift, remuneration: o.remuneration,
          payDaily: o.payDaily == null ? "" : String(o.payDaily).replace(".", ","), payPerKm: o.payPerKm == null ? "" : String(o.payPerKm).replace(".", ","),
          description: o.description, state: o.state, city: o.city, neighborhood: o.neighborhood,
        }}
        onSubmit={(values) => { if (update(o.id, values)) router.push(demoHref(`/oportunidades?editada=${o.id}`)); }}
      />
    </>
  );
}
