"use client";

import type { ReactNode } from "react";
import { Info } from "lucide-react";
import { isValidLatLng, type LatLng } from "@/lib/geo/distance";
import { cn } from "@/lib/utils/cn";

export type MapMarker = {
  id: string;
  position: LatLng;
  /** Nome acessível do marcador (leitor de tela). */
  label: string;
  /** Marcadores com o mesmo `group` (mesmo bairro) ficam lado a lado em vez de sobrepostos. */
  group: string;
  content: ReactNode;
  /** Número da posição na listagem (mapa e lista mostram a mesma ordem). */
  rank?: number;
};

type Props = {
  markers: MapMarker[];
  /** Ponto de referência não clicável (ex.: a loja). */
  origin?: { position: LatLng; label: string; content: ReactNode } | null;
  /** Desenha o círculo do raio de busca em volta da origem. */
  radiusKm?: number;
  selectedId?: string | null;
  onSelect: (id: string) => void;
  ariaLabel: string;
  caption: ReactNode;
};

const KM_PER_DEG_LAT = 111.32;
const ASPECT = 4 / 3;
const MIN_SPAN_KM = 3;

/**
 * Mapa ESQUEMÁTICO, sem provedor e sem chave: projeta latitude/longitude (equiretangular, com a
 * correção do cosseno da latitude) num quadro 4:3. Não há ruas nem imagens de satélite; posições
 * representam o CENTROIDE DO BAIRRO (aproximadas). Pontos sem coordenada válida não são desenhados.
 * Quando o provedor de mapas for aprovado (DECISIONS, pendência 9), este componente pode ganhar
 * uma camada de fundo sem mudar quem o usa.
 */
export function ApproxMap({ markers, origin, radiusKm, selectedId, onSelect, ariaLabel, caption }: Props) {
  const valid = markers.filter((m) => isValidLatLng(m.position));
  const all = [...valid.map((m) => m.position), ...(origin && isValidLatLng(origin.position) ? [origin.position] : [])];

  if (all.length === 0) {
    return (
      <figure className="rounded-card border border-line bg-white p-5 text-sm text-muted">
        <p className="flex items-start gap-2"><Info className="mt-0.5 size-4 shrink-0 text-brand" aria-hidden /> Nenhum ponto com localização disponível para mostrar no mapa.</p>
      </figure>
    );
  }

  const meanLat = all.reduce((s, p) => s + p.lat, 0) / all.length;
  const kx = Math.cos((meanLat * Math.PI) / 180);
  const X = (p: LatLng) => p.lng * kx;
  const Y = (p: LatLng) => -p.lat;
  let minX = Math.min(...all.map(X)), maxX = Math.max(...all.map(X));
  let minY = Math.min(...all.map(Y)), maxY = Math.max(...all.map(Y));
  // Folga nas bordas e tamanho mínimo (um único ponto não vira um zoom infinito).
  const minSpan = MIN_SPAN_KM / KM_PER_DEG_LAT;
  let spanX = Math.max(maxX - minX, minSpan), spanY = Math.max(maxY - minY, minSpan);
  const cx = (minX + maxX) / 2, cy = (minY + maxY) / 2;
  spanX *= 1.3; spanY *= 1.3;
  if (spanX / spanY < ASPECT) spanX = spanY * ASPECT; else spanY = spanX / ASPECT;
  minX = cx - spanX / 2; maxX = cx + spanX / 2; minY = cy - spanY / 2; maxY = cy + spanY / 2;
  const left = (p: LatLng) => ((X(p) - minX) / spanX) * 100;
  const top = (p: LatLng) => ((Y(p) - minY) / spanY) * 100;
  const widthKm = spanX * KM_PER_DEG_LAT;

  // Leque de marcadores do mesmo bairro (deslocamento em pixels, não em coordenadas).
  const groups = new Map<string, string[]>();
  for (const m of valid) groups.set(m.group, [...(groups.get(m.group) ?? []), m.id]);
  const offset = (m: MapMarker) => {
    const ids = groups.get(m.group) ?? [m.id];
    if (ids.length < 2) return { dx: 0, dy: 0 };
    const i = ids.indexOf(m.id);
    const angle = (2 * Math.PI * i) / ids.length - Math.PI / 2;
    const r = ids.length > 4 ? 26 : 20;
    return { dx: Math.round(Math.cos(angle) * r), dy: Math.round(Math.sin(angle) * r) };
  };

  return (
    <figure className="flex flex-col gap-2">
      <div
        role="group"
        aria-label={ariaLabel}
        className="relative aspect-[4/3] w-full overflow-hidden rounded-card border border-line bg-[#eef3f1]"
      >
        {/* Fundo decorativo (quadrícula): não representa ruas reais. */}
        <div aria-hidden className="absolute inset-0 [background-image:linear-gradient(rgb(17_17_17/0.05)_1px,transparent_1px),linear-gradient(90deg,rgb(17_17_17/0.05)_1px,transparent_1px)] [background-size:28px_28px]" />

        {origin && radiusKm && isValidLatLng(origin.position) && (
          <div
            aria-hidden
            data-raio-km={radiusKm}
            className="absolute rounded-full border-2 border-dashed border-brand/50 bg-brand/5"
            style={{
              left: `${left(origin.position)}%`,
              top: `${top(origin.position)}%`,
              width: `${((2 * radiusKm) / widthKm) * 100}%`,
              height: `${((2 * radiusKm) / widthKm) * 100 * ASPECT}%`,
              transform: "translate(-50%, -50%)",
            }}
          />
        )}

        {origin && isValidLatLng(origin.position) && (
          <div
            className="absolute z-10 -translate-x-1/2 -translate-y-1/2"
            style={{ left: `${left(origin.position)}%`, top: `${top(origin.position)}%` }}
            aria-label={origin.label}
            role="img"
          >
            {origin.content}
          </div>
        )}

        {valid.map((m) => {
          const { dx, dy } = offset(m);
          const selected = m.id === selectedId;
          return (
            <button
              key={m.id}
              type="button"
              data-marker-id={m.id}
              data-rank={m.rank}
              aria-label={m.label}
              aria-pressed={selected}
              onClick={() => onSelect(m.id)}
              className={cn(
                "absolute grid place-items-center rounded-full transition-transform focus:outline-none focus-visible:ring-4 focus-visible:ring-brand/40",
                selected ? "z-30 scale-110" : "z-20 hover:z-30 hover:scale-105",
              )}
              style={{ left: `${left(m.position)}%`, top: `${top(m.position)}%`, transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))` }}
            >
              <span className={cn("relative block rounded-full", selected && "ring-4 ring-brand")}>
                {m.content}
                {m.rank !== undefined && (
                  <span aria-hidden className="absolute -left-1.5 -top-1.5 grid min-w-5 place-items-center rounded-full border-2 border-white bg-brand px-1 text-[0.65rem] font-bold leading-4 text-white">{m.rank}</span>
                )}
              </span>
            </button>
          );
        })}

        <p aria-hidden className="absolute bottom-2 right-2 rounded-full bg-white/90 px-2.5 py-1 text-[0.7rem] font-medium text-ink/70 shadow-card">
          Largura ≈ {Math.round(widthKm)} km
        </p>
      </div>
      <figcaption className="flex items-start gap-1.5 text-xs text-muted">
        <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden />
        <span>{caption}</span>
      </figcaption>
    </figure>
  );
}
