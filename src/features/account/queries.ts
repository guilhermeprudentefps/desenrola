import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { createClient } from "@/lib/supabase/server";

/** Leituras da própria conta. Sessão do usuário + RLS (dono só enxerga o que é seu). */

import { STORE_COOKIE } from "./constants";

export async function getMyCourierProfile(profileId: string) {
  const supabase = await createClient();
  const [{ data: courier }, { data: priv }] = await Promise.all([
    supabase
      .from("courier_profiles")
      .select("display_name, state, city, neighborhood, is_available, availability_changed_at, show_phone, show_whatsapp, skills, photo_path")
      .eq("user_id", profileId)
      .maybeSingle(),
    supabase.from("courier_private").select("birth_date").eq("user_id", profileId).maybeSingle(),
  ]);
  if (!courier) return null;
  return { ...courier, birth_date: priv?.birth_date ?? null };
}

export type MyStore = Awaited<ReturnType<typeof getMyStores>>[number];

export const getMyStores = cache(async () => {
  const supabase = await createClient();
  const { data: stores } = await supabase
    .rpc("list_my_stores")
    .select("id, name, description, state, city, neighborhood, is_searching, show_phone, show_whatsapp, created_at")
    .is("deleted_at", null);
  const list = stores ?? [];
  if (list.length === 0) return [];

  const [{ data: privs }, { data: subs }] = await Promise.all([
    supabase.from("store_private").select("store_id, phone, whatsapp, cnpj, street, street_number, complement, postal_code").in("store_id", list.map((s) => s.id)),
    supabase.from("subscriptions").select("store_id, plan, status, current_period_end"),
  ]);
  const byId = new Map((privs ?? []).map((p) => [p.store_id, p]));
  const now = Date.now();
  // Indicação para a interface. Quem decide de fato é o banco (store_has_paid_access na RLS).
  const active = (subs ?? []).filter((s) => s.status === "ativa" && s.current_period_end && new Date(s.current_period_end).getTime() > now);
  const accountWide = active.find((s) => s.store_id === null);

  return list.map((s) => {
    const sub = active.find((a) => a.store_id === s.id) ?? accountWide ?? null;
    return { ...s, private: byId.get(s.id) ?? null, paid: Boolean(sub), plan: sub?.plan ?? null, periodEnd: sub?.current_period_end ?? null };
  });
});

/** Loja ativa do lojista (cookie), com fallback para a primeira. */
export const getCurrentStore = cache(async () => {
  const stores = await getMyStores();
  const chosen = (await cookies()).get(STORE_COOKIE)?.value;
  return { stores, current: stores.find((s) => s.id === chosen) ?? stores[0] ?? null };
});

/** Abertas e interessados ativos por loja. Interessados só aparecem com acesso pago (RLS). */
export async function getStoreStats(storeIds: string[]) {
  const stats = new Map<string, { open: number; interested: number }>(storeIds.map((id) => [id, { open: 0, interested: 0 }]));
  if (storeIds.length === 0) return stats;
  const supabase = await createClient();
  const [{ data: opps }, { data: ints }] = await Promise.all([
    supabase.from("opportunities").select("store_id, expires_at").in("store_id", storeIds).eq("status", "aberta"),
    supabase.from("interests").select("store_id").in("store_id", storeIds).is("removed_at", null),
  ]);
  const now = Date.now();
  for (const o of opps ?? []) if (!o.expires_at || new Date(o.expires_at).getTime() > now) stats.get(o.store_id)!.open++;
  for (const i of ints ?? []) stats.get(i.store_id)!.interested++;
  return stats;
}
