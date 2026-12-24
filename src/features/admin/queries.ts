import "server-only";
import { createClient } from "@/lib/supabase/server";
import { logServerError } from "@/lib/observability/log";

/**
 * Leituras do painel administrativo. Sessão do admin + RLS (`private.is_admin()`):
 * nenhuma chave de serviço é usada. Colunas sem GRANT ao cliente (ex.: `stores.owner_id`)
 * continuam inacessíveis — ver DECISIONS (Fase 06A).
 */
export const PAGE_SIZE = 25;

export type Page = { page: number; from: number; to: number };
export function pageOf(raw: unknown): Page {
  const page = Math.max(0, Math.min(400, Number.parseInt(typeof raw === "string" ? raw : "0", 10) || 0));
  return { page, from: page * PAGE_SIZE, to: page * PAGE_SIZE + PAGE_SIZE - 1 };
}

/** Escapa curingas do ILIKE e limita o tamanho do termo de busca. */
export function likeTerm(raw: unknown) {
  if (typeof raw !== "string") return "";
  return raw.trim().slice(0, 80).replace(/[\\%_,()]/g, " ").trim();
}

async function count(table: string, apply?: (q: any) => any) { // eslint-disable-line @typescript-eslint/no-explicit-any
  const supabase = await createClient();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let q: any = supabase.from(table as "profiles").select("*", { count: "exact", head: true });
  if (apply) q = apply(q);
  const { count: n, error } = await q;
  if (error) console.error(`[admin] contagem ${table}: erro ${error.code ?? "desconhecido"}`);
  return error ? null : (n ?? 0);
}

export async function getOverviewMetrics() {
  const now = new Date().toISOString();
  const since30 = new Date(Date.now() - 30 * 86400_000).toISOString();
  const [
    motoboys, motoboysAtivos, disponiveis, lojistas, suspensos, lojas,
    assinaturasAtivas, oportunidadesAbertas, filasAtivas, denunciasAbertas, contatos30, cadastros30,
  ] = await Promise.all([
    count("profiles", (q) => q.eq("role", "motoboy")),
    count("courier_profiles"),
    count("courier_profiles", (q) => q.eq("is_available", true)),
    count("profiles", (q) => q.eq("role", "lojista")),
    count("profiles", (q) => q.eq("status", "suspenso")),
    count("stores"),
    count("subscriptions", (q) => q.eq("status", "ativa").gt("current_period_end", now)),
    count("opportunities", (q) => q.eq("status", "aberta")),
    count("interests", (q) => q.is("removed_at", null)),
    count("reports", (q) => q.in("status", ["aberta", "em_analise"])),
    count("contact_events", (q) => q.gte("created_at", since30)),
    count("profiles", (q) => q.gte("created_at", since30)),
  ]);
  return { motoboys, motoboysAtivos, disponiveis, lojistas, suspensos, lojas, assinaturasAtivas, oportunidadesAbertas, filasAtivas, denunciasAbertas, contatos30, cadastros30 };
}

export type ProfileFilter = { role: "motoboy" | "lojista"; q: string; status: string; page: Page };

export async function listProfiles({ role, q, status, page }: ProfileFilter) {
  const supabase = await createClient();
  let query = supabase
    .from("profiles")
    .select("id, full_name, phone, status, created_at", { count: "exact" })
    .eq("role", role)
    .order("created_at", { ascending: false })
    .range(page.from, page.to);
  if (q) query = query.or(`full_name.ilike.%${q}%,phone.ilike.%${q.replace(/\D/g, "") || q}%`);
  if (["ativo", "suspenso", "exclusao_pendente", "excluido"].includes(status)) query = query.eq("status", status as "ativo");
  const { data, count: total } = await query;
  return { rows: data ?? [], total: total ?? 0 };
}

