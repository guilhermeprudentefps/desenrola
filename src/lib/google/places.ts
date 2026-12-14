import "server-only";

/**
 * Integração PREPARADA com Google Places API (New) para fotos reais de fachadas.
 *
 * Estado: desligada. Só funciona com GOOGLE_PLACES_API_KEY definida (somente no servidor) e,
 * para uso nas lojas, depende de uma coluna `stores.google_place_id` que AINDA NÃO EXISTE
 * (exige migration + aprovação; DECISIONS, Fase 10). Nenhuma tela chama este módulo hoje.
 *
 * Regras (termos do Google Maps Platform):
 *  - o `place_id` pode ser guardado; as fotos NÃO: busque o link a cada exibição (ele expira);
 *  - exibir SEMPRE a atribuição dos autores (`authorAttributions`) junto da foto;
 *  - nunca apresentar imagem ilustrativa como se fosse a fachada real; sem foto real → sem foto.
 */

const API = "https://places.googleapis.com/v1";

export type PlaceCandidate = { placeId: string; name: string; address: string };
export type PlacePhoto = { url: string; width: number; height: number; attributions: { name: string; uri?: string }[] };

function apiKey(): string | null {
  const k = process.env.GOOGLE_PLACES_API_KEY?.trim();
  return k ? k : null;
}

export function isPlacesConfigured() {
  return apiKey() !== null;
}

/** Busca candidatos para o lojista confirmar qual é a sua loja (nunca vincular automaticamente). */
export async function searchPlaces(query: string, opts: { city?: string; max?: number } = {}): Promise<PlaceCandidate[]> {
  const key = apiKey();
  if (!key) return [];
  const textQuery = opts.city ? `${query}, ${opts.city}` : query;
  const res = await fetch(`${API}/places:searchText`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Goog-Api-Key": key,
      "X-Goog-FieldMask": "places.id,places.displayName,places.formattedAddress",
    },
    body: JSON.stringify({ textQuery, languageCode: "pt-BR", regionCode: "BR", pageSize: Math.min(opts.max ?? 5, 10) }),
    cache: "no-store",
  });
  if (!res.ok) return [];
  const data = (await res.json()) as { places?: { id: string; displayName?: { text?: string }; formattedAddress?: string }[] };
  return (data.places ?? []).map((p) => ({ placeId: p.id, name: p.displayName?.text ?? "", address: p.formattedAddress ?? "" }));
}

/** Fotos reais do local com atribuições. Retorna [] sem chave, sem fotos ou em erro. */
export async function getPlacePhotos(placeId: string, opts: { max?: number; maxWidthPx?: number } = {}): Promise<PlacePhoto[]> {
  const key = apiKey();
  if (!key || !/^[A-Za-z0-9_-]{10,}$/.test(placeId)) return [];
  const res = await fetch(`${API}/places/${placeId}`, {
    headers: { "X-Goog-Api-Key": key, "X-Goog-FieldMask": "photos" },
    cache: "no-store",
  });
  if (!res.ok) return [];
  const data = (await res.json()) as {
    photos?: { name: string; widthPx: number; heightPx: number; authorAttributions?: { displayName?: string; uri?: string }[] }[];
  };
  const photos = (data.photos ?? []).slice(0, opts.max ?? 3);
  const out = await Promise.all(
    photos.map(async (p): Promise<PlacePhoto | null> => {
      const u = new URL(`${API}/${p.name}/media`);
      u.searchParams.set("maxWidthPx", String(opts.maxWidthPx ?? 960));
      u.searchParams.set("skipHttpRedirect", "true");
      const r = await fetch(u, { headers: { "X-Goog-Api-Key": key }, cache: "no-store" });
      if (!r.ok) return null;
      const { photoUri } = (await r.json()) as { photoUri?: string };
      if (!photoUri) return null;
      return {
        url: photoUri,
        width: p.widthPx,
        height: p.heightPx,
        attributions: (p.authorAttributions ?? []).map((a) => ({ name: a.displayName ?? "Google Maps", uri: a.uri })),
      };
    }),
  );
  return out.filter((p): p is PlacePhoto => p !== null);
}
