/**
 * Situação comercial de uma loja, para exibição (quem decide de fato é o banco: RLS +
 * store_has_paid_access). Lê só os campos comuns de getMyStores (`paid`, `plan`, `periodEnd`).
 * Campos opcionais (`accessStatus`, `demoUntil`) só existem com o mecanismo de demonstração,
 * que não faz parte do produto aprovado: são lidos por checagem de presença, sem depender dele.
 * `trialUntil` vem do teste gratuito global (proposta 20261224000100): acesso sem plano, sem selo
 * nem prioridade anual.
 */
export type AccessKind = "assinatura" | "teste_gratuito" | "demonstracao" | "sem_assinatura" | "nao_confirmado";

type StoreLike = { paid: boolean; plan: string | null; periodEnd: string | null };

const dateFmt = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeZone: "America/Sao_Paulo" });
/** O teste gratuito acaba numa hora exata (168 h após o início): mostra data e hora. */
export const trialEndFmt = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short", timeZone: "America/Sao_Paulo" });
export const TRIAL_LABEL = "Teste gratuito";

export function storeAccess(store: StoreLike): { kind: AccessKind; label: string; detail: string; until: string | null } {
  if ("accessStatus" in store && store.accessStatus === "unavailable") {
    return { kind: "nao_confirmado", label: "Acesso não confirmado", detail: "Não foi possível confirmar o acesso agora. As funções pagas ficam bloqueadas até a confirmação.", until: null };
  }
  // Assinatura tem precedência: quem assina vê o plano, mesmo que o teste ainda esteja valendo.
  const trialUntil = "trialUntil" in store && typeof store.trialUntil === "string" ? store.trialUntil : null;
  if (store.paid && !store.plan && trialUntil) {
    const until = trialEndFmt.format(new Date(trialUntil));
    return { kind: "teste_gratuito", label: TRIAL_LABEL, detail: `Funções pagas liberadas gratuitamente até ${until} (horário de Brasília). Não é uma assinatura e nada é cobrado. Depois disso, a loja precisa de um plano para continuar visível.`, until };
  }
  const demoUntil = "demoUntil" in store && typeof store.demoUntil === "string" ? store.demoUntil : null;
  if (store.paid && !store.plan && demoUntil) {
    const until = dateFmt.format(new Date(demoUntil));
    return { kind: "demonstracao", label: "Demonstração", detail: `Funções liberadas para teste até ${until}. Não é uma assinatura e nada é cobrado.`, until };
  }
  if (store.paid) {
    const until = store.periodEnd ? dateFmt.format(new Date(store.periodEnd)) : null;
    return { kind: "assinatura", label: "Assinatura ativa", detail: until ? `Plano ${store.plan ?? ""} válido até ${until}.`.replace("  ", " ") : "Plano ativo.", until };
  }
  return { kind: "sem_assinatura", label: "Sem assinatura", detail: "A loja fica oculta para motoboys e as funções de contratação ficam bloqueadas.", until: null };
}
