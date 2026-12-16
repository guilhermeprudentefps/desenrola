"use client";

import { useState } from "react";
import { Users } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Avatar } from "@/components/ui/avatar";
import { StatusBadge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/states";
import type { DemoCourierCard } from "@/features/demo/data";
import { cn } from "@/lib/utils/cn";
import { BillingGate } from "../billing-gate";
import { ChannelIcons, CourierDialog } from "../courier-search";
import { useLojistaDemo } from "../lojista-demo-context";
import { demoHref } from "./demo-shell-parts";

/** Fila de interesse da loja fictícia, com filtro pela vaga de origem (espelha /lojista/interessados). */
export function DemoInterested() {
  const { stores, currentStore: store, hasPaidAccess, queue, opportunities } = useLojistaDemo();
  const [vaga, setVaga] = useState<string | null>(null);
  const [selected, setSelected] = useState<DemoCourierCard | null>(null);
  const header = <PageHeader title="Interessados" description={`Motoboys na fila de interesse de ${store.name}. A fila não tem prioridade por ordem de entrada, e demonstrar interesse não é contratação.`} />;
  if (!hasPaidAccess(store.id)) return <>{header}<BillingGate storeName={store.name} action="ver os interessados" storeCount={stores.length} storesHref={demoHref("/lojas")} /></>;

  const counts = new Map<string, number>();
  for (const q of queue) if (q.sourceOpportunityId) counts.set(q.sourceOpportunityId, (counts.get(q.sourceOpportunityId) ?? 0) + 1);
  const withQueue = opportunities.filter((o) => counts.has(o.id));
  const list = vaga ? queue.filter((q) => q.sourceOpportunityId === vaga) : queue;
  const chip = (active: boolean) => cn("shrink-0 rounded-full border px-3 py-1.5 text-sm font-medium transition-colors", active ? "border-ink bg-ink text-white" : "border-line bg-white text-ink/80 hover:border-ink/40");

  return (
    <>
      {header}
      {withQueue.length > 0 && (
        <nav aria-label="Filtrar por oportunidade" className="-mx-4 mb-5 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
          <button type="button" onClick={() => setVaga(null)} className={chip(!vaga)} aria-pressed={!vaga}>Todos ({queue.length})</button>
          {withQueue.map((o) => (
            <button key={o.id} type="button" onClick={() => setVaga(o.id)} className={chip(vaga === o.id)} aria-pressed={vaga === o.id}>
              {o.shift} ({counts.get(o.id)}){o.status !== "aberta" && <span className="ml-1 opacity-70">· {o.status}</span>}
            </button>
          ))}
        </nav>
      )}
      {list.length === 0 ? (
        <div className="rounded-card border border-line bg-white">
          <EmptyState icon={Users} title="Ninguém na fila ainda" description="Motoboys entram na fila ao demonstrar interesse nas suas oportunidades." action={<ButtonLink href={demoHref("/oportunidades")} size="sm" variant="outline">Ver oportunidades</ButtonLink>} />
        </div>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {list.map((q) => {
            const c = q.courier;
            const origin = q.sourceOpportunityId ? opportunities.find((o) => o.id === q.sourceOpportunityId) : undefined;
            return (
              <li key={q.id}>
                <article className="flex h-full flex-col gap-4 rounded-card border border-line bg-white p-5 shadow-card">
                  <div className="flex items-center gap-3">
                    <Avatar name={c.displayName} online={c.isAvailable} />
                    <div className="min-w-0">
                      <h2 className="truncate font-semibold">{c.displayName}</h2>
                      <p className="text-sm text-muted">{c.age} anos · {c.neighborhood}</p>
                    </div>
                  </div>
                  <StatusBadge active={c.isAvailable} activeLabel="Disponível" inactiveLabel="Indisponível" />
                  <p className="text-xs text-muted">Entrou {q.enteredLabel}{origin ? ` · via “${origin.shift}”` : ""}</p>
                  <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
                    <ChannelIcons courier={c} />
                    <Button size="sm" variant="secondary" onClick={() => setSelected(c)}>Ver perfil e contato</Button>
                  </div>
                </article>
              </li>
            );
          })}
        </ul>
      )}
      {selected && <CourierDialog courier={selected} origin="fila_interesse" onClose={() => setSelected(null)} />}
    </>
  );
}
