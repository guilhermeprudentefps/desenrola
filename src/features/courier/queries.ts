import "server-only";
import { createClient } from "@/lib/supabase/server";
import { isMissingGeoSupport } from "@/lib/supabase/geo-rpc";
import type { CourierCardData } from "@/features/couriers/courier-card";
import { getStoreNames } from "@/features/opportunities/queries";

export const PHOTO_BUCKET = "courier-photos";
const SIGNED_TTL = 60 * 60; // 1 h: bucket privado, URL temporária

/**
 * URLs temporárias de fotos de motoboy. Quem pode ler é decidido pelo Storage (RLS):
 * o próprio motoboy, admin ou quem tem acesso pago (foto ATUAL de motoboy ATIVO).
 */
export async function signCourierPhotos(paths: (string | null | undefined)[]) {
  const unique = [...new Set(paths.filter((p): p is string => Boolean(p)))];
  const map = new Map<string, string>();
  if (unique.length === 0) return map;
  const supabase = await createClient();
  const { data, error } = await supabase.storage.from(PHOTO_BUCKET).createSignedUrls(unique, SIGNED_TTL);
  if (error) { console.error(`[foto] erro ${error.name ?? "desconhecido"}`); return map; }
  for (const item of data ?? []) if (item.path && item.signedUrl && !item.error) map.set(item.path, item.signedUrl);
  return map;
}

/** Como o lojista enxerga o próprio perfil: mesma RPC da busca (`get_courier_card`, permitido ao titular). */
export async function getMyPublicCard(profileId: string) {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("get_courier_card", { p_user_id: profileId });
  if (error) console.error(`[previa] erro ${error.code ?? "desconhecido"}`);
  return (data?.[0] ?? null) as (CourierCardData & { photo_path: string | null }) | null;
}

export type ProfileGap = { key: string; label: string; hint: string };

/** O que falta para o perfil ficar completo (só campos que existem no banco). */
export function profileGaps(c: { photo_path: string | null; skills: string[]; show_phone: boolean; show_whatsapp: boolean; birth_date: string | null }, phone: string | null): ProfileGap[] {
  const gaps: ProfileGap[] = [];
  if (!c.photo_path) gaps.push({ key: "foto", label: "Foto de perfil", hint: "Perfis com foto passam mais confiança para as lojas." });
  if (c.skills.length === 0) gaps.push({ key: "habilidades", label: "Habilidades", hint: "Conte o que você tem: moto própria, baú, turnos…" });
  if (!c.show_phone && !c.show_whatsapp) gaps.push({ key: "canais", label: "Canal de contato", hint: "Sem WhatsApp ou telefone autorizados, as lojas não conseguem falar com você." });
  if (!phone) gaps.push({ key: "celular", label: "Celular", hint: "Necessário para o contato por WhatsApp ou telefone." });
  if (!c.birth_date) gaps.push({ key: "nascimento", label: "Data de nascimento", hint: "Usada só para mostrar sua idade." });
  return gaps;
}

/**
 * Histórico de oportunidades do motoboy: vagas de onde ele entrou numa fila e vagas de que
 * recebeu aviso. Status ATUAL lido do banco (RLS mostra vagas de lojas públicas).
 */
export async function getMyOpportunityHistory(profileId: string) {
  const supabase = await createClient();
  const [{ data: interests }, { data: notes }] = await Promise.all([
    supabase.from("interests").select("source_opportunity_id, created_at").eq("courier_id", profileId).not("source_opportunity_id", "is", null).limit(200),
    supabase.from("notifications").select("opportunity_id, created_at").eq("type", "nova_oportunidade").not("opportunity_id", "is", null).limit(200),
  ]);
  const reasons = new Map<string, { interest?: string; notified?: string }>();
  for (const i of interests ?? []) { const r = reasons.get(i.source_opportunity_id!) ?? {}; r.interest = i.created_at; reasons.set(i.source_opportunity_id!, r); }
  for (const n of notes ?? []) { const r = reasons.get(n.opportunity_id!) ?? {}; r.notified = n.created_at; reasons.set(n.opportunity_id!, r); }
  const ids = [...reasons.keys()];
  if (ids.length === 0) return { rows: [], hidden: 0 };

  const { data: opps } = await supabase
    .from("opportunities")
    .select("id, store_id, shift, modality, city, neighborhood, status, published_at, expires_at, closed_at")
    .in("id", ids)
    .order("published_at", { ascending: false });
  const names = await getStoreNames((opps ?? []).map((o) => o.store_id));
  const now = Date.now();
  const rows = (opps ?? []).map((o) => ({
    ...o,
    storeName: names.get(o.store_id) ?? "Loja",
    effectiveStatus: (o.status === "aberta" && o.expires_at && new Date(o.expires_at).getTime() <= now ? "expirada" : o.status) as "aberta" | "encerrada" | "expirada",
    ...reasons.get(o.id),
  }));
  // Vagas de lojas que deixaram de ser públicas não são legíveis: contadas, não inventadas.
  return { rows, hidden: ids.length - rows.length };
}

/**
 * Bairros atendidos do próprio motoboy. `null` = coluna ainda inexistente (migration
 * `20261217000100_geo_ranking` não aplicada): a tela esconde o editor.
 */
export async function getMyServedNeighborhoods(profileId: string): Promise<string[] | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("courier_profiles").select("served_neighborhoods" as "user_id").eq("user_id", profileId).maybeSingle();
  if (isMissingGeoSupport(error)) return null;
  if (error) { console.error(`[bairros atendidos] erro ${error.code ?? "desconhecido"}`); return null; }
  const value = (data as { served_neighborhoods?: unknown } | null)?.served_neighborhoods;
  return Array.isArray(value) ? value.filter((v): v is string => typeof v === "string") : [];
}
