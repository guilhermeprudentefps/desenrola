"use client";

import { useRef, useState } from "react";
import { Motorbike, Store } from "lucide-react";
import { ApproxMap } from "@/components/map/approx-map";
import { Badge } from "@/components/ui/badge";
import { PublicStoreCard, type PublicStoreCardData } from "@/features/stores/public-store-card";
import { formatApproxDistance, isValidLatLng, type LatLng } from "@/lib/geo/distance";
import { cn } from "@/lib/utils/cn";

export type MapStore = PublicStoreCardData & {
  id: string;
  /** Plano anual ativo confirmado pelo banco (`search_stores_ranked.is_annual`). */
  annual: boolean;
  openOpportunities: number;
  distanceKm: number | null;
  /** Centroide do bairro da loja (aproximado); null = sem cobertura → fora do mapa. */
  position: LatLng | null;
  logoUrl?: string;
  photoUrls: { id: string; url: string }[];
};

/**
 * Mapa + lista sincronizados da busca real de lojas. A ORDEM vem pronta do servidor
 * (anual → mensal → distância); aqui só se numera e se desenha. Clicar no marcador destaca o
 * cartão correspondente na lista; "Ver no mapa" faz o inverso.
 */
export function StoreMapResults({ stores, origin, originLabel, firstRank = 1 }: {
  stores: MapStore[];
  origin: LatLng | null;
  originLabel: string;
  firstRank?: number;
}) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const listRef = useRef<HTMLOListElement>(null);

  const select = (id: string) => {
    setSelectedId(id);
    listRef.current?.querySelector<HTMLElement>(`[data-item-id="${CSS.escape(id)}"]`)?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  };

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:items-start">
      <div className="lg:sticky lg:top-4">
        <ApproxMap
          ariaLabel="Mapa de lojas, posições aproximadas por bairro"
          origin={origin && isValidLatLng(origin) ? {
            position: origin,
            label: `${originLabel}, posição aproximada`,
            content: <span className="grid size-9 place-items-center rounded-full border-2 border-white bg-brand text-white shadow-card"><Motorbike className="size-4" aria-hidden /></span>,
          } : null}
          selectedId={selectedId}
          onSelect={select}
          markers={stores.flatMap((s, i) => s.position ? [{
            id: s.id,
            rank: firstRank + i,
            group: `${s.state}|${s.city}|${s.neighborhood}`,
            position: s.position,
            label: `${firstRank + i}. ${s.name}${s.annual ? ", Assinante Anual" : ""}, ${s.neighborhood}, ${formatApproxDistance(s.distanceKm)}. Destacar na lista`,
            content: (
              <span className={cn("grid size-10 place-items-center rounded-full border-2 shadow-card", s.annual ? "border-brand bg-ink text-white" : "border-white bg-white text-brand")}>
                <Store className="size-5" aria-hidden />
              </span>
            ),
          }] : [])}
          caption={<>Posições aproximadas pelo centro do bairro, não pelo endereço. Números = posição na lista: assinantes anuais primeiro, depois mensais, cada grupo do mais próximo ao mais distante de {originLabel}. O endereço completo aparece ao abrir a oportunidade.</>}
        />
      </div>

      <ol ref={listRef} className="flex flex-col gap-4" aria-label="Lojas na ordem de exibição" data-lista-lojas>
        {stores.map((s, i) => (
          <li key={s.id} data-item-id={s.id} className={cn("rounded-card", s.id === selectedId && "ring-4 ring-brand/60")}>
            <PublicStoreCard
              store={s}
              logoUrl={s.logoUrl}
              photoUrls={s.photoUrls}
              annual={s.annual}
              extra={
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  <span aria-hidden className="grid size-6 shrink-0 place-items-center rounded-full bg-brand text-xs font-bold text-white">{firstRank + i}</span>
                  <span className="font-semibold" data-distancia>{formatApproxDistance(s.distanceKm)}</span>
                  {s.openOpportunities > 0 && <Badge tone="success">{s.openOpportunities} {s.openOpportunities === 1 ? "oportunidade aberta" : "oportunidades abertas"}</Badge>}
                  {s.position
                    ? <button type="button" onClick={() => setSelectedId(s.id)} className="ml-auto text-sm font-semibold text-brand underline-offset-4 hover:underline">Ver no mapa</button>
                    : <Badge>Sem posição no mapa</Badge>}
                </div>
              }
            />
          </li>
        ))}
      </ol>
    </div>
  );
}
