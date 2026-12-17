"use server";

import { refresh } from "next/cache";
import { cookies } from "next/headers";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getSession, type Profile } from "@/lib/auth/dal";
import { normalizePhone, phoneSchema } from "@/lib/validations/common";
import { normalizeCnpj } from "@/lib/validations/cnpj";
import { courierProfileSchema } from "@/lib/validations/auth";
import { storeAddressColumns, storeSchema } from "@/lib/validations/store";
import { STORE_COOKIE } from "./constants";

/**
 * Escrita de perfil e lojas. Sempre com a sessão do usuário (chave pública):
 * o RLS confere dono e papel no banco; a checagem de papel aqui só melhora a mensagem.
 */
/** `redirectTo`: o cliente abre o destino com navegação completa (sem redirect() dentro da action). */
export type SaveResult = { ok: true; redirectTo?: string } | { ok: false; message: string; storeId?: string };

const genericError = "Não foi possível salvar agora. Tente novamente em instantes.";

/** Registra só o código do erro (sem dados pessoais) para diagnóstico no servidor. */
function logDbError(where: string, error: { code?: string } | null) {
  if (error) console.error(`[conta] ${where}: erro ${error.code ?? "desconhecido"}`);
}

async function requireActive(role: Profile["role"]) {
  const session = await getSession();
  const profile = session?.profile;
  if (!profile || profile.status !== "ativo" || profile.role !== role) return null;
  return profile;
}

/** Cria ou atualiza o perfil profissional do motoboy (`courier_profiles` + `courier_private`). */
export async function saveCourierProfileAction(input: z.input<typeof courierProfileSchema>, opts?: { redirectTo?: string }): Promise<SaveResult> {
  const parsed = courierProfileSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: "Confira os campos destacados." };
  const profile = await requireActive("motoboy");
  if (!profile) return { ok: false, message: "Esta ação é exclusiva de contas de motoboy ativas." };

  const v = parsed.data;
  const supabase = await createClient();
  const fields = {
    display_name: v.displayName.trim(),
    state: v.state,
    city: v.city.trim(),
    neighborhood: v.neighborhood.trim(),
    show_phone: v.showPhone,
    show_whatsapp: v.showWhatsapp,
  };

  const { data: current, error: readError } = await supabase
    .from("courier_profiles").select("user_id").eq("user_id", profile.id).maybeSingle();
  if (readError) { logDbError("ler perfil", readError); return { ok: false, message: genericError }; }

  const { error: profileError } = current
    ? await supabase.from("courier_profiles").update(fields).eq("user_id", profile.id)
    : await supabase.from("courier_profiles").insert({ user_id: profile.id, ...fields });
  if (profileError) { logDbError("gravar perfil", profileError); return { ok: false, message: genericError }; }

  // Upsert exigiria UPDATE em user_id (não concedido): lê e decide entre insert/update.
  const { data: priv } = await supabase.from("courier_private").select("user_id").eq("user_id", profile.id).maybeSingle();
  const { error: privError } = priv
    ? await supabase.from("courier_private").update({ birth_date: v.birthDate }).eq("user_id", profile.id)
    : await supabase.from("courier_private").insert({ user_id: profile.id, birth_date: v.birthDate });
  if (privError) { logDbError("gravar data de nascimento", privError); return { ok: false, message: genericError }; }

  if (opts?.redirectTo === "/motoboy") return { ok: true, redirectTo: "/motoboy" };
  refresh();
  return { ok: true };
}

export async function setAvailabilityAction(isAvailable: boolean): Promise<SaveResult> {
  if (typeof isAvailable !== "boolean") return { ok: false, message: genericError };
  const profile = await requireActive("motoboy");
  if (!profile) return { ok: false, message: "Esta ação é exclusiva de contas de motoboy ativas." };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("courier_profiles")
    .update({ is_available: isAvailable })
    .eq("user_id", profile.id)
    .select("is_available")
    .maybeSingle();
  if (error || data?.is_available !== isAvailable) {
    logDbError("disponibilidade", error);
    return { ok: false, message: genericError };
  }
  refresh();
  return { ok: true };
}

