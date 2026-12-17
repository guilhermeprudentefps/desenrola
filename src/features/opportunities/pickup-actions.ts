"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { getSession } from "@/lib/auth/dal";
import { savePickupAddress } from "@/lib/supabase/geo-rpc";
import { createClient } from "@/lib/supabase/server";

export type PickupResult = { ok: true } | { ok: false; message: string };

const input = z.object({
  opportunityId: z.uuid(),
  // CHECK no banco: 5 a 200 caracteres. Vazio = remover.
  address: z.string().trim().max(200, "Máximo de 200 caracteres").refine((v) => v === "" || v.length >= 5, "Informe ao menos 5 caracteres"),
});

/**
 * Endereço de retirada (opcional) da oportunidade, mostrado ao motoboy junto do endereço comercial.
 * Regras no banco (RLS de `opportunity_pickups`): dono, acesso pago, oportunidade aberta.
 * Depende da migration `20261217000100_geo_ranking`.
 */
export async function savePickupAddressAction(raw: z.input<typeof input>): Promise<PickupResult> {
  const parsed = input.safeParse(raw);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? "Confira o endereço." };
  const session = await getSession();
  const p = session?.profile;
  if (!p || p.status !== "ativo" || p.role !== "lojista") return { ok: false, message: "Esta ação é exclusiva de contas de lojista ativas." };

  const supabase = await createClient();
  const r = await savePickupAddress(supabase, parsed.data.opportunityId, parsed.data.address || null);
  if (r.status === "unavailable") return { ok: false, message: "Endereço de retirada ainda não está disponível." };
  if (r.status === "error") {
    console.error(`[retirada] erro ${r.code}`);
    return { ok: false, message: r.code === "42501" ? "Só é possível alterar a retirada de oportunidades abertas, com assinatura ativa." : "Não foi possível salvar agora." };
  }
  if (!r.data) return { ok: false, message: "Só é possível alterar a retirada de oportunidades abertas, com assinatura ativa." };
  refresh();
  return { ok: true };
}
