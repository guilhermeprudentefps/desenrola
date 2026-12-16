/**
 * Situação comercial de uma loja, para exibição (quem decide de fato é o banco: RLS +
 * store_has_paid_access). Lê só os campos de getMyStores (`paid`, `plan`, `periodEnd`).
 */
export type AccessKind = "assinatura" | "sem_assinatura";

type StoreLike = { paid: boolean; plan: string | null; periodEnd: string | null };

const dateFmt = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeZone: "America/Sao_Paulo" });

export function storeAccess(store: StoreLike): { kind: AccessKind; label: string; detail: string; until: string | null } {
  if (store.paid) {
    const until = store.periodEnd ? dateFmt.format(new Date(store.periodEnd)) : null;
    return { kind: "assinatura", label: "Assinatura ativa", detail: until ? `Plano ${store.plan ?? ""} válido até ${until}.`.replace("  ", " ") : "Plano ativo.", until };
  }
  return { kind: "sem_assinatura", label: "Sem assinatura", detail: "A loja fica oculta para motoboys e as funções de contratação ficam bloqueadas.", until: null };
}
