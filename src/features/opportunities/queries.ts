import "server-only";
import { createClient } from "@/lib/supabase/server";
import { formatRelativeTime, normalizeSearch } from "@/lib/utils/text";
import type { Opportunity } from "./model";

/**
 * Leituras de oportunidades (sessão do usuário + RLS):
 *  - dono vê todas as da sua loja (qualquer status);
 *  - terceiros só veem as de lojas visíveis (com acesso pago), via `public_opportunities`.
 * Expiração "efetiva": aberta com prazo vencido é exibida como expirada.
 */
const columns =
  "id, store_id, state, city, neighborhood, modality, shift, remuneration, pay_daily, pay_per_km, description, status, published_at, expires_at, closed_at, republished_from, root_opportunity_id";

type Row = {
  id: string; store_id: string; state: string; city: string; neighborhood: string;
  modality: Opportunity["modality"]; shift: string; remuneration: string;
  pay_daily: number | null; pay_per_km: number | null; description: string | null;
  status: Opportunity["status"]; published_at: string; expires_at: string | null; closed_at: string | null;
  republished_from: string | null; root_opportunity_id: string | null;
};

export type LiveOpportunity = Opportunity & { publishedAt: string; closedAt: string | null; expiresAt: string | null };

export function toOpportunity(r: Row, storeName: string): LiveOpportunity {
  const expired = r.status === "aberta" && r.expires_at !== null && new Date(r.expires_at).getTime() <= Date.now();
  return {
    id: r.id, storeId: r.store_id, storeName,
    state: r.state, city: r.city, neighborhood: r.neighborhood, modality: r.modality,
    shift: r.shift, remuneration: r.remuneration,
    payDaily: r.pay_daily === null ? null : Number(r.pay_daily),
    payPerKm: r.pay_per_km === null ? null : Number(r.pay_per_km),
    description: r.description ?? "", status: expired ? "expirada" : r.status,
    publishedLabel: formatRelativeTime(r.published_at),
    republishedFrom: r.republished_from, rootOpportunityId: r.root_opportunity_id,
    publishedAt: r.published_at, closedAt: r.closed_at, expiresAt: r.expires_at,
  };
}

/** Todas as oportunidades de uma loja do usuário (mais recentes primeiro). */
export async function getStoreOpportunities(storeId: string, storeName: string) {
  const supabase = await createClient();
  const { data } = await supabase.from("opportunities").select(columns).eq("store_id", storeId).order("published_at", { ascending: false }).limit(200);
  return ((data ?? []) as Row[]).map((r) => toOpportunity(r, storeName));
}

export async function getOpportunity(id: string) {
  const supabase = await createClient();
  const { data } = await supabase.from("opportunities").select(columns).eq("id", id).maybeSingle();
  return (data as Row | null) ?? null;
}

/** Histórico de alterações (revisões) de uma oportunidade da loja do usuário. */
export async function getOpportunityRevisions(id: string) {
  const supabase = await createClient();
  const { data } = await supabase.from("opportunity_revisions").select("id, changed_at, changes").eq("opportunity_id", id).order("changed_at", { ascending: false });
  return data ?? [];
}

export type RegionFilter = { state: string; city: string; neighborhood?: string; modality?: Opportunity["modality"] };

/**
 * Oportunidades abertas e disponíveis numa região (visão do motoboy).
 * Comparação de cidade/bairro sem acento e sem caixa (as chaves normalizadas do banco não são expostas).
 */
export async function getOpenOpportunities(filter: RegionFilter, limit = 100) {
  const supabase = await createClient();
  let query = supabase.from("public_opportunities").select(columns).eq("is_available", true).eq("state", filter.state);
  if (filter.modality) query = query.eq("modality", filter.modality);
  const { data } = await query.order("published_at", { ascending: false }).limit(500);
  const city = normalizeSearch(filter.city);
  const hood = filter.neighborhood ? normalizeSearch(filter.neighborhood) : null;
  const rows = ((data ?? []) as Row[]).filter(
    (r) => normalizeSearch(r.city) === city && (!hood || normalizeSearch(r.neighborhood) === hood),
  ).slice(0, limit);
  const names = await getStoreNames(rows.map((r) => r.store_id));
  return rows.map((r) => toOpportunity(r, names.get(r.store_id) ?? "Loja"));
}

/** Nomes de lojas visíveis (view pública). */
export async function getStoreNames(ids: string[]) {
  const unique = [...new Set(ids)];
  const map = new Map<string, string>();
  if (unique.length === 0) return map;
  const supabase = await createClient();
  const { data } = await supabase.from("public_stores").select("id, name").in("id", unique);
  for (const s of data ?? []) if (s.id && s.name) map.set(s.id, s.name);
  return map;
}

/** Encerrada, expirada ou aberta com prazo vencido (pode ser republicada). */
export function isUnavailable(r: { status: string; expires_at: string | null }) {
  return r.status !== "aberta" || (r.expires_at !== null && new Date(r.expires_at).getTime() <= Date.now());
}
