/**
 * Selo "Assinante Anual": regra única, derivada do ESTADO REAL da assinatura.
 *
 * Visível somente quando a assinatura que cobre a loja é do plano anual, está `ativa` e o período
 * vigente ainda não terminou (mesma condição de `private.store_has_paid_access`, sem carência).
 * Mensal, vencida, cancelada, inadimplente, pendente ou sem assinatura: sem selo.
 *
 * Na aplicação real, quem decide é o servidor (proposta de função no banco em
 * docs/PROPOSTA-MAPAS-RANKING.md). Este módulo nunca deve receber valores vindos do navegador.
 */

export type SubscriptionSnapshot = {
  plan: "mensal" | "anual";
  /** Mesmos valores de `public.subscription_status`. */
  status: "pendente" | "ativa" | "inadimplente" | "cancelada" | "expirada";
  /** Fim do período vigente (ISO ou Date). */
  currentPeriodEnd: string | Date | null;
};

export const ANNUAL_BADGE_LABEL = "Assinante Anual";

export function hasAnnualBadge(sub: SubscriptionSnapshot | null | undefined, now: Date = new Date()): boolean {
  if (!sub || sub.plan !== "anual" || sub.status !== "ativa" || !sub.currentPeriodEnd) return false;
  const end = sub.currentPeriodEnd instanceof Date ? sub.currentPeriodEnd : new Date(sub.currentPeriodEnd);
  return Number.isFinite(end.getTime()) && end.getTime() > now.getTime();
}

/** Plano ativo que conta para o ranking (`null` = sem acesso pago: loja não é pública). */
export function activeTier(sub: SubscriptionSnapshot | null | undefined, now: Date = new Date()): "anual" | "mensal" | null {
  if (!sub || sub.status !== "ativa" || !sub.currentPeriodEnd) return null;
  const end = sub.currentPeriodEnd instanceof Date ? sub.currentPeriodEnd : new Date(sub.currentPeriodEnd);
  if (!Number.isFinite(end.getTime()) || end.getTime() <= now.getTime()) return null;
  return sub.plan === "anual" ? "anual" : "mensal";
}
