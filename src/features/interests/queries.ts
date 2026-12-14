import "server-only";
import { createClient } from "@/lib/supabase/server";
import { getStoreNames } from "@/features/opportunities/queries";

/** Filas do motoboy (RLS: só as próprias). */
export async function getMyInterests(profileId: string) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("interests")
    .select("id, store_id, source_opportunity_id, created_at, removed_at")
    .eq("courier_id", profileId)
    .order("created_at", { ascending: false })
    .limit(200);
  const rows = data ?? [];
  const names = await getStoreNames(rows.map((r) => r.store_id));
  return rows.map((r) => ({ ...r, storeName: names.get(r.store_id) ?? null }));
}

export async function getActiveQueueStoreIds(profileId: string) {
  const supabase = await createClient();
  const { data } = await supabase.from("interests").select("store_id").eq("courier_id", profileId).is("removed_at", null);
  return (data ?? []).map((r) => r.store_id);
}

/**
 * Interessados ativos de uma loja (lojista com acesso pago; sem acesso o RLS devolve vazio).
 * Cartão do motoboy via `get_courier_card` (nunca expõe data de nascimento, só idade).
 */
export async function getStoreQueue(storeId: string) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("interests")
    .select("id, courier_id, source_opportunity_id, created_at")
    .eq("store_id", storeId)
    .is("removed_at", null)
    .order("created_at", { ascending: true })
    .limit(200);
  const rows = data ?? [];
  const cards = await Promise.all(
    rows.map(async (r) => {
      const { data: card } = await supabase.rpc("get_courier_card", { p_user_id: r.courier_id });
      return { ...r, card: card?.[0] ?? null };
    }),
  );
  return cards;
}

/** Interessados ativos por vaga de origem (só com acesso pago; sem acesso o RLS devolve vazio). */
export async function getInterestCountsByOpportunity(storeId: string) {
  const supabase = await createClient();
  const { data } = await supabase.from("interests").select("source_opportunity_id").eq("store_id", storeId).is("removed_at", null).limit(1000);
  const counts: Record<string, number> = {};
  for (const r of data ?? []) if (r.source_opportunity_id) counts[r.source_opportunity_id] = (counts[r.source_opportunity_id] ?? 0) + 1;
  return counts;
}
