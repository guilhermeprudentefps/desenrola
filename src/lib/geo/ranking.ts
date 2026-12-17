/**
 * Ordem de exibição das lojas para o motoboy (mapa e listagem usam a MESMA função):
 *  1. lojas com assinatura anual ativa;
 *  2. lojas com assinatura mensal ativa;
 *  dentro de cada grupo, distância crescente; sem coordenada válida, depois das que têm distância;
 *  desempate estável por nome e id.
 *
 * Nenhum outro critério (visualizações, avaliações, critérios comerciais não aprovados).
 * O `tier` precisa vir do SERVIDOR (estado real da assinatura); nunca do navegador.
 * Lojas sem acesso pago não são públicas e não chegam a esta função.
 */

export type PlanTier = "anual" | "mensal";

export type Rankable = { id: string; name: string; tier: PlanTier; distanceKm: number | null };

const TIER_ORDER: Record<PlanTier, number> = { anual: 0, mensal: 1 };
const collator = new Intl.Collator("pt-BR", { sensitivity: "base" });

export function compareRanked(a: Rankable, b: Rankable): number {
  const byTier = TIER_ORDER[a.tier] - TIER_ORDER[b.tier];
  if (byTier !== 0) return byTier;
  const da = a.distanceKm, db = b.distanceKm;
  if (da !== null && db !== null && da !== db) return da - db;
  if (da === null && db !== null) return 1;
  if (da !== null && db === null) return -1;
  return collator.compare(a.name, b.name) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
}

/** Cópia ordenada (não altera a lista recebida). */
export function rankStores<T extends Rankable>(list: readonly T[]): T[] {
  return [...list].sort(compareRanked);
}
