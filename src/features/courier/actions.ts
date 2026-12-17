"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { getSession } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import { isMissingGeoSupport } from "@/lib/supabase/geo-rpc";
import { sanitizeNeighborhood } from "@/lib/geo/neighborhoods";
import { normalizeSearch } from "@/lib/utils/text";

const PHOTO_BUCKET = "courier-photos";
export type CourierResult = { ok: true } | { ok: false; message: string };

async function activeCourier() {
  const session = await getSession();
  const p = session?.profile;
  return p && p.role === "motoboy" && p.status === "ativo" ? p : null;
}

const UUID = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";

/**
 * Grava a foto já enviada ao Storage (o upload é feito pelo navegador, com a sessão, na pasta
 * do próprio perfil: política courier_photos_insert_own). Mesma regra do CHECK do banco.
 * A foto anterior é removida do Storage (arquivo do próprio usuário, política *_delete_own).
 */
export async function setCourierPhotoAction(path: string): Promise<CourierResult> {
  const profile = await activeCourier();
  if (!profile) return { ok: false, message: "Esta ação é exclusiva de contas de motoboy ativas." };
  if (typeof path !== "string" || !new RegExp(`^${profile.id}/${UUID}\\.(jpg|jpeg|png|webp)$`).test(path)) {
    return { ok: false, message: "Arquivo de foto inválido." };
  }
  const supabase = await createClient();
  const { data: current } = await supabase.from("courier_profiles").select("photo_path").eq("user_id", profile.id).maybeSingle();
  const { error } = await supabase.from("courier_profiles").update({ photo_path: path }).eq("user_id", profile.id);
  if (error) {
    console.error(`[foto] gravar: erro ${error.code ?? "desconhecido"}`);
    await supabase.storage.from(PHOTO_BUCKET).remove([path]); // não deixa arquivo órfão
    return { ok: false, message: "Não foi possível salvar a foto. Tente novamente." };
  }
  if (current?.photo_path && current.photo_path !== path) await supabase.storage.from(PHOTO_BUCKET).remove([current.photo_path]);
  refresh();
  return { ok: true };
}

export async function removeCourierPhotoAction(): Promise<CourierResult> {
  const profile = await activeCourier();
  if (!profile) return { ok: false, message: "Esta ação é exclusiva de contas de motoboy ativas." };
  const supabase = await createClient();
  const { data: current } = await supabase.from("courier_profiles").select("photo_path").eq("user_id", profile.id).maybeSingle();
  if (!current?.photo_path) return { ok: true };
  const { error } = await supabase.from("courier_profiles").update({ photo_path: null }).eq("user_id", profile.id);
  if (error) { console.error(`[foto] remover: erro ${error.code ?? "desconhecido"}`); return { ok: false, message: "Não foi possível remover a foto agora." }; }
  await supabase.storage.from(PHOTO_BUCKET).remove([current.photo_path]);
  refresh();
  return { ok: true };
}

const skillsSchema = z
  .array(z.string().trim().min(2, "Cada habilidade precisa de ao menos 2 caracteres").max(40, "Máximo de 40 caracteres por habilidade"))
  .max(20, "Máximo de 20 habilidades");

/** Habilidades (`courier_profiles.skills`, CHECK de até 20 itens). Duplicadas são ignoradas. */
export async function saveSkillsAction(raw: string[]): Promise<CourierResult> {
  const parsed = skillsSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? "Habilidades inválidas." };
  const profile = await activeCourier();
  if (!profile) return { ok: false, message: "Esta ação é exclusiva de contas de motoboy ativas." };
  const seen = new Set<string>();
  const skills = parsed.data.filter((s) => { const k = s.toLocaleLowerCase("pt-BR"); if (seen.has(k)) return false; seen.add(k); return true; });
  const supabase = await createClient();
  const { error } = await supabase.from("courier_profiles").update({ skills }).eq("user_id", profile.id);
  if (error) { console.error(`[habilidades] erro ${error.code ?? "desconhecido"}`); return { ok: false, message: "Não foi possível salvar as habilidades agora." }; }
  refresh();
  return { ok: true };
}

const servedSchema = z
  .array(z.string().trim().min(2, "Cada bairro precisa de ao menos 2 caracteres").max(80, "Máximo de 80 caracteres por bairro"))
  .max(20, "Máximo de 20 bairros");

/**
 * Bairros atendidos (`courier_profiles.served_neighborhoods`, CHECK de até 20 itens de 2 a 80
 * caracteres). Depende da migration `20261217000100_geo_ranking`: sem ela, responde que o recurso
 * ainda não está disponível. Só nomes de bairro; nunca endereço residencial.
 */
export async function saveServedNeighborhoodsAction(raw: string[]): Promise<CourierResult> {
  const parsed = servedSchema.safeParse(Array.isArray(raw) ? raw.map((s) => (typeof s === "string" ? sanitizeNeighborhood(s) : s)) : raw);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? "Bairros inválidos." };
  const profile = await activeCourier();
  if (!profile) return { ok: false, message: "Esta ação é exclusiva de contas de motoboy ativas." };
  const seen = new Set<string>();
  const served = parsed.data.filter((s) => { const k = normalizeSearch(s); if (seen.has(k)) return false; seen.add(k); return true; });
  const supabase = await createClient();
  // Coluna fora de database.types.ts até a migration ser aplicada e os tipos regenerados.
  const { error } = await supabase.from("courier_profiles").update({ served_neighborhoods: served } as never).eq("user_id", profile.id);
  if (isMissingGeoSupport(error)) return { ok: false, message: "Bairros atendidos ainda não estão disponíveis." };
  if (error) { console.error(`[bairros atendidos] erro ${error.code ?? "desconhecido"}`); return { ok: false, message: "Não foi possível salvar os bairros agora." }; }
  refresh();
  return { ok: true };
}
