"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { getMyStores } from "@/features/account/queries";
import { getSession } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";

/**
 * Logo e fotos da loja. O arquivo é enviado pelo navegador ao bucket `store-media`, na pasta da
 * loja (política owns_store_folder). Aqui só se valida o caminho (mesmo padrão dos CHECKs) e grava
 * `stores.logo_path` / `store_photos` sob RLS (dono, sem exclusão em andamento). Arquivos
 * substituídos ou removidos são apagados do Storage pelo próprio dono.
 */
const BUCKET = "store-media";
const UUID = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";
export type MediaResult = { ok: true } | { ok: false; message: string };

async function ownStore(storeId: string) {
  if (!z.uuid().safeParse(storeId).success) return null;
  const session = await getSession();
  if (session?.profile?.role !== "lojista" || session.profile.status !== "ativo") return null;
  return (await getMyStores()).find((s) => s.id === storeId) ?? null;
}
const validPath = (storeId: string, path: unknown) => typeof path === "string" && new RegExp(`^${storeId}/${UUID}\\.(jpg|jpeg|png|webp)$`).test(path);
const fail = (where: string, code?: string): MediaResult => {
  console.error(`[midia loja] ${where}: erro ${code ?? "desconhecido"}`);
  return { ok: false, message: "Não foi possível salvar agora. Tente novamente." };
};

export async function setStoreLogoAction(storeId: string, path: string): Promise<MediaResult> {
  const store = await ownStore(storeId);
  if (!store) return { ok: false, message: "Loja não encontrada." };
  if (!validPath(storeId, path)) return { ok: false, message: "Arquivo inválido." };
  const supabase = await createClient();
  const { data: current } = await supabase.rpc("list_my_stores").select("logo_path").eq("id", storeId).maybeSingle();
  const { error } = await supabase.from("stores").update({ logo_path: path }).eq("id", storeId);
  if (error) { await supabase.storage.from(BUCKET).remove([path]); return fail("logo", error.code); }
  if (current?.logo_path && current.logo_path !== path) await supabase.storage.from(BUCKET).remove([current.logo_path]);
  refresh();
  return { ok: true };
}

export async function removeStoreLogoAction(storeId: string): Promise<MediaResult> {
  const store = await ownStore(storeId);
  if (!store) return { ok: false, message: "Loja não encontrada." };
  const supabase = await createClient();
  const { data: current } = await supabase.rpc("list_my_stores").select("logo_path").eq("id", storeId).maybeSingle();
  if (!current?.logo_path) return { ok: true };
  const { error } = await supabase.from("stores").update({ logo_path: null }).eq("id", storeId);
  if (error) return fail("remover logo", error.code);
  await supabase.storage.from(BUCKET).remove([current.logo_path]);
  refresh();
  return { ok: true };
}

export async function addStorePhotoAction(storeId: string, path: string): Promise<MediaResult> {
  const store = await ownStore(storeId);
  if (!store) return { ok: false, message: "Loja não encontrada." };
  if (!validPath(storeId, path)) return { ok: false, message: "Arquivo inválido." };
  const supabase = await createClient();
  const { data: existing } = await supabase.from("store_photos").select("position").eq("store_id", storeId);
  const used = new Set((existing ?? []).map((p) => p.position));
  const position = Array.from({ length: 20 }, (_, i) => i).find((i) => !used.has(i));
  if (position === undefined) { await supabase.storage.from(BUCKET).remove([path]); return { ok: false, message: "Limite de 20 fotos atingido." }; }
  const { error } = await supabase.from("store_photos").insert({ store_id: storeId, storage_path: path, position });
  if (error) { await supabase.storage.from(BUCKET).remove([path]); return fail("foto", error.code); }
  refresh();
  return { ok: true };
}

export async function removeStorePhotoAction(storeId: string, photoId: string): Promise<MediaResult> {
  const store = await ownStore(storeId);
  if (!store || !z.uuid().safeParse(photoId).success) return { ok: false, message: "Foto não encontrada." };
  const supabase = await createClient();
  const { data: photo } = await supabase.from("store_photos").select("storage_path").eq("id", photoId).eq("store_id", storeId).maybeSingle();
  if (!photo) return { ok: false, message: "Foto não encontrada." };
  const { error } = await supabase.from("store_photos").delete().eq("id", photoId).eq("store_id", storeId);
  if (error) return fail("remover foto", error.code);
  await supabase.storage.from(BUCKET).remove([photo.storage_path]);
  refresh();
  return { ok: true };
}