export async function getCourierExtras(ids: string[]) {
  if (ids.length === 0) return new Map<string, { display_name: string; city: string; state: string; neighborhood: string; is_available: boolean }>();
  const supabase = await createClient();
  const { data } = await supabase.from("courier_profiles").select("user_id, display_name, city, state, neighborhood, is_available").in("user_id", ids);
  return new Map((data ?? []).map((c) => [c.user_id, c]));
}

export async function getProfile(id: string) {
  const supabase = await createClient();
  const { data } = await supabase.from("profiles").select("id, role, full_name, phone, status, created_at, updated_at, anonymized_at").eq("id", id).maybeSingle();
  return data;
}

export async function getCourierDetail(id: string) {
  const supabase = await createClient();
  const [{ data: courier }, { data: priv }, { count: activeQueues }] = await Promise.all([
    supabase.from("courier_profiles").select("display_name, skills, state, city, neighborhood, is_available, availability_changed_at, show_phone, show_whatsapp, created_at").eq("user_id", id).maybeSingle(),
    supabase.from("courier_private").select("birth_date").eq("user_id", id).maybeSingle(),
    supabase.from("interests").select("id", { count: "exact", head: true }).eq("courier_id", id).is("removed_at", null),
  ]);
  return { courier, birthDate: priv?.birth_date ?? null, activeQueues: activeQueues ?? 0 };
}

export async function getSubscriptionsBySubscriber(id: string) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("subscriptions")
    .select("id, store_id, plan, price, status, provider, current_period_start, current_period_end, cancel_at_period_end, needs_review, created_at")
    .eq("subscriber_id", id)
    .order("created_at", { ascending: false });
  return data ?? [];
}

export async function listStores({ q, state, page }: { q: string; state: string; page: Page }) {
  const supabase = await createClient();
  let query = supabase
    .from("stores")
    .select("id, name, state, city, neighborhood, is_searching, created_at", { count: "exact" })
    .order("created_at", { ascending: false })
    .range(page.from, page.to);
  if (q) query = query.ilike("name", `%${q}%`);
  if (/^[A-Z]{2}$/.test(state)) query = query.eq("state", state);
  const { data, count: total } = await query;
  return { rows: data ?? [], total: total ?? 0 };
}

/** Lojas com cobertura de assinatura vigente (para marcar "visível"). */
export async function getPaidStoreIds(storeIds: string[]) {
  if (storeIds.length === 0) return new Set<string>();
  const supabase = await createClient();
  const { data: cov } = await supabase.from("store_billing_coverage").select("store_id, subscription_id").in("store_id", storeIds);
  const subIds = [...new Set((cov ?? []).map((c) => c.subscription_id))];
  if (subIds.length === 0) return new Set<string>();
  const { data: subs } = await supabase.from("subscriptions").select("id, status, current_period_end").in("id", subIds);
  const now = Date.now();
  const ok = new Set((subs ?? []).filter((s) => s.status === "ativa" && s.current_period_end && new Date(s.current_period_end).getTime() > now).map((s) => s.id));
  return new Set((cov ?? []).filter((c) => ok.has(c.subscription_id)).map((c) => c.store_id));
}

/**
 * Fim do teste gratuito por loja (só lojas com o teste valendo agora). O banco confere o papel de
 * admin. Sem a proposta 20261224000100 aplicada (função inexistente): mapa vazio.
 */
export async function getFreeTrialEnds(storeIds: string[]) {
  const ends = new Map<string, string>();
  if (storeIds.length === 0) return ends;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_store_entitlements", { p_store_ids: storeIds.slice(0, 200) });
  if (error) {
    if (error.code !== "PGRST202" && error.code !== "42883") logServerError("admin.store_entitlements", error);
    return ends;
  }
  for (const r of data ?? []) if (r.has_paid_access && r.free_trial_ends_at) ends.set(r.store_id, r.free_trial_ends_at);
  return ends;
}

