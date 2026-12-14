"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getSession } from "@/lib/auth/dal";

/** Marca notificações como lidas (só `read_at` é gravável; RLS restringe ao destinatário). */
export async function markNotificationsReadAction(ids: string[] | "all"): Promise<{ ok: boolean }> {
  const session = await getSession();
  if (!session?.profile) return { ok: false };
  if (ids !== "all" && !z.array(z.uuid()).max(100).safeParse(ids).success) return { ok: false };

  const supabase = await createClient();
  let query = supabase.from("notifications").update({ read_at: new Date().toISOString() }).is("read_at", null).eq("recipient_id", session.profile.id);
  if (ids !== "all") query = query.in("id", ids);
  const { error } = await query;
  if (error) console.error(`[notificacoes] erro ${error.code ?? "desconhecido"}`);
  refresh();
  return { ok: !error };
}
