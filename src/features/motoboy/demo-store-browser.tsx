"use client";

import { useMemo, useState } from "react";
import { MapPin, Search, Store } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/states";
import { demoStores } from "@/features/demo/data";
import { normalizeSearch } from "@/lib/utils/text";

export function DemoStoreBrowser() {
  const [city, setCity] = useState("");
  const [neighborhood, setNeighborhood] = useState("");
  const [onlySearching, setOnlySearching] = useState(false);
  const stores = useMemo(() => demoStores.filter((store) =>
    (!city || normalizeSearch(store.city).includes(normalizeSearch(city))) &&
    (!neighborhood || normalizeSearch(store.neighborhood).includes(normalizeSearch(neighborhood))) &&
    (!onlySearching || store.isSearching),
  ).sort((a, b) => Number(b.isSearching) - Number(a.isSearching)), [city, neighborhood, onlySearching]);

  return (
    <>
      <form role="search" onSubmit={(event) => event.preventDefault()} className="mb-6 grid gap-3 rounded-card border border-line bg-white p-4 shadow-card sm:grid-cols-2 lg:grid-cols-[1fr_1fr_auto] lg:items-end">
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          Cidade
          <input value={city} onChange={(event) => setCity(event.target.value)} placeholder="Ex.: São Paulo" className="h-12 w-full rounded-control border border-line bg-white px-4 text-base text-ink placeholder:text-muted/70 focus:border-brand focus:outline-none focus:ring-4 focus:ring-brand/15" />
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          Bairro
          <input value={neighborhood} onChange={(event) => setNeighborhood(event.target.value)} placeholder="Todos os bairros" className="h-12 w-full rounded-control border border-line bg-white px-4 text-base text-ink placeholder:text-muted/70 focus:border-brand focus:outline-none focus:ring-4 focus:ring-brand/15" />
        </label>
        <label className="flex min-h-12 items-center gap-2 text-sm font-medium sm:col-span-2 lg:col-span-1">
          <input type="checkbox" checked={onlySearching} onChange={(event) => setOnlySearching(event.target.checked)} className="size-4 accent-brand" />
          Procurando motoboys
        </label>
      </form>

      {stores.length === 0 ? (
        <div className="rounded-card border border-line bg-white">
          <EmptyState icon={Search} title="Nenhuma loja nesta região" description="Tente outra cidade ou bairro, ou retire o filtro de lojas procurando motoboys." />
        </div>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {stores.map((store) => (
            <li key={store.id}>
              <article className="flex h-full flex-col gap-4 rounded-card border border-line bg-white p-5 shadow-card">
                <div className="flex items-start gap-3">
                  <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-brand-50 text-brand"><Store className="size-6" aria-hidden /></span>
                  <div className="min-w-0">
                    <h2 className="font-bold text-ink">{store.name}</h2>
                    <p className="mt-1 flex items-start gap-1.5 text-sm text-muted"><MapPin className="mt-0.5 size-4 shrink-0" aria-hidden />{store.neighborhood}, {store.city}/{store.state}</p>
                  </div>
                </div>
                <p className="text-sm leading-relaxed text-ink/75">{store.description}</p>
                <div className="mt-auto flex flex-wrap gap-2">
                  {store.isSearching ? <Badge tone="success">Procurando motoboys</Badge> : <Badge>Não está procurando agora</Badge>}
                  <Badge tone="brand">Loja demonstrativa</Badge>
                </div>
              </article>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