const accountInput = z.object({
  fullName: z.string().trim().min(2, "Informe seu nome completo").max(120, "Máximo de 120 caracteres"),
  phone: phoneSchema,
});

/** Nome e celular da conta (`profiles`: só estas colunas têm UPDATE concedido). */
export async function updateAccountAction(input: z.input<typeof accountInput>): Promise<SaveResult> {
  const parsed = accountInput.safeParse(input);
  if (!parsed.success) return { ok: false, message: "Confira nome e celular." };
  const session = await getSession();
  if (!session?.profile || session.profile.status !== "ativo") return { ok: false, message: "Sessão expirada. Entre novamente." };

  const supabase = await createClient();
  const { error } = await supabase
    .from("profiles")
    .update({ full_name: parsed.data.fullName, phone: normalizePhone(parsed.data.phone) })
    .eq("id", session.profile.id);
  if (error) { logDbError("conta", error); return { ok: false, message: genericError }; }
  refresh();
  return { ok: true };
}

const storeInput = z.object({
  store: storeSchema,
  /** Loja já criada numa tentativa anterior cujo complemento privado falhou. */
  pendingStoreId: z.uuid().optional(),
});

/**
 * Cria uma loja (`stores`) e seus dados privados (`store_private`).
 * São duas escritas: se a segunda falhar (ex.: CNPJ já usado), a loja criada é devolvida
 * em `storeId` e a próxima tentativa só completa os dados privados (sem duplicar a loja).
 */
export async function createStoreAction(input: z.input<typeof storeInput>, opts?: { redirectTo?: string }): Promise<SaveResult> {
  const parsed = storeInput.safeParse(input);
  if (!parsed.success) return { ok: false, message: "Confira os campos destacados." };
  const profile = await requireActive("lojista");
  if (!profile) return { ok: false, message: "Esta ação é exclusiva de contas de lojista ativas." };

  const v = parsed.data.store;
  const supabase = await createClient();
  const fields = {
    name: v.name.trim(),
    description: v.description.trim() || null,
    state: v.state,
    city: v.city.trim(),
    neighborhood: v.neighborhood.trim(),
    show_phone: v.showPhone,
    show_whatsapp: v.showWhatsapp,
  };

  let storeId = parsed.data.pendingStoreId;
  if (storeId) {
    // Só segue se a loja pendente for mesmo do usuário (RLS no update garante; 0 linhas = não é dono).
    const { data: updated, error } = await supabase.from("stores").update(fields).eq("id", storeId).select("id");
    if (error || !updated?.length) { logDbError("retomar loja", error); return { ok: false, message: genericError }; }
  } else {
    const { data: created, error } = await supabase
      .from("stores").insert({ owner_id: profile.id, ...fields }).select("id").single();
    if (error || !created) { logDbError("criar loja", error); return { ok: false, message: genericError }; }
    storeId = created.id;
  }

  const { error: privError } = await supabase.from("store_private").insert({
    store_id: storeId,
    phone: v.storePhone.trim() ? normalizePhone(v.storePhone) : null,
    whatsapp: v.storeWhatsapp.trim() ? normalizePhone(v.storeWhatsapp) : null,
    cnpj: v.cnpj.trim() ? normalizeCnpj(v.cnpj) : null,
    ...storeAddressColumns(v),
  });
  if (privError && privError.code !== "23505") {
    logDbError("dados privados da loja", privError);
    return { ok: false, storeId, message: "A loja foi criada, mas os contatos não foram salvos. Tente salvar de novo." };
  }
  if (privError?.code === "23505") {
    // Unicidade: CNPJ já cadastrado em outra loja (ou dados privados já gravados).
    const { data: existing } = await supabase.from("store_private").select("store_id").eq("store_id", storeId).maybeSingle();
    if (!existing) {
      return { ok: false, storeId, message: "Este CNPJ já está cadastrado em outra loja. Confira o número ou deixe o campo em branco." };
    }
  }

  return { ok: true, redirectTo: opts?.redirectTo === "/lojista" ? "/lojista" : "/lojista/lojas" };
}