export async function getStoreDetail(id: string) {
  const supabase = await createClient();
  const [{ data: store }, { data: priv }, { data: cov }, { data: opps }, { count: queue }] = await Promise.all([
    supabase.from("stores").select("id, name, description, state, city, neighborhood, is_searching, show_phone, show_whatsapp, created_at").eq("id", id).maybeSingle(),
    supabase.from("store_private").select("phone, whatsapp, cnpj, street, street_number, complement, postal_code").eq("store_id", id).maybeSingle(),
    supabase.from("store_billing_coverage").select("subscription_id, covered_since").eq("store_id", id).maybeSingle(),
    supabase.from("opportunities").select("id, shift, modality, status, published_at, expires_at").eq("store_id", id).order("published_at", { ascending: false }).limit(50),
    supabase.from("interests").select("id", { count: "exact", head: true }).eq("store_id", id).is("removed_at", null),
  ]);
  const { data: subscription } = cov
    ? await supabase.from("subscriptions").select("id, subscriber_id, plan, status, provider, current_period_end, store_id").eq("id", cov.subscription_id).maybeSingle()
    : { data: null };
  return { store, priv, coverage: cov, subscription, opportunities: opps ?? [], activeQueue: queue ?? 0 };
}

export async function listOpportunities({ status, state, q, page }: { status: string; state: string; q: string; page: Page }) {
  const supabase = await createClient();
  let query = supabase
    .from("opportunities")
    .select("id, store_id, shift, modality, remuneration, state, city, neighborhood, status, published_at, expires_at, closed_at, republished_from", { count: "exact" })
    .order("published_at", { ascending: false })
    .range(page.from, page.to);
  if (["aberta", "encerrada", "expirada"].includes(status)) query = query.eq("status", status as "aberta");
  if (/^[A-Z]{2}$/.test(state)) query = query.eq("state", state);
  if (q) query = query.ilike("shift", `%${q}%`);
  const { data, count: total } = await query;
  return { rows: data ?? [], total: total ?? 0 };
}

export async function getStoreNamesAdmin(ids: (string | null)[]) {
  const unique = [...new Set(ids.filter((x): x is string => Boolean(x)))];
  if (unique.length === 0) return new Map<string, string>();
  const supabase = await createClient();
  const { data } = await supabase.from("stores").select("id, name").in("id", unique);
  return new Map((data ?? []).map((s) => [s.id, s.name]));
}

export async function getProfileNames(ids: (string | null)[]) {
  const unique = [...new Set(ids.filter((x): x is string => Boolean(x)))];
  if (unique.length === 0) return new Map<string, { name: string; role: string }>();
  const supabase = await createClient();
  const { data } = await supabase.from("profiles").select("id, full_name, role").in("id", unique);
  return new Map((data ?? []).map((p) => [p.id, { name: p.full_name, role: p.role }]));
}

export async function getOpportunityAdmin(id: string) {
  const supabase = await createClient();
  const [{ data: opp }, { data: revisions }] = await Promise.all([
    supabase.from("opportunities").select("id, store_id, shift, modality, remuneration, pay_daily, pay_per_km, description, state, city, neighborhood, status, published_at, expires_at, closed_at, republished_from, root_opportunity_id").eq("id", id).maybeSingle(),
    supabase.from("opportunity_revisions").select("id, changed_at, changed_by, changes").eq("opportunity_id", id).order("changed_at", { ascending: false }),
  ]);
  return { opp, revisions: revisions ?? [] };
}

export type ReportTarget = { kind: "motoboy" | "estabelecimento" | "oportunidade"; id: string };

export async function listReports({ status, page, pendingOnly = false }: { status: string; page: Page; pendingOnly?: boolean }) {
  const supabase = await createClient();
  let query = supabase
    .from("reports")
    .select("id, reporter_id, target_kind, target_courier_id, target_store_id, target_opportunity_id, reason, status, created_at, resolved_at", { count: "exact" })
    .order("created_at", { ascending: false })
    .range(page.from, page.to);
  if (pendingOnly) query = query.in("status", ["aberta", "em_analise"]);
  else if (["aberta", "em_analise", "resolvida", "descartada"].includes(status)) query = query.eq("status", status as "aberta");
  const { data, count: total } = await query;
  return { rows: data ?? [], total: total ?? 0 };
}

