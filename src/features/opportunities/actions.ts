"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getSession } from "@/lib/auth/dal";
import { parseMoney } from "@/lib/validations/common";
import { opportunitySchema, type OpportunityValues } from "@/lib/validations/opportunity";

/**
 * Oportunidades (lojista). Regras de negócio no banco:
 *  - publicar / republicar / editar: dono com acesso pago (RLS `opportunities_*_paid`);
 *  - encerrar: dono, sem exigir assinatura (`close_opportunity`);
 *  - status só muda pelas funções oficiais; encerrada/expirada não é editável (gatilho);
 *  - republicar = nova oportunidade ligada à anterior (gatilho valida a origem).
 */
export type OpportunityResult = { ok: true } | { ok: false; message: string };

const paidMessage = "Esta loja precisa de assinatura ativa para publicar, republicar ou editar oportunidades.";
const genericError = "Não foi possível salvar agora. Tente novamente em instantes.";

function dbMessage(error: { code?: string } | null) {
  if (!error) return genericError;
  console.error(`[oportunidades] erro ${error.code ?? "desconhecido"}`);
  if (error.code === "42501") return paidMessage;
  if (error.code === "23514") return "A oportunidade não está mais aberta (encerrada ou expirada) e não pode ser alterada.";
  if (error.code === "P0002") return "Oportunidade não encontrada ou já indisponível.";
  return genericError;
}

async function requireLojista() {
  const session = await getSession();
  const p = session?.profile;
  return p && p.status === "ativo" && p.role === "lojista" ? p : null;
}

function toRow(v: OpportunityValues) {
  return {
    state: v.state, city: v.city.trim(), neighborhood: v.neighborhood.trim(), modality: v.modality,
    shift: v.shift.trim(), remuneration: v.remuneration.trim(),
    pay_daily: parseMoney(v.payDaily), pay_per_km: parseMoney(v.payPerKm),
    description: v.description.trim() || null,
  };
}

const publishInput = z.object({ storeId: z.uuid(), values: opportunitySchema, republishedFrom: z.uuid().optional() });

export async function publishOpportunityAction(input: z.input<typeof publishInput>): Promise<OpportunityResult> {
  const parsed = publishInput.safeParse(input);
  if (!parsed.success) return { ok: false, message: "Confira os campos destacados." };
  if (!(await requireLojista())) return { ok: false, message: "Esta ação é exclusiva de contas de lojista ativas." };

  const { storeId, values, republishedFrom } = parsed.data;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("opportunities")
    .insert({ store_id: storeId, ...toRow(values), republished_from: republishedFrom ?? null })
    .select("id")
    .single();
  if (error || !data) return { ok: false, message: dbMessage(error) };
  redirect(`/lojista/oportunidades?publicada=${data.id}`);
}

export async function updateOpportunityAction(id: string, values: z.input<typeof opportunitySchema>): Promise<OpportunityResult> {
  const parsed = opportunitySchema.safeParse(values);
  if (!z.uuid().safeParse(id).success || !parsed.success) return { ok: false, message: "Confira os campos destacados." };
  if (!(await requireLojista())) return { ok: false, message: "Esta ação é exclusiva de contas de lojista ativas." };

  const supabase = await createClient();
  const { data, error } = await supabase.from("opportunities").update(toRow(parsed.data)).eq("id", id).select("id");
  if (error) return { ok: false, message: dbMessage(error) };
  // 0 linhas: não é dono ou a loja está sem acesso pago (RLS filtra em silêncio).
  if (!data?.length) return { ok: false, message: paidMessage };
  refresh();
  return { ok: true };
}

export async function closeOpportunityAction(id: string): Promise<OpportunityResult> {
  if (!z.uuid().safeParse(id).success) return { ok: false, message: genericError };
  if (!(await requireLojista())) return { ok: false, message: "Esta ação é exclusiva de contas de lojista ativas." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("close_opportunity", { p_opportunity_id: id });
  if (error) return { ok: false, message: dbMessage(error) };
  refresh();
  return { ok: true };
}
