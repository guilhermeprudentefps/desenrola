import "server-only";
import { createClient } from "@/lib/supabase/server";

/**
 * Assinaturas do próprio lojista (RLS: subscriber_id = perfil atual), histórico de status,
 * pagamentos e catálogo de planos ativos. Somente leitura: contratar e cancelar dependem
 * da integração de pagamentos (DECISIONS, pendência 6).
 */
export async function getMyBilling() {
  const supabase = await createClient();
  const [{ data: subs }, { data: plans }] = await Promise.all([
    supabase
      .from("subscriptions")
      .select("id, store_id, plan, price, status, current_period_start, current_period_end, cancel_at_period_end, canceled_at, created_at")
      .order("created_at", { ascending: false })
      .limit(50),
    supabase.from("plans").select("code, name, price, billing_interval_months").order("billing_interval_months"),
  ]);
  const ids = (subs ?? []).map((s) => s.id);
  const [{ data: history }, { data: payments }] = ids.length
    ? await Promise.all([
        supabase.from("subscription_status_history").select("id, subscription_id, from_status, to_status, changed_at").in("subscription_id", ids).order("changed_at", { ascending: false }).limit(30),
        supabase.from("payments").select("id, subscription_id, amount, currency, status, due_at, paid_at, created_at").in("subscription_id", ids).order("created_at", { ascending: false }).limit(30),
      ])
    : [{ data: [] }, { data: [] }];
  return { subscriptions: subs ?? [], plans: plans ?? [], history: history ?? [], payments: payments ?? [] };
}
