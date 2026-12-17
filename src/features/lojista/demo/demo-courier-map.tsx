"use client";

import { useMemo, useState } from "react";
import { List, MapPinned, Store } from "lucide-react";
import { ApproxMap } from "@/components/map/approx-map";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Segmented } from "@/components/ui/segmented";
import { EmptyState } from "@/components/ui/states";
import { DemoNotice } from "@/features/demo/demo-notice";
import { demoCouriers, type DemoCourierCard } from "@/features/demo/data";
import { demoCentroid } from "@/features/demo/map-data";
import { distanceKm, formatApproxDistance, MAX_SEARCH_RADIUS_KM } from "@/lib/geo/distance";
import { BillingGate } from "../billing-gate";
import { ChannelIcons, CourierDialog, CourierSearch } from "../courier-search";
import { useLojistaDemo } from "../lojista-demo-context";
import { demoHref } from "./demo-shell-parts";

type View = "mapa" | "cidade";

/** Busca de motoboys da demonstração: mapa por raio (padrão) ou a busca por cidade e bairro. */
export function DemoCourierFinder() {
  const [view, setView] = useState<View>("mapa");
  return (
    <>
      <Segmented
        label="Forma de busca"
        value={view}
        onChange={setView}
        className="mb-5"
        options={[{ value: "mapa", label: `Mapa (${MAX_SEARCH_RADIUS_KM} km)`, icon: MapPinned }, { value: "cidade", label: "Por cidade", icon: List }]}
      />
      {view === "mapa" ? <DemoCourierMap /> : <CourierSearch />}
    </>
  );
}

type Located = { courier: DemoCourierCard; km: number };

/**
 * Motoboys DISPONÍVEIS num raio de 30 km da loja. Posição = centroide demonstrativo do bairro
 * cadastrado (sem GPS, sem endereço). Mapa e lista usam a mesma ordem (distância crescente).
 */
function DemoCourierMap() {
  const { stores, currentStore: store, hasPaidAccess } = useLojistaDemo();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const origin = demoCentroid(store.state, store.city, store.neighborhood);

  const { inside, outside, unlocated } = useMemo(() => {
    const available = demoCouriers.filter((c) => c.isAvailable);
    const located: Located[] = [];
    let outsideCount = 0, unlocatedCount = 0;
    for (const c of available) {
      const km = distanceKm(origin, demoCentroid(c.state, c.city, c.neighborhood));
      if (km === null) unlocatedCount++;
      else if (km > MAX_SEARCH_RADIUS_KM) outsideCount++;
      else located.push({ courier: c, km });
    }
    located.sort((a, b) => a.km - b.km || a.courier.displayName.localeCompare(b.courier.displayName, "pt-BR"));
    return { inside: located, outside: outsideCount, unlocated: unlocatedCount };
  }, [origin]);

  if (!hasPaidAccess(store.id)) {
    return <BillingGate storeName={store.name} action="ver motoboys no mapa" storeCount={stores.length} storesHref={demoHref("/lojas")} />;
  }

  const selected = inside.find((l) => l.courier.id === selectedId) ?? null;

  return (
    <>
      <DemoNotice>
        Motoboys, bairros e distâncias são fictícios. A posição de cada motoboy é o centro aproximado do bairro cadastrado: sem GPS, sem rastreamento e sem endereço residencial.
      </DemoNotice>

      {!origin ? (
        <div className="rounded-card border border-line bg-white">
          <EmptyState icon={MapPinned} title="Localização da loja indisponível" description="Sem coordenada confiável para o endereço comercial, a distância não é calculada. Use a busca por cidade e bairro." />
        </div>
      ) : (
        <>
          <p className="mb-4 text-sm font-medium" aria-live="polite" data-resumo-mapa>
            {inside.length} {inside.length === 1 ? "motoboy disponível" : "motoboys disponíveis"} em até {MAX_SEARCH_RADIUS_KM} km de {store.name}
            {(outside > 0 || unlocated > 0) && (
              <span className="text-muted">
                {outside > 0 && ` · ${outside} fora do raio`}
                {unlocated > 0 && ` · ${unlocated} sem localização confiável (não entra no raio)`}
              </span>
            )}
          </p>

          <div className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] lg:items-start">
            <ApproxMap
              ariaLabel={`Mapa de motoboys disponíveis em até ${MAX_SEARCH_RADIUS_KM} km`}
              origin={{
                position: origin,
                label: `${store.name} (bairro ${store.neighborhood})`,
                content: <span className="grid size-10 place-items-center rounded-control border-2 border-white bg-ink text-white shadow-card"><Store className="size-5" aria-hidden /></span>,
              }}
              radiusKm={MAX_SEARCH_RADIUS_KM}
              selectedId={selectedId}
              onSelect={setSelectedId}
              markers={inside.map(({ courier: c, km }, i) => ({
                id: c.id,
                rank: i + 1,
                group: `${c.state}|${c.city}|${c.neighborhood}`,
                position: demoCentroid(c.state, c.city, c.neighborhood)!,
                label: `${i + 1}. ${c.displayName}, ${c.neighborhood} (${c.city}), ${formatApproxDistance(km)}. Abrir perfil`,
                content: <Avatar name={c.displayName} src={c.photoUrl} size="sm" online={c.isAvailable} className="rounded-full border-2 border-white shadow-card" />,
              }))}
              caption={<>Mapa esquemático com posições aproximadas por bairro (dados demonstrativos). A loja fica no centro do círculo tracejado de {MAX_SEARCH_RADIUS_KM} km.</>}
            />

            {inside.length === 0 ? (
              <div className="rounded-card border border-line bg-white">
                <EmptyState icon={MapPinned} title={`Nenhum motoboy disponível em até ${MAX_SEARCH_RADIUS_KM} km`} description="Tente a busca por cidade e bairro." />
              </div>
            ) : (
              <ol className="flex flex-col gap-3" aria-label="Motoboys no raio, do mais próximo ao mais distante" data-lista-mapa>
                {inside.map(({ courier: c, km }, i) => (
                  <li key={c.id} data-item-id={c.id}>
                    <article className={`flex flex-col gap-3 rounded-card border bg-white p-4 shadow-card ${c.id === selectedId ? "border-brand" : "border-line"}`}>
                      <div className="flex items-center gap-3">
                        <span aria-hidden className="grid size-6 shrink-0 place-items-center rounded-full bg-brand text-xs font-bold text-white">{i + 1}</span>
                        <Avatar name={c.displayName} src={c.photoUrl} size="sm" online={c.isAvailable} />
                        <div className="min-w-0 flex-1">
                          <h2 className="truncate font-semibold">{c.displayName}</h2>
                          <p className="truncate text-sm text-muted">{c.neighborhood} · {c.city}</p>
                        </div>
                        <span className="shrink-0 text-sm font-semibold" data-distancia>{formatApproxDistance(km)}</span>
                      </div>
                      {c.servedNeighborhoods && <p className="text-xs text-muted">Atende: {c.servedNeighborhoods.join(", ")}</p>}
                      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
                        <ChannelIcons courier={c} />
                        <Button size="sm" variant="secondary" onClick={() => setSelectedId(c.id)}>Ver perfil</Button>
                      </div>
                    </article>
                  </li>
                ))}
              </ol>
            )}
          </div>
        </>
      )}

      {selected && (
        <CourierDialog courier={selected.courier} origin="busca" distanceLabel={formatApproxDistance(selected.km)} onClose={() => setSelectedId(null)} />
      )}
    </>
  );
}
