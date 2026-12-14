"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getSession } from "@/lib/auth/dal";

/**
 * Fila de interesse (motoboy ↔ loja). Regras no banco:
 *  - entrar: só motoboy ativo, em loja visível (RLS `interests_insert_own`); uma entrada ativa por loja;
 *  - sair: marca `removed_at` (o histórico fica); voltar cria um novo registro;
 *  - a fila não tem prioridade por ordem de entrada.
 */
export type InterestResult = { ok: true } | { ok: false; message: string };

async function requireMotoboy() {
  const session = await getSession();
  const p = session?.profile;
  return p && p.status === "ativo" && p.role === "motoboy" ? p : null;
}

const joinInput = z.object({ storeId: z.uuid(), opportunityId: z.uuid().optional() });

export async function joinQueueAction(input: z.input<typeof joinInput>): Promise<InterestResult> {
  const parsed = joinInput.safeParse(input);
  if (!parsed.success) return { ok: false, message: "Pedido inválido." };
  const profile = await requireMotoboy();
  if (!profile) return { ok: false, message: "Somente motoboys com conta ativa entram em filas de interesse." };

  const supabase = await createClient();
  const { error } = await supabase.from("interests").insert({
    store_id: parsed.data.storeId,
    courier_id: profile.id,
    source_opportunity_id: parsed.data.opportunityId ?? null,
  });
  if (error?.code === "23505") { refresh(); return { ok: true }; } // já estava na fila
  if (error) {
    console.error(`[interesses] entrar: erro ${error.code ?? "desconhecido"}`);
    return { ok: false, message: error.code === "42501" ? "Esta loja não está aceitando interessados no momento." : "Não foi possível entrar na fila agora." };
  }
  refresh();
  return { ok: true };
}

export async function leaveQueueAction(storeId: string): Promise<InterestResult> {
  if (!z.uuid().safeParse(storeId).success) return { ok: false, message: "Pedido inválido." };
  const profile = await requireMotoboy();
  if (!profile) return { ok: false, message: "Sessão expirada. Entre novamente." };

  const supabase = await createClient();
  const { error } = await supabase
    .from("interests")
    .update({ removed_at: new Date().toISOString() }) // o gatilho grava o horário do servidor
    .eq("store_id", storeId)
    .eq("courier_id", profile.id)
    .is("removed_at", null);
  if (error) {
    console.error(`[interesses] sair: erro ${error.code ?? "desconhecido"}`);
    return { ok: false, message: "Não foi possível sair da fila agora." };
  }
  refresh();
  return { ok: true };
}
