"use client";

import { useRouter } from "next/navigation";
import { OpportunityEditor } from "@/features/opportunities/opportunity-editor";
import { BillingGate } from "./billing-gate";
import { useLojistaDemo } from "./lojista-demo-context";

/** Publicação na DEMONSTRAÇÃO (estado local; nada é enviado). */
export function OpportunityForm() {
  const router = useRouter();
  const { stores, currentStore, hasPaidAccess, publish } = useLojistaDemo();
  if (!hasPaidAccess(currentStore.id)) return <BillingGate storeName={currentStore.name} action="publicar oportunidades" storeCount={stores.length} />;
  return (
    <OpportunityEditor
      // `key` reinicia o formulário quando a loja ativa muda (região padrão = região da loja).
      key={currentStore.id}
      storeId={currentStore.id}
      storeName={currentStore.name}
      cancelHref="/demo/lojista/oportunidades"
      defaultValues={{
        modality: "fixo", shift: "", remuneration: "", payDaily: "", payPerKm: "", description: "",
        state: currentStore.state, city: currentStore.city, neighborhood: currentStore.neighborhood,
      }}
      onSubmit={(values) => { publish(values); router.push("/demo/lojista/oportunidades"); }}
    />
  );
}
