import type { DemoStore } from "@/features/demo/data";

/** Situação comercial da loja fictícia (mesmos textos da área real; cenário demonstrativo). */
export function demoAccess(store: DemoStore): { label: string; detail: string } {
  if (store.billing) {
    return { label: "Assinatura ativa", detail: `Plano ${store.billing.plan} (cenário demonstrativo), ${store.billing.periodEndLabel}. Nenhuma cobrança acontece aqui.` };
  }
  return { label: "Sem assinatura", detail: "A loja fica oculta para motoboys e as funções de contratação ficam bloqueadas." };
}
