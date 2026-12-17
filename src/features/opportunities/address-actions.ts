"use server";

import { z } from "zod";
import { getSession } from "@/lib/auth/dal";
import { getOpportunityAddress, type OpportunityAddress } from "@/lib/supabase/geo-rpc";
import { createClient } from "@/lib/supabase/server";

export type AddressResult =
  | { status: "ok"; address: OpportunityAddress }
  /** Migration de endereço ainda não aplicada: a tela segue mostrando só bairro/cidade. */
  | { status: "unavailable" }
  /** Oportunidade encerrada, loja oculta, conta inativa ou id inexistente (mesma resposta). */
  | { status: "denied" };

/**
 * Endereço comercial completo + endereço de retirada de UMA oportunidade aberta. Quem decide é o
 * banco (`get_opportunity_address`): motoboy ativo, loja pública e oportunidade aberta, ou o dono.
 * Não exige interesse nem contato prévio (regra aprovada).
 */
export async function getOpportunityAddressAction(opportunityId: string): Promise<AddressResult> {
  const id = z.uuid().safeParse(opportunityId);
  if (!id.success) return { status: "denied" };
  const session = await getSession();
  if (!session?.profile || session.profile.status !== "ativo") return { status: "denied" };

  const supabase = await createClient();
  const r = await getOpportunityAddress(supabase, id.data);
  if (r.status === "unavailable") return { status: "unavailable" };
  if (r.status === "error") {
    if (r.code !== "42501") console.error(`[endereço oportunidade] erro ${r.code}`);
    return { status: "denied" };
  }
  return r.data ? { status: "ok", address: r.data } : { status: "denied" };
}
