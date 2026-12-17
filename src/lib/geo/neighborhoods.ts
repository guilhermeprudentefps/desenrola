/**
 * Filtro por um ou vários bairros, sem acento e sem diferenciar maiúsculas (mesma normalização
 * de `private.normalize_text` no banco). Lista vazia = todos os bairros.
 */
import { normalizeSearch } from "@/lib/utils/text";

/** Máximo de bairros num filtro (limita o tamanho da consulta). */
export const MAX_NEIGHBORHOOD_FILTERS = 10;

/**
 * Limpa um nome de bairro vindo da URL: só letras, números, espaço, hífen, apóstrofo e ponto,
 * até 80 caracteres. O resultado é seguro para montar filtros do PostgREST (sem vírgula,
 * parênteses, aspas, `%` ou `_`).
 */
export function sanitizeNeighborhood(value: string): string {
  return value.replace(/[^\p{L}\p{N} .'-]/gu, "").replace(/\s+/g, " ").trim().slice(0, 80);
}

/** Lista de bairros da URL (`?bairro=A&bairro=B`): limpa, sem repetidos (pela forma normalizada), no máximo 10. */
export function parseNeighborhoodParams(value: string | string[] | undefined): string[] {
  const raw = value === undefined ? [] : Array.isArray(value) ? value : [value];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of raw) {
    const clean = sanitizeNeighborhood(item);
    const key = normalizeSearch(clean);
    if (!clean || seen.has(key)) continue;
    seen.add(key);
    out.push(clean);
    if (out.length === MAX_NEIGHBORHOOD_FILTERS) break;
  }
  return out;
}

export function matchesNeighborhoods(neighborhood: string, selected: readonly string[]): boolean {
  if (selected.length === 0) return true;
  const key = normalizeSearch(neighborhood);
  return selected.some((s) => normalizeSearch(s) === key);
}