export async function getReport(id: string) {
  const supabase = await createClient();
  const [{ data: report }, { data: moderation }] = await Promise.all([
    supabase.from("reports").select("id, reporter_id, target_kind, target_courier_id, target_store_id, target_opportunity_id, reason, status, created_at, resolved_at, updated_at").eq("id", id).maybeSingle(),
    supabase.from("report_moderation").select("notes, decided_by, decided_at").eq("report_id", id).maybeSingle(),
  ]);
  return { report, moderation };
}

/** Denúncias que miram um alvo (motoboy, loja ou oportunidade). */
export async function getReportsFor(target: ReportTarget) {
  const supabase = await createClient();
  const column = target.kind === "motoboy" ? "target_courier_id" : target.kind === "estabelecimento" ? "target_store_id" : "target_opportunity_id";
  const { data } = await supabase.from("reports").select("id, reason, status, created_at").eq(column, target.id).order("created_at", { ascending: false }).limit(20);
  return data ?? [];
}

export async function listSubscriptions({ status, page }: { status: string; page: Page }) {
  const supabase = await createClient();
  let query = supabase
    .from("subscriptions")
    .select("id, subscriber_id, store_id, plan, price, status, provider, current_period_end, needs_review, cancel_at_period_end, created_at", { count: "exact" })
    .order("created_at", { ascending: false })
    .range(page.from, page.to);
  if (["pendente", "ativa", "inadimplente", "cancelada", "expirada"].includes(status)) query = query.eq("status", status as "ativa");
  const { data, count: total } = await query;
  return { rows: data ?? [], total: total ?? 0 };
}

export async function getBillingAlerts() {
  const [conflitos, pagamentosConflito, revisao] = await Promise.all([
    count("subscription_conflicts", (q) => q.is("resolved_at", null)),
    count("payment_conflicts", (q) => q.is("resolved_at", null)),
    count("subscriptions", (q) => q.eq("needs_review", true)),
  ]);
  return { conflitos, pagamentosConflito, revisao };
}

export async function listAudit({ entity, action, page }: { entity: string; action: string; page: Page }) {
  const supabase = await createClient();
  let query = supabase
    .from("audit_logs")
    .select("id, actor_id, action, entity_type, entity_id, metadata, created_at", { count: "exact" })
    .order("created_at", { ascending: false })
    .range(page.from, page.to);
  if (/^[a-z_]{2,40}$/.test(entity)) query = query.eq("entity_type", entity);
  if (/^[a-z_.]{2,80}$/.test(action)) query = query.eq("action", action);
  const { data, count: total } = await query;
  return { rows: data ?? [], total: total ?? 0 };
}

export async function getAuditFor(entityType: string, entityId: string, limit = 20) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("audit_logs")
    .select("id, actor_id, action, metadata, created_at")
    .eq("entity_type", entityType)
    .eq("entity_id", entityId)
    .order("created_at", { ascending: false })
    .limit(limit);
  return data ?? [];
}

/** Registro oficial de contatos (`contact_events`, gravado só por `request_contact`; leitura só admin). */
export async function getContactEvents(filter: { courierId?: string; storeId?: string }, limit = 20) {
  const supabase = await createClient();
  let query = supabase
    .from("contact_events")
    .select("id, actor_id, actor_store_id, target_kind, target_courier_id, target_store_id, channel, context, created_at", { count: "exact" })
    .order("created_at", { ascending: false })
    .limit(limit);
  if (filter.courierId) query = query.eq("target_courier_id", filter.courierId);
  if (filter.storeId) query = query.or(`actor_store_id.eq.${filter.storeId},target_store_id.eq.${filter.storeId}`);
  const { data, count: total } = await query;
  return { rows: data ?? [], total: total ?? 0 };
}
