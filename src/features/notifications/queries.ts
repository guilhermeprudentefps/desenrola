import "server-only";
import { createClient } from "@/lib/supabase/server";
import { logServerError } from "@/lib/observability/log";

/** Notificações internas do usuário (RLS: só as próprias). Sem duplicatas: índice único no banco por (motoboy, vaga). */
export async function getMyNotifications(opts: { limit?: number; unreadOnly?: boolean } = {}) {
  const supabase = await createClient();
  let query = supabase
    .from("notifications")
    .select("id, type, title, body, opportunity_id, store_id, read_at, created_at")
    .order("created_at", { ascending: false })
    .limit(opts.limit ?? 50);
  if (opts.unreadOnly) query = query.is("read_at", null);
  const { data } = await query;
  return data ?? [];
}

export async function getUnreadCount() {
  const supabase = await createClient();
  const { count, error } = await supabase.from("notifications").select("id", { count: "exact", head: true }).is("read_at", null);
  if (error) logServerError("notifications.unreadCount", error);
  return count ?? 0;
}

const dayFmt = new Intl.DateTimeFormat("pt-BR", { weekday: "long", day: "numeric", month: "long", timeZone: "America/Sao_Paulo" });
const keyFmt = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" });

/** Rótulo do dia ("Hoje", "Ontem" ou a data), no fuso de Brasília. */
export function dayLabel(iso: string, now = Date.now()) {
  const key = keyFmt.format(new Date(iso));
  if (key === keyFmt.format(new Date(now))) return "Hoje";
  if (key === keyFmt.format(new Date(now - 86_400_000))) return "Ontem";
  const label = dayFmt.format(new Date(iso));
  return label.charAt(0).toUpperCase() + label.slice(1);
}
