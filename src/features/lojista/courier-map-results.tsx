"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { MapPinned, Store } from "lucide-react";
import { ApproxMap } from "@/components/map/approx-map";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/states";
import { ContactActions } from "@/features/contacts/contact-actions";
import { formatApproxDistance, isValidLatLng, MAX_SEARCH_RADIUS_KM, type LatLng } from "@/lib/geo/distance";
import { cn } from "@/lib/utils/cn";

export type MapCourier = {
  id: string;
  displayName: string;
  age: number | null;
  photoUrl: string | null;
  neighborhood: string;
  city: string;
  state: string;
  servedNeighborhoods: string[];
  skills: string[];
  hasPhone: boolean;
  hasWhatsapp: boolean;
  distanceKm: number | null;
  /** Centroide do bairro cadastrado (aproximado). Nunca endereço residencial (não existe no sistema). */
  position: LatLng | null;
};

/**
 * Motoboys DISPONÍVEIS em até 30 km da loja (`search_couriers_nearby`), mapa e lista sincronizados.
 * A ordem vem do banco (mais perto primeiro; sem posição por último, só da mesma cidade).
 */
export function CourierMapResults({ couriers, origin, originPrecision, storeName, storeNeighborhood }: {
  couriers: MapCourier[];
  origin: LatLng | null;
  originPrecision: "endereco" | "bairro" | null;
  storeName: string;
  storeNeighborhood: string;
}) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const listRef = useRef<HTMLOListElement>(null);
  const located = couriers.filter((c) => c.position);
  const unlocated = couriers.length - located.length;

  const select = (id: string) => {
    setSelectedId(id);
    listRef.current?.querySelector<HTMLElement>(`[data-item-id="${CSS.escape(id)}"]`)?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  };

  return (
    <section aria-labelledby="mapa-raio" className="mb-8">
      <h2 id="mapa-raio" className="mb-1 text-lg font-bold">Disponíveis em até {MAX_SEARCH_RADIUS_KM} km da loja</h2>
      <p className="mb-4 text-sm text-muted" aria-live="polite" data-resumo-mapa>
        {located.length} {located.length === 1 ? "motoboy disponível" : "motoboys disponíveis"} no raio
        {unlocated > 0 && ` · ${unlocated} da mesma cidade sem posição no mapa (distância indisponível)`}
      </p>

      {!origin && (
        <p className="mb-4 rounded-control bg-ice p-3 text-sm text-ink/80">
          Ainda não há posição para o bairro da loja ({storeNeighborhood}). O raio de {MAX_SEARCH_RADIUS_KM} km fica indisponível; a lista mostra os disponíveis da mesma cidade, sem distância.
        </p>
      )}

      {couriers.length === 0 ? (
        <div className="rounded-card border border-line bg-white">
          <EmptyState icon={MapPinned} title={`Nenhum motoboy disponível em até ${MAX_SEARCH_RADIUS_KM} km`} description="Use a busca por cidade e bairro abaixo, que inclui quem está indisponível agora." />
        </div>
      ) : (
        <div className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] lg:items-start">
          <div className="lg:sticky lg:top-4">
            <ApproxMap
              ariaLabel={`Mapa de motoboys disponíveis em até ${MAX_SEARCH_RADIUS_KM} km de ${storeName}`}
              origin={origin && isValidLatLng(origin) ? {
                position: origin,
                label: `${storeName} (${originPrecision === "endereco" ? "endereço comercial" : `bairro ${storeNeighborhood}`})`,
                content: <span className="grid size-10 place-items-center rounded-control border-2 border-white bg-ink text-white shadow-card"><Store className="size-5" aria-hidden /></span>,
              } : null}
              radiusKm={origin ? MAX_SEARCH_RADIUS_KM : undefined}
              selectedId={selectedId}
              onSelect={select}
              markers={couriers.flatMap((c, i) => c.position ? [{
                id: c.id,
                rank: i + 1,
                group: `${c.state}|${c.city}|${c.neighborhood}`,
                position: c.position,
                label: `${i + 1}. ${c.displayName}, ${c.neighborhood} (${c.city}), ${formatApproxDistance(c.distanceKm)}. Destacar na lista`,
                content: <Avatar name={c.displayName} src={c.photoUrl} size="sm" online className="rounded-full border-2 border-white shadow-card" />,
              }] : [])}
              caption={<>Motoboys posicionados pelo centro do bairro cadastrado (aproximado; nunca endereço residencial). A loja fica no centro do círculo tracejado{originPrecision === "endereco" ? " (endereço comercial)" : " (centro do bairro da loja)"}.</>}
            />
          </div>

          <ol ref={listRef} className="flex flex-col gap-3" aria-label="Motoboys disponíveis, do mais próximo ao mais distante" data-lista-mapa>
            {couriers.map((c, i) => (
              <li key={c.id} data-item-id={c.id}>
                <article className={cn("flex flex-col gap-3 rounded-card border bg-white p-4 shadow-card", c.id === selectedId ? "border-brand ring-4 ring-brand/30" : "border-line")}>
                  <div className="flex items-center gap-3">
                    <span aria-hidden className="grid size-6 shrink-0 place-items-center rounded-full bg-brand text-xs font-bold text-white">{i + 1}</span>
                    <Avatar name={c.displayName} src={c.photoUrl} size="sm" online />
                    <div className="min-w-0 flex-1">
                      <h3 className="truncate font-semibold">
                        <Link href={`/lojista/motoboys/${c.id}`} className="hover:text-brand hover:underline underline-offset-4">{c.displayName}</Link>
                      </h3>
                      <p className="truncate text-sm text-muted">{c.age !== null ? `${c.age} anos · ` : ""}{c.neighborhood} · {c.city}</p>
                    </div>
                    <span className="shrink-0 text-sm font-semibold" data-distancia>{formatApproxDistance(c.distanceKm)}</span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Badge tone="success">Disponível</Badge>
                    {!c.position && <Badge>Sem posição no mapa</Badge>}
                    {c.skills.slice(0, 3).map((s) => <Badge key={s}>{s}</Badge>)}
                  </div>
                  {c.servedNeighborhoods.length > 0 && <p className="text-xs text-muted">Atende: {c.servedNeighborhoods.join(", ")}</p>}
                  <div className="border-t border-line pt-3">
                    <ContactActions courierId={c.id} courierName={c.displayName} hasWhatsapp={c.hasWhatsapp} hasPhone={c.hasPhone} context="busca" compact />
                  </div>
                </article>
              </li>
            ))}
          </ol>
        </div>
      )}
    </section>
  );
}
