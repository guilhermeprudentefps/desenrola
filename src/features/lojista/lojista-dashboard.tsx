"use client";

import Link from "next/link";
import { ArrowRight, Briefcase, CreditCard, MapPin, Megaphone, Radar, Search, Store, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Stat } from "@/components/ui/stat";
import { demoCouriers, demoMerchant } from "@/features/demo/data";
import { OpportunityCard } from "@/features/opportunities/opportunity-card";
import { useLojistaDemo } from "./lojista-demo-context";

export function LojistaDashboard() {
  const { currentStore: store, opportunities, hasPaidAccess, stores } = useLojistaDemo();
  const paid = hasPaidAccess(store.id);
  const mine = opportunities.filter((o) => o.storeId === store.id);
  const open = mine.filter((o) => o.status === "aberta");
  const nearbyAvailable = demoCouriers.filter((c) => c.state === store.state && c.city === store.city && c.isAvailable).length;

  return (
    <div className="flex flex-col gap-8">
      <section className="relative isolate overflow-hidden rounded-panel bg-ink p-6 text-white sm:p-8">
        <div aria-hidden className="absolute -right-24 -top-24 -z-10 size-80 rounded-full bg-brand/30 blur-3xl" />
        <div aria-hidden className="absolute inset-y-0 right-0 -z-10 hidden w-1/2 opacity-[0.06] sm:block [background:repeating-linear-gradient(-12deg,transparent_0_18px,white_18px_20px)]" />
        <p className="text-sm text-white/60">Olá, {demoMerchant.fullName.split(" ")[0]}</p>
        <div className="mt-1 flex flex-wrap items-center gap-3">
          <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">{store.name}</h1>
          {paid ? <Badge tone="success"><CreditCard className="size-3" aria-hidden /> Assinatura ativa</Badge> : <Badge className="bg-white/10 text-white">Sem assinatura</Badge>}
        </div>
        <p className="mt-2 flex items-center gap-1.5 text-sm text-white/65"><MapPin className="size-4" aria-hidden /> {store.neighborhood}, {store.city}/{store.state}</p>

        <div className="mt-6 flex flex-wrap gap-3">
          {paid ? (
            <>
              <ButtonLink href="/demo/lojista/oportunidades/nova"><Megaphone className="size-4" aria-hidden /> Publicar oportunidade</ButtonLink>
              <ButtonLink href="/demo/lojista/motoboys" variant="ghost" className="text-white ring-1 ring-white/20 hover:bg-white/10"><Search className="size-4" aria-hidden /> Buscar motoboys</ButtonLink>
            </>
          ) : (
            <>
              <ButtonLink href="/#planos">Ver planos</ButtonLink>
              <ButtonLink href="/demo/lojista/lojas" variant="ghost" className="text-white ring-1 ring-white/20 hover:bg-white/10"><Store className="size-4" aria-hidden /> Trocar de loja</ButtonLink>
            </>
          )}
        </div>
      </section>

      {!paid && (
        <p className="rounded-2xl border border-brand/25 bg-brand-50 p-4 text-sm text-ink/80">
          <strong className="text-ink">Esta loja está oculta para motoboys.</strong> Sem assinatura ativa ela não aparece nas buscas, não publica oportunidades e não recebe interessados. Encerrar oportunidades continua permitido.
        </p>
      )}

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <Stat tone="brand" icon={Briefcase} value={open.length} label="Oportunidades abertas" hint="nesta loja" />
        <Stat icon={Users} value={paid ? store.interestedCount : "—"} label="Na fila de interesse" hint={paid ? "motoboys interessados" : "requer assinatura"} />
        <Stat icon={Radar} value={paid ? nearbyAvailable : "—"} label="Disponíveis na cidade" hint={paid ? `${store.city}/${store.state}` : "requer assinatura"} />
        <Stat icon={Store} value={stores.length} label="Lojas na conta" hint={`${stores.filter((s) => hasPaidAccess(s.id)).length} com assinatura`} />
      </div>

      <section aria-labelledby="ultimas">
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 id="ultimas" className="text-lg font-bold">Oportunidades da loja</h2>
          <Link href="/demo/lojista/oportunidades" className="inline-flex items-center gap-1 text-sm font-semibold text-brand hover:text-brand-700">
            Gerenciar <ArrowRight className="size-4" aria-hidden />
          </Link>
        </div>
        {mine.length === 0 ? (
          <p className="rounded-card border border-line bg-white p-6 text-sm text-muted">Nenhuma oportunidade publicada por esta loja ainda.</p>
        ) : (
          <ul className="grid gap-4 md:grid-cols-2">
            {mine.slice(0, 2).map((o) => (
              <li key={o.id} className="flex"><div className="flex w-full flex-col"><OpportunityCard opportunity={o} showStore={false} /></div></li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
