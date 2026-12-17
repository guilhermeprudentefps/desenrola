import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { createClient } from "./server";

/**
 * Chamadas às RPCs de mapas/ranking/endereço da proposta `20261217000100_geo_ranking.sql`.
 *
 * A migration AINDA NÃO FOI APLICADA: enquanto as funções não existirem no banco, cada chamada
 * devolve `{ status: "unavailable" }` e a tela usa o caminho atual (sem mapa, sem distância, sem
 * selo). Os tipos ficam aqui à mão; depois de aplicar, regenere `database.types.ts` e troque o
 * `rpc` sem tipo pelo tipado.
 */

type Client = Awaited<ReturnType<typeof createClient>>;
type RpcError = { code?: string; message?: string } | null;
type UntypedRpc = (fn: string, args: Record<string, unknown>) => PromiseLike<{ data: unknown; error: RpcError }>;

export type GeoResult<T> = { status: "ok"; data: T } | { status: "unavailable" } | { status: "error"; code: string };

/** Função/coluna/tabela inexistente (migration não aplicada) — PostgREST ou Postgres. */
const MISSING = new Set(["PGRST202", "PGRST204", "PGRST205", "42883", "42703", "42P01"]);
/**
 * Recurso indisponível: inexistente OU desligado (`…disable.sql` revoga os GRANTs → "permission
 * denied for function/table"). Erros de regra de negócio (ex.: "Assinatura ativa necessária",
 * "Oportunidade indisponível", também 42501) NÃO entram aqui.
 */
export const isMissingGeoSupport = (error: RpcError) =>
  Boolean(error?.code && (MISSING.has(error.code) || (error.code === "42501" && /permission denied for (function|table|column)/i.test(error.message ?? ""))));

async function call<T>(supabase: Client, fn: string, args: Record<string, unknown>): Promise<GeoResult<T>> {
  const rpc = supabase.rpc.bind(supabase) as unknown as UntypedRpc;
  const { data, error } = await rpc(fn, args);
  if (isMissingGeoSupport(error)) return { status: "unavailable" };
  if (error) return { status: "error", code: error.code ?? "desconhecido" };
  return { status: "ok", data: data as T };
}

/** Linha de `search_stores_ranked`: lat/lng = centroide do BAIRRO da loja (nunca o endereço). */
export type RankedStoreRow = {
  id: string;
  name: string;
  description: string | null;
  logo_path: string | null;
  state: string;
  city: string;
  neighborhood: string;
  is_searching: boolean;
  show_phone: boolean;
  show_whatsapp: boolean;
  /** Plano anual EFETIVAMENTE ativo, decidido no banco (nunca pelo navegador). */
  is_annual: boolean;
  open_opportunities: number;
  distance_km: number | null;
  lat: number | null;
  lng: number | null;
  origin_lat: number | null;
  origin_lng: number | null;
  total_count: number;
};

export function searchStoresRanked(supabase: Client, args: {
  state: string; city: string; neighborhoods: string[]; onlyOpen: boolean; onlySearching: boolean; limit: number; offset: number;
}) {
  return call<RankedStoreRow[]>(supabase, "search_stores_ranked", {
    p_state: args.state, p_city: args.city, p_neighborhoods: args.neighborhoods,
    p_only_open: args.onlyOpen, p_only_searching: args.onlySearching, p_limit: args.limit, p_offset: args.offset,
  });
}

/** Linha de `search_couriers_nearby`: lat/lng = centroide do bairro do motoboy (não há endereço residencial). */
export type NearbyCourierRow = {
  user_id: string;
  display_name: string;
  age: number | null;
  photo_path: string | null;
  skills: string[];
  state: string;
  city: string;
  neighborhood: string;
  served_neighborhoods: string[];
  is_available: boolean;
  availability_changed_at: string;
  has_phone: boolean;
  has_whatsapp: boolean;
  distance_km: number | null;
  lat: number | null;
  lng: number | null;
  origin_lat: number | null;
  origin_lng: number | null;
  /** `endereco`: coordenada do endereço comercial; `bairro`: centroide do bairro da loja; null: sem origem. */
  origin_precision: "endereco" | "bairro" | null;
};

export function searchCouriersNearby(supabase: Client, storeId: string, radiusKm = 30, limit = 50) {
  return call<NearbyCourierRow[]>(supabase, "search_couriers_nearby", { p_store_id: storeId, p_radius_km: radiusKm, p_limit: limit });
}

/** Endereço comercial completo + retirada (pública para motoboy ativo enquanto a oportunidade está aberta). */
export type OpportunityAddress = {
  opportunity_id: string;
  store_id: string;
  store_name: string;
  street: string | null;
  street_number: string | null;
  complement: string | null;
  postal_code: string | null;
  neighborhood: string;
  city: string;
  state: string;
  pickup_address: string | null;
};

export async function getOpportunityAddress(supabase: Client, opportunityId: string): Promise<GeoResult<OpportunityAddress | null>> {
  const r = await call<OpportunityAddress[]>(supabase, "get_opportunity_address", { p_opportunity_id: opportunityId });
  if (r.status !== "ok") return r;
  return { status: "ok", data: r.data?.[0] ?? null };
}

/** Acesso sem tipos à tabela nova `opportunity_pickups` (fora de database.types.ts até aplicar). */
const untyped = (supabase: Client) => supabase as unknown as SupabaseClient;

/**
 * Endereço de retirada de uma oportunidade (RLS: só o dono lê). `unavailable` = tabela ainda
 * não existe; `ok` com `null` = sem retirada informada.
 */
export async function getPickupAddress(supabase: Client, opportunityId: string): Promise<GeoResult<string | null>> {
  const { data, error } = await untyped(supabase).from("opportunity_pickups").select("pickup_address").eq("opportunity_id", opportunityId).maybeSingle();
  if (isMissingGeoSupport(error)) return { status: "unavailable" };
  if (error) return { status: "error", code: error.code ?? "desconhecido" };
  return { status: "ok", data: (data as { pickup_address?: string } | null)?.pickup_address ?? null };
}

/**
 * Grava (ou remove, com `null`) o endereço de retirada. A RLS só permite ao dono com acesso pago
 * e com a oportunidade aberta; 0 linhas afetadas = sem permissão.
 */
export async function savePickupAddress(supabase: Client, opportunityId: string, address: string | null): Promise<GeoResult<boolean>> {
  const table = untyped(supabase).from("opportunity_pickups");
  const current = await getPickupAddress(supabase, opportunityId);
  if (current.status !== "ok") return current;
  const { data, error } = address === null
    ? await table.delete().eq("opportunity_id", opportunityId).select("opportunity_id")
    : current.data === null
      ? await table.insert({ opportunity_id: opportunityId, pickup_address: address }).select("opportunity_id")
      : await table.update({ pickup_address: address }).eq("opportunity_id", opportunityId).select("opportunity_id");
  if (isMissingGeoSupport(error)) return { status: "unavailable" };
  if (error) return { status: "error", code: error.code ?? "desconhecido" };
  return { status: "ok", data: address === null ? true : (data?.length ?? 0) > 0 };
}

/**
 * A migration de mapas/endereço já está no banco? Sonda barata: pede o endereço de um id nulo
 * (a função responde "indisponível" sem ler nada). Usada só para escolher textos de aviso.
 */
export async function hasGeoSupport(supabase: Client): Promise<boolean> {
  const r = await getOpportunityAddress(supabase, "00000000-0000-0000-0000-000000000000");
  return r.status !== "unavailable";
}
