import "server-only";

/**
 * Arquitetura de cobrança — INDEPENDENTE DE PROVEDOR (DECISIONS, pendência 6).
 *
 * Nenhum provedor está escolhido e nenhum está implementado. Este arquivo define o contrato que
 * o adaptador do provedor aprovado deverá cumprir, e o mapeamento para as funções do banco que
 * já existem (migration 20261207000500_billing.sql, schema `private`):
 *
 *   checkout  → private.begin_checkout(subscriber, store|null, plano, provider, idempotency_key)
 *   webhook   → private.record_provider_event(...)            (só após validar a assinatura)
 *             → private.apply_subscription_state(...)          (estado da assinatura)
 *             → private.apply_payment_state(...)               (estado do pagamento)
 *
 * As funções `private.*` não são expostas pela API REST do Supabase. O webhook precisará
 * de um caminho de servidor aprovado para chamá-las (ver docs/PAYMENTS.md, "Bloqueios").
 * Não há simulação: sem provedor configurado, o checkout não existe e o webhook responde 501.
 */

export type PlanId = "mensal" | "anual";
export type SubscriptionStatus = "pendente" | "ativa" | "inadimplente" | "cancelada" | "expirada";
export type PaymentStatus = "pendente" | "confirmado" | "falhou" | "estornado" | "cancelado" | "em_revisao";

/** Preços oficiais (DECISIONS, regras comerciais aprovadas). Valores em centavos. */
export const PLAN_PRICES: Record<PlanId, { amountCents: number; interval: "month" | "year" }> = {
  mensal: { amountCents: 5999, interval: "month" },
  anual: { amountCents: 48000, interval: "year" },
};

export type CheckoutRequest = {
  /** id da assinatura criada por private.begin_checkout (referência externa no provedor). */
  subscriptionId: string;
  plan: PlanId;
  customer: { profileId: string; name: string; email: string };
  idempotencyKey: string;
  successUrl: string;
  cancelUrl: string;
};

export type CheckoutSession = { redirectUrl: string; providerCheckoutId: string; expiresAt: string | null };

/** Evento já autenticado e normalizado, pronto para as funções do banco. */
export type NormalizedEvent = {
  provider: string;
  eventId: string;
  eventType: string;
  occurredAt: string;
  payload: unknown;
  subscription?: {
    subscriptionId: string;
    status: SubscriptionStatus;
    periodStart?: string;
    periodEnd?: string;
    cancelAtPeriodEnd?: boolean;
    providerSubscriptionId?: string;
    providerCustomerId?: string;
  };
  payment?: {
    subscriptionId: string;
    providerPaymentId: string;
    amount: number;
    status: PaymentStatus;
    paidAt?: string;
    dueAt?: string;
  };
};

export interface BillingProvider {
  readonly id: string;
  createCheckout(req: CheckoutRequest): Promise<CheckoutSession>;
  /** Valida a assinatura criptográfica do webhook. Deve lançar erro se inválida. */
  verifyWebhook(rawBody: string, headers: Headers): Promise<NormalizedEvent>;
  cancelAtPeriodEnd(providerSubscriptionId: string): Promise<void>;
}

/**
 * Provedor ativo. Retorna `null` enquanto nenhum adaptador aprovado estiver implementado.
 * Para habilitar: implementar `BillingProvider` em src/lib/billing/providers/<nome>.ts,
 * registrar aqui e definir BILLING_PROVIDER + as chaves do provedor (docs/PAYMENTS.md).
 */
export function getBillingProvider(): BillingProvider | null {
  return null;
}