// ------------------------------------------------------------------ Lojas

export async function selectStoreAction(storeId: string): Promise<SaveResult> {
  if (!z.uuid().safeParse(storeId).success) return { ok: false, message: genericError };
  const profile = await requireActive("lojista");
  if (!profile) return { ok: false, message: "Sessão expirada. Entre novamente." };
  const supabase = await createClient();
  const { data } = await supabase.rpc("list_my_stores").select("id").eq("id", storeId);
  if (!data?.length) return { ok: false, message: "Loja não encontrada." };
  (await cookies()).set(STORE_COOKIE, storeId, { path: "/lojista", httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", maxAge: 60 * 60 * 24 * 180 });
  refresh();
  return { ok: true };
}

/** Edita dados públicos (`stores`) e privados (`store_private`) de uma loja do usuário. */
export async function updateStoreAction(storeId: string, input: z.input<typeof storeSchema>): Promise<SaveResult> {
  const parsed = storeSchema.safeParse(input);
  if (!z.uuid().safeParse(storeId).success || !parsed.success) return { ok: false, message: "Confira os campos destacados." };
  const profile = await requireActive("lojista");
  if (!profile) return { ok: false, message: "Esta ação é exclusiva de contas de lojista ativas." };

  const v = parsed.data;
  const supabase = await createClient();
  const { data: updated, error } = await supabase
    .from("stores")
    .update({
      name: v.name.trim(), description: v.description.trim() || null, state: v.state, city: v.city.trim(),
      neighborhood: v.neighborhood.trim(), show_phone: v.showPhone, show_whatsapp: v.showWhatsapp,
    })
    .eq("id", storeId)
    .select("id");
  if (error || !updated?.length) { logDbError("editar loja", error); return { ok: false, message: genericError }; }

  const priv = {
    phone: v.storePhone.trim() ? normalizePhone(v.storePhone) : null,
    whatsapp: v.storeWhatsapp.trim() ? normalizePhone(v.storeWhatsapp) : null,
    cnpj: v.cnpj.trim() ? normalizeCnpj(v.cnpj) : null,
    ...storeAddressColumns(v),
  };
  const { data: existing } = await supabase.from("store_private").select("store_id").eq("store_id", storeId).maybeSingle();
  const { error: privError } = existing
    ? await supabase.from("store_private").update(priv).eq("store_id", storeId)
    : await supabase.from("store_private").insert({ store_id: storeId, ...priv });
  if (privError?.code === "23505") return { ok: false, message: "Este CNPJ já está cadastrado em outra loja. Os demais dados foram salvos." };
  if (privError) { logDbError("editar dados privados", privError); return { ok: false, message: genericError }; }

  return { ok: true, redirectTo: "/lojista/lojas" };
}

/** "Procurando motoboys" da loja (aviso público; só aparece com a loja visível). */
export async function setStoreSearchingAction(storeId: string, isSearching: boolean): Promise<SaveResult> {
  if (!z.uuid().safeParse(storeId).success || typeof isSearching !== "boolean") return { ok: false, message: genericError };
  const profile = await requireActive("lojista");
  if (!profile) return { ok: false, message: "Esta ação é exclusiva de contas de lojista ativas." };
  const supabase = await createClient();
  const { data, error } = await supabase.from("stores").update({ is_searching: isSearching }).eq("id", storeId).select("id");
  if (error || !data?.length) { logDbError("procurando motoboys", error); return { ok: false, message: genericError }; }
  refresh();
  return { ok: true };
}
