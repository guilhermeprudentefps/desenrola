"use client";

import Link from "next/link";
import { useMemo } from "react";
import { Ban, Heart, MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/states";
import { demoOpportunities } from "@/features/demo/data";
import { useMotoboyDemo } from "./motoboy-demo-context";

export function DemoInterests() {
  const { interestStoreIds, toggleInterest } = useMotoboyDemo();
  const stores = useMemo(() => {
    const byId = new Map(demoOpportunities.map((opportunity) => [opportunity.storeId, opportunity]));
    return [...interestStoreIds].map((id) => byId.get(id)).filter((item) => item !== undefined);
  }, [interestStoreIds]);

  if (stores.length === 0) {
    return (
      <div className="rounded-card border border-line bg-white">
        <EmptyState icon={Heart} title="Você ainda não entrou em nenhuma fila" description="Abra uma oportunidade demonstrativa e escolha “Tenho interesse” para ver a fila aqui." action={<Link href="/demo/motoboy/oportunidades" className="inline-flex h-10 items-center rounded-control bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-700">Ver oportunidades</Link>} />
      </div>
    );
  }

  return (
    <ul className="grid gap-3 md:grid-cols-2">
      {stores.map((store) => store && (
        <li key={store.storeId}>
          <Card className="flex flex-wrap items-center justify-between gap-4">
            <div className="min-w-0">
              <p className="truncate font-semibold">{store.storeName}</p>
              <p className="mt-1 flex items-center gap-1.5 text-xs text-muted"><MapPin className="size-3.5" aria-hidden />{store.neighborhood}, {store.city}/{store.state}</p>
              <p className="mt-2 text-xs text-brand-700">Interesse demonstrativo nesta sessão</p>
            </div>
            <Button size="sm" variant="outline" onClick={() => toggleInterest(store.storeId)}><Ban className="size-4" aria-hidden /> Sair da fila</Button>
          </Card>
        </li>
      ))}
    </ul>
  );
}
