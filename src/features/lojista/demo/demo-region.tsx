"use client";

import Link from "next/link";
import { ArrowRight, Map, MapPin } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { demoCouriers } from "@/features/demo/data";
import { StoreLocationMedia } from "@/features/stores/store-location-media";
import { normalizeSearch } from "@/lib/utils/text";
import { cn } from "@/lib/utils/cn";
import { BillingGate } from "../billing-gate";
import { useLojistaDemo } from "../lojista-demo-context";
import { demoHref } from "./demo-shell-parts";

/** Região da loja fictícia e distribuição dos motoboys fictícios por bairro (espelha /lojista/regiao). */
export function DemoRegion() {
  const { stores, currentStore: store, viewerHasPaidAccess } = useLojistaDemo();
  const header = <PageHeader title="Mapa e região" description={`Onde a loja atua e onde estão os motoboys de ${store.city}/${store.state}.`} />;
  const location = <StoreLocationMedia storeName={store.name} neighborhood={store.neighborhood} city={store.city} state={store.state} />;

  if (!viewerHasPaidAccess) {
    return (
      <div className="flex flex-col gap-6">
        {header}
        {location}
        <BillingGate action="ver a distribuição de motoboys da região" storeCount={stores.length} storesHref={demoHref("/lojas")} />
      </div>
    );
  }

  const rows = demoCouriers.filter((c) => c.state === store.state && normalizeSearch(c.city) === normalizeSearch(store.city));
  const byNeighborhood = new globalThis.Map<string, { total: number; available: number }>();
  for (const r of rows) {
    const e = byNeighborhood.get(r.neighborhood) ?? { total: 0, available: 0 };
    e.total++;
    if (r.isAvailable) e.available++;
    byNeighborhood.set(r.neighborhood, e);
  }
  const list = [...byNeighborhood.entries()].sort((a, b) => b[1].total - a[1].total || a[0].localeCompare(b[0], "pt-BR"));
  const max = Math.max(1, ...list.map(([, v]) => v.total));
  const same = byNeighborhood.get(store.neighborhood);

  return (
    <div className="flex flex-col gap-6">
      {header}
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <section aria-labelledby="loja-regiao" className="flex flex-col gap-3">
          <h2 id="loja-regiao" className="font-bold">Região do estabelecimento</h2>
          {location}
          <div className="flex gap-3 rounded-card border border-line bg-white p-4 text-sm">
            <Map className="mt-0.5 size-5 shrink-0 text-ink/40" aria-hidden />
            <p className="text-ink/75">
              O mapa interativo ainda não está disponível: o provedor de mapas e a precisão de localização pública dependem de decisão.
              Até lá, a região é definida por cidade e bairro, e nenhum ponto no mapa é estimado.
            </p>
          </div>
        </section>
        <section aria-label="Resumo da cidade" className="grid grid-cols-2 gap-3 self-start lg:grid-cols-1">
          <div className="rounded-card border border-line bg-white p-4 shadow-card">
            <p className="text-xs font-medium text-muted">Motoboys em {store.city}</p>
            <p className="text-3xl font-extrabold tabular-nums">{rows.length}</p>
            <p className="text-xs text-muted">{rows.filter((r) => r.isAvailable).length} disponíveis agora</p>
          </div>
          <div className="rounded-card border border-line bg-white p-4 shadow-card">
            <p className="text-xs font-medium text-muted">No bairro da loja</p>
            <p className="text-3xl font-extrabold tabular-nums">{same?.total ?? 0}</p>
            <p className="text-xs text-muted">{store.neighborhood}</p>
          </div>
        </section>
      </div>

      <section aria-labelledby="bairros" className="rounded-card border border-line bg-white shadow-card">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4">
          <h2 id="bairros" className="font-bold">Motoboys por bairro em {store.city}</h2>
          <Link href={demoHref("/motoboys")} className="inline-flex items-center gap-1 text-sm font-semibold text-brand hover:text-brand-700">Buscar na cidade <ArrowRight className="size-4" aria-hidden /></Link>
        </div>
        {list.length === 0 ? (
          <p className="p-5 text-sm text-muted">Os dados demonstrativos cobrem bairros de São Paulo/SP. Nenhum motoboy fictício em {store.city}.</p>
        ) : (
          <ul className="divide-y divide-line">
            {list.map(([name, v]) => (
              <li key={name} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1.5 px-5 py-3 sm:grid-cols-[12rem_minmax(0,1fr)_auto]">
                <span className={cn("flex min-w-0 items-center gap-1.5 truncate font-medium", name === store.neighborhood && "text-brand-700")}>
                  <MapPin className="size-4 shrink-0" aria-hidden /><span className="truncate">{name}</span>
                  {name === store.neighborhood && <span className="shrink-0 text-xs font-normal">(sua loja)</span>}
                </span>
                <span className="col-span-2 row-start-2 h-2 overflow-hidden rounded-full bg-ink/6 sm:col-span-1 sm:row-start-auto" aria-hidden>
                  <span className="block h-full rounded-full bg-ink/25" style={{ width: `${(v.total / max) * 100}%` }}>
                    <span className="block h-full rounded-full bg-status" style={{ width: `${v.total ? (v.available / v.total) * 100 : 0}%` }} />
                  </span>
                </span>
                <span className="text-right text-sm tabular-nums"><strong>{v.total}</strong> <span className="text-muted">· {v.available} disp.</span></span>
              </li>
            ))}
          </ul>
        )}
        <p className="border-t border-line px-5 py-3 text-xs text-muted">Contagem dos perfis fictícios da demonstração. Verde: disponíveis agora.</p>
      </section>
    </div>
  );
}
