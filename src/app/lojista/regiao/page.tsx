import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, Map, MapPin, SearchX, Users } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { EmptyState } from "@/components/ui/states";
import { getCurrentStore } from "@/features/account/queries";
import { BillingGate } from "@/features/lojista/billing-gate";
import { StoreLocationMedia } from "@/features/stores/store-location-media";
import { requireRole } from "@/lib/auth/dal";
import { ONBOARDING_ROUTE } from "@/lib/auth/routes";
import { logServerError } from "@/lib/observability/log";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils/cn";

export const metadata: Metadata = { title: "Mapa e região — Lojista" };

/** search_couriers devolve no máximo 50 por chamada; o resumo lê até 4 páginas. */
const PAGE = 50;
const MAX_PAGES = 4;

type Row = { neighborhood: string; is_available: boolean };

/**
 * Região da loja ativa e distribuição REAL de motoboys por bairro na cidade da loja
 * (`search_couriers`, que exige acesso pago no banco). Não há mapa: o provedor e a precisão
 * de localização dependem de decisão (DECISIONS, itens 4 e 9). Quando houver, o mapa entra
 * no lugar de `StoreLocationMedia`, sem mudar o resumo por bairro.
 */
export default async function Page() {
  await requireRole("lojista");
  const { stores, current: store } = await getCurrentStore();
  if (!store) redirect(ONBOARDING_ROUTE);

  const header = <PageHeader title="Mapa e região" description={`Onde a loja atua e onde estão os motoboys de ${store.city}/${store.state}.`} />;
  const location = <StoreLocationMedia storeName={store.name} neighborhood={store.neighborhood} city={store.city} state={store.state} />;

  if (!stores.some((s) => s.paid)) {
    return (
      <div className="flex flex-col gap-6">
        {header}
        {location}
        <BillingGate action="ver a distribuição de motoboys da região" storeCount={stores.length} storesHref="/lojista/lojas" />
      </div>
    );
  }

  const supabase = await createClient();
  const rows: Row[] = [];
  let failed = false;
  let truncated = false;
  for (let page = 0; page < MAX_PAGES; page++) {
    const { data, error } = await supabase.rpc("search_couriers", { p_state: store.state, p_city: store.city, p_limit: PAGE, p_offset: page * PAGE });
    if (error) { logServerError("lojista.regiao.search_couriers", error); failed = true; break; }
    rows.push(...((data ?? []) as Row[]));
    if ((data ?? []).length < PAGE) break;
    if (page === MAX_PAGES - 1) truncated = true;
  }

  const byNeighborhood = new globalThis.Map<string, { total: number; available: number }>();
  for (const r of rows) {
    const entry = byNeighborhood.get(r.neighborhood) ?? { total: 0, available: 0 };
    entry.total++;
    if (r.is_available) entry.available++;
    byNeighborhood.set(r.neighborhood, entry);
  }
  const list = [...byNeighborhood.entries()].sort((a, b) => b[1].total - a[1].total || a[0].localeCompare(b[0], "pt-BR"));
  const max = Math.max(1, ...list.map(([, v]) => v.total));
  const available = rows.filter((r) => r.is_available).length;
  const sameNeighborhood = byNeighborhood.get(store.neighborhood);
  const searchHref = (bairro?: string) => `/lojista/motoboys?${new URLSearchParams({ cidade: store.city, ...(bairro && { bairro }) })}`;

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
            <p className="text-3xl font-extrabold tabular-nums">{failed ? "—" : `${rows.length}${truncated ? "+" : ""}`}</p>
            <p className="text-xs text-muted">{failed ? "indisponível agora" : `${available} disponíveis agora`}</p>
          </div>
          <div className="rounded-card border border-line bg-white p-4 shadow-card">
            <p className="text-xs font-medium text-muted">No bairro da loja</p>
            <p className="text-3xl font-extrabold tabular-nums">{failed ? "—" : sameNeighborhood?.total ?? 0}</p>
            <p className="text-xs text-muted">{store.neighborhood}</p>
          </div>
        </section>
      </div>

      <section aria-labelledby="bairros" className="rounded-card border border-line bg-white shadow-card">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4">
          <h2 id="bairros" className="font-bold">Motoboys por bairro em {store.city}</h2>
          <Link href={searchHref()} className="inline-flex items-center gap-1 text-sm font-semibold text-brand hover:text-brand-700">Buscar na cidade <ArrowRight className="size-4" aria-hidden /></Link>
        </div>
        {failed ? (
          <EmptyState icon={SearchX} title="Resumo indisponível" description="Não foi possível consultar os motoboys da região agora. Tente de novo em instantes." />
        ) : list.length === 0 ? (
          <EmptyState icon={Users} title={`Nenhum motoboy cadastrado em ${store.city}`} description="Quando motoboys da cidade criarem perfil, eles aparecem aqui por bairro." />
        ) : (
          <ul className="divide-y divide-line">
            {list.map(([name, v]) => (
              <li key={name}>
                <Link href={searchHref(name)} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1.5 px-5 py-3 transition-colors hover:bg-ice sm:grid-cols-[12rem_minmax(0,1fr)_auto]">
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
                </Link>
              </li>
            ))}
          </ul>
        )}
        <p className="border-t border-line px-5 py-3 text-xs text-muted">
          Contagem dos perfis ativos que a busca retorna{truncated ? ` (primeiros ${PAGE * MAX_PAGES})` : ""}. Verde: disponíveis agora. Toque em um bairro para ver os profissionais.
        </p>
      </section>
    </div>
  );
}
