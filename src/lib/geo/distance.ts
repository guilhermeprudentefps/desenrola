/**
 * Distância geográfica aproximada (fórmula de haversine, Terra esférica de raio médio 6.371 km).
 *
 * Regras do DESENROLA (DECISIONS, pendência 4 decidida em 2026-12-17):
 *  - a posição do motoboy é o CENTROIDE DO BAIRRO cadastrado: nunca GPS, nunca endereço residencial;
 *  - sem coordenada confiável, a distância é "indisponível" (`null`), nunca estimada ou inventada;
 *  - a busca de motoboys pelo lojista tem raio máximo de 30 km.
 *
 * Módulo puro (sem React, sem Supabase): usado na demonstração e pronto para o servidor.
 */

export type LatLng = { lat: number; lng: number };

/** Raio máximo da busca de motoboys a partir do estabelecimento. */
export const MAX_SEARCH_RADIUS_KM = 30;

const EARTH_RADIUS_KM = 6371.0088;
const toRad = (deg: number) => (deg * Math.PI) / 180;

/** Coordenada utilizável: números finitos dentro dos limites e diferente de (0, 0) (valor típico de "sem dado"). */
export function isValidLatLng(p: Partial<LatLng> | null | undefined): p is LatLng {
  if (!p || typeof p.lat !== "number" || typeof p.lng !== "number") return false;
  if (!Number.isFinite(p.lat) || !Number.isFinite(p.lng)) return false;
  if (Math.abs(p.lat) > 90 || Math.abs(p.lng) > 180) return false;
  return !(p.lat === 0 && p.lng === 0);
}

/** Distância em km entre dois pontos; `null` quando algum dos dois não tem coordenada válida. */
export function distanceKm(a: LatLng | null | undefined, b: LatLng | null | undefined): number | null {
  if (!isValidLatLng(a) || !isValidLatLng(b)) return null;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Dentro do raio (inclusive). Sem coordenada, NÃO está dentro: não se presume proximidade. */
export function isWithinRadius(origin: LatLng | null | undefined, point: LatLng | null | undefined, radiusKm = MAX_SEARCH_RADIUS_KM): boolean {
  const d = distanceKm(origin, point);
  return d !== null && d <= Math.min(radiusKm, MAX_SEARCH_RADIUS_KM);
}

/**
 * Texto da distância APROXIMADA. Arredonda para não sugerir precisão que a origem (centroide de
 * bairro) não tem: abaixo de 1 km → "menos de 1 km"; até 10 km → meio quilômetro; acima → km inteiro.
 */
export function formatApproxDistance(km: number | null): string {
  if (km === null || !Number.isFinite(km)) return "Distância indisponível";
  if (km < 1) return "menos de 1 km";
  const rounded = km < 10 ? Math.round(km * 2) / 2 : Math.round(km);
  return `≈ ${rounded.toLocaleString("pt-BR", { maximumFractionDigits: 1 })} km`;
}
