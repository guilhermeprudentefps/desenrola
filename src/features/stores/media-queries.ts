import "server-only";
import { createClient } from "@/lib/supabase/server";

export const STORE_MEDIA_BUCKET = "store-media";
export const MAX_STORE_PHOTOS = 20; // CHECK position between 0 and 19

/** URLs temporárias de mídia de loja (bucket privado; o Storage decide quem lê). */
export async function signStoreMedia(paths: (string | null | undefined)[]) {
  const unique = [...new Set(paths.filter((p): p is string => Boolean(p)))];
  const map = new Map<string, string>();
  if (unique.length === 0) return map;
  const supabase = await createClient();
  const { data, error } = await supabase.storage.from(STORE_MEDIA_BUCKET).createSignedUrls(unique, 3600);
  if (error) { console.error(`[midia loja] erro ${error.name ?? "desconhecido"}`); return map; }
  for (const item of data ?? []) if (item.path && item.signedUrl && !item.error) map.set(item.path, item.signedUrl);
  return map;
}

/** Logo e fotos das lojas do usuário (dono lê via list_my_stores e RLS de store_photos). */
export async function getStoresMedia(storeIds: string[]) {
  const result = new Map<string, { logoPath: string | null; logoUrl: string | null; photos: { id: string; path: string; url: string | null; position: number }[] }>();
  if (storeIds.length === 0) return result;
  const supabase = await createClient();
  const [{ data: stores }, { data: photos }] = await Promise.all([
    supabase.rpc("list_my_stores").select("id, logo_path").in("id", storeIds),
    supabase.from("store_photos").select("id, store_id, storage_path, position").in("store_id", storeIds).order("position"),
  ]);
  const urls = await signStoreMedia([...(stores ?? []).map((s) => s.logo_path), ...(photos ?? []).map((p) => p.storage_path)]);
  for (const s of stores ?? []) {
    result.set(s.id, {
      logoPath: s.logo_path,
      logoUrl: s.logo_path ? urls.get(s.logo_path) ?? null : null,
      photos: (photos ?? []).filter((p) => p.store_id === s.id).map((p) => ({ id: p.id, path: p.storage_path, url: urls.get(p.storage_path) ?? null, position: p.position })),
    });
  }
  return result;
}
