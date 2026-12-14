"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getSession } from "@/lib/auth/dal";

/**
 * Ações administrativas. Só via RPCs do banco, que conferem `is_admin()` e gravam auditoria:
 *  - admin_set_account_status → gatilho profiles_audit (com o motivo em app.audit_reason);
 *  - admin_resolve_report     → audit 'report.decision' + notas internas em report_moderation.
 */
export type AdminResult = { ok: true } | { ok: false; message: string };

async function isAdmin() {
  const session = await getSession();
  return session?.profile?.role === "admin" && session.profile.status === "ativo";
}

function message(error: { code?: string; message?: string }) {
  console.error(`[admin] erro ${error.code ?? "desconhecido"}`);
  switch (error.code) {
    case "42501": return "Ação não permitida (sem permissão de administrador ou tentativa na própria conta).";
    case "P0002": return "Registro não encontrado ou em processo de exclusão.";
    case "22023": return "Dados inválidos: confira o motivo e o status.";
    default: return "Não foi possível concluir agora.";
  }
}

const statusInput = z.object({
  profileId: z.uuid(),
  status: z.enum(["ativo", "suspenso"]),
  reason: z.string().trim().min(5, "Descreva o motivo (mín. 5 caracteres)").max(500),
});

export async function setAccountStatusAction(input: z.input<typeof statusInput>): Promise<AdminResult> {
  const parsed = statusInput.safeParse(input);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? "Dados inválidos." };
  if (!(await isAdmin())) return { ok: false, message: "Acesso restrito a administradores." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_set_account_status", {
    p_profile_id: parsed.data.profileId, p_status: parsed.data.status, p_reason: parsed.data.reason,
  });
  if (error) return { ok: false, message: message(error) };
  refresh();
  return { ok: true };
}

const reportInput = z.object({
  reportId: z.uuid(),
  status: z.enum(["aberta", "em_analise", "resolvida", "descartada"]),
  notes: z.string().trim().max(4000).optional(),
});

export async function resolveReportAction(input: z.input<typeof reportInput>): Promise<AdminResult> {
  const parsed = reportInput.safeParse(input);
  if (!parsed.success) return { ok: false, message: "Dados inválidos." };
  if (!(await isAdmin())) return { ok: false, message: "Acesso restrito a administradores." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_resolve_report", {
    p_report_id: parsed.data.reportId, p_status: parsed.data.status, p_notes: parsed.data.notes || undefined,
  });
  if (error) return { ok: false, message: message(error) };
  refresh();
  return { ok: true };
}
