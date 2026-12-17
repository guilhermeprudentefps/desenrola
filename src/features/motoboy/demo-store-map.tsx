"use client";

import { useMemo, useState } from "react";
import { FilterX, MessageCircle, Motorbike, Phone, SearchX, Store } from "lucide-react";
import { ApproxMap } from "@/components/map/approx-map";
import { AnnualBadge } from "@/components/shared/annual-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { SelectField } from "@/components/ui/field";
import { EmptyState } from "@/components/ui/states";
import { modalityLabels, type Opportunity } from "@/features/opportunities/model";
import { PublicStoreCard } from "@/features/stores/public-store-card";
import { demoCentroid, demoMapStores, demoStoreHasAnnualBadge, demoStoreTier, type DemoMapStore } from "@/features/demo/map-data";
import { distanceKm, formatApproxDistance } from "@/lib/geo/distance";
import { matchesNeighborhoods } from "@/lib/geo/neighborhoods";
import { rankStores, type PlanTier } from "@/lib/geo/ranking";
import { cn } from "@/lib/utils/cn";
import { normalizeSearch } from "@/lib/utils/text";
import { useMotoboyDemo } from "./motoboy-demo-context";
import { OpportunityDetail } from "./opportunity-browser";

type Ranked = DemoMapStore & { tier: PlanTier; annual: boolean; distanceKm: number | null; open: Opportunity[] };

const sameCity = (a: string, b: string) => normalizeSearch(a) === normalizeSearch(b);
const uniqueSorted = (values: string[]) => [...new Set(values)].sort((a, b) => a.localeCompare(b, "pt-BR"));

/**
 * Busca de lojas do motoboy na demonstração: filtros de UF, cidade e VÁRIOS bairros, mapa e lista
 * com a MESMA ordem (anual ativa → mensal ativa → distância). Só lojas públicas (assinatura ativa)
 * com oportunidade aberta. Distância a partir do centroide do bairro do perfil, nunca por GPS.
 */
export function DemoStoreMap() {
  const { profile, opportunities } = useMotoboyDemo();
  const [uf, setUf] = useState(profile.state);
  const [city, setCity] = useState(profile.city);
  const [bairros, setBairros] = useState<string[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<Opportunity | null>(null);
  const origin = demoCentroid(profile.state, profile.city, profile.neighborhood);

  // Elegíveis: loja pública (assinatura ativa, período vigente) E com oportunidade aberta.
  const eligible = useMemo(() => demoMapStores.flatMap((s): Ranked[] => {
    const tier = demoStoreTier(s);
    const open = opportunities.filter((o) => o.storeId === s.id && o.status === "aberta");
    if (!tier || open.length === 0) return [];
    return [{ ...s, tier, annual: demoStoreHasAnnualBadge(s), open, distanceKm: distanceKm(origin, demoCentroid(s.state, s.city, s.neighborhood)) }];
  }), [opportunities, origin]);

  const ufs = uniqueSorted(eligible.map((s) => s.state));
  const cities = uniqueSorted(eligible.filter((s) => s.state === uf).map((s) => s.city));
  const inCity = eligible.filter((s) => s.state === uf && sameCity(s.city, city));
  const neighborhoods = uniqueSorted(inCity.map((s) => s.neighborhood));
  const results = rankStores(inCity.filter((s) => matchesNeighborhoods(s.neighborhood, bairros)));
  const selected = results.find((s) => s.id === selectedId) ?? null;
  const filtered = uf !== profile.state || !sameCity(city, profile.city) || bairros.length > 0;

  const chooseUf = (value: string) => {
    setUf(value);
    setCity(uniqueSorted(eligible.filter((s) => s.state === value).map((s) => s.city))[0] ?? "");
    setBairros([]);
    setSelectedId(null);
  };
  const chooseCity = (value: string) => { setCity(value); setBairros([]); setSelectedId(null); };
  const toggleBairro = (n: string) => {
    setBairros((list) => (list.includes(n) ? list.filter((b) => b !== n) : [...list, n]));
    setSelectedId(null);
  };
  const clear = () => { setUf(profile.state); setCity(profile.city); setBairros([]); setSelectedId(null); };

  return (
    <>
      <section aria-label="Filtros de região" className="mb-5 flex flex-col gap-4 rounded-card border border-line bg-white p-4 shadow-card">
        <div className="grid gap-3 min-[420px]:grid-cols-[7rem_1fr]">
          <SelectField label="Estado" value={uf} onChange={(e) => chooseUf(e.target.value)}>
            {ufs.map((u) => <option key={u} value={u}>{u}</option>)}
          </SelectField>
          <SelectField label="Cidade" value={city} onChange={(e) => chooseCity(e.target.value)}>
            {cities.length === 0 && <option value="">Nenhuma cidade</option>}
            {cities.map((c) => <option key={c} value={c}>{c}</option>)}
          </SelectField>
        </div>
        <fieldset>
          <legend className="text-sm font-medium">Bairros <span className="font-normal text-muted">(escolha um ou vários; nenhum = todos)</span></legend>
          <div className="mt-2 flex flex-wrap gap-2" data-filtro-bairros>
            {neighborhoods.map((n) => {
              const on = bairros.includes(n);
              return (
                <button
                  key={n}
                  type="button"
                  aria-pressed={on}
                  onClick={() => toggleBairro(n)}
                  className={cn("rounded-full border px-3 py-1.5 text-sm font-medium transition-colors", on ? "border-ink bg-ink text-white" : "border-line bg-white text-ink/80 hover:border-ink/40")}
                >
                  {n}
                </button>
              );
            })}
            {neighborhoods.length === 0 && <span className="text-sm text-muted">Nenhum bairro com lojas nesta cidade.</span>}
          </div>
        </fieldset>
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
          <p className="text-sm font-medium" aria-live="polite" data-resumo-lojas>
            {results.length} {results.length === 1 ? "loja com oportunidade aberta" : "lojas com oportunidades abertas"}
            {bairros.length > 0 && <span className="text-muted"> · {bairros.length} {bairros.length === 1 ? "bairro selecionado" : "bairros selecionados"}</span>}
          </p>
          <Button size="sm" variant="ghost" onClick={clear} disabled={!filtered}><FilterX className="size-4" aria-hidden /> Limpar filtros</Button>
        </div>
      </section>

      {!origin && (
        <p className="mb-4 rounded-control bg-ice p-3 text-sm text-ink/80">
          Não há coordenada para o bairro do seu perfil ({profile.neighborhood}). As distâncias ficam indisponíveis e a ordem considera só o plano da loja.
        </p>
      )}

      {results.length === 0 ? (
        <div className="rounded-card border border-line bg-white">
          <EmptyState icon={SearchX} title="Nenhuma loja com esses filtros" description="Escolha outros bairros ou limpe os filtros." />
        </div>
      ) : (
        <div className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] lg:items-start">
          <ApproxMap
            ariaLabel="Mapa de lojas com oportunidades abertas"
            origin={origin && profile.state === uf && sameCity(profile.city, city) ? {
              position: origin,
              label: `Seu bairro (${profile.neighborhood}), posição aproximada`,
              content: <span className="grid size-9 place-items-center rounded-full border-2 border-white bg-brand text-white shadow-card"><Motorbike className="size-4" aria-hidden /></span>,
            } : null}
            selectedId={selectedId}
            onSelect={setSelectedId}
            markers={results.flatMap((s, i) => {
              const position = demoCentroid(s.state, s.city, s.neighborhood);
              if (!position) return [];
              return [{
                id: s.id,
                rank: i + 1,
                group: `${s.state}|${s.city}|${s.neighborhood}`,
                position,
                label: `${i + 1}. ${s.name}${s.annual ? ", Assinante Anual" : ""}, ${s.neighborhood}, ${formatApproxDistance(s.distanceKm)}. Abrir cartão da loja`,
                content: (
                  <span className={cn("grid size-10 place-items-center rounded-full border-2 shadow-card", s.annual ? "border-brand bg-ink text-white" : "border-white bg-white text-brand")}>
                    <Store className="size-5" aria-hidden />
                  </span>
                ),
              }];
            })}
            caption={<>Mapa esquemático com posições aproximadas por bairro (dados demonstrativos). Números = posição na lista: assinantes anuais primeiro, depois mensais, cada grupo do mais próximo ao mais distante do seu bairro ({profile.neighborhood}, ícone laranja).</>}
          />

          <ol className="flex flex-col gap-3" aria-label="Lojas na ordem de exibição" data-lista-lojas>
            {results.map((s, i) => (
              <li key={s.id} data-item-id={s.id}>
                <article className={cn("flex flex-col gap-2 rounded-card border bg-white p-4 shadow-card", s.id === selectedId ? "border-brand" : "border-line")}>
                  <div className="flex items-start gap-3">
                    <span aria-hidden className="grid size-6 shrink-0 place-items-center rounded-full bg-brand text-xs font-bold text-white">{i + 1}</span>
                    <div className="min-w-0 flex-1">
                      <h2 className="font-semibold leading-tight">{s.name}</h2>
                      <p className="text-sm text-muted">{s.neighborhood} · {s.city}/{s.state}</p>
                    </div>
                    <span className="shrink-0 text-sm font-semibold" data-distancia>{formatApproxDistance(s.distanceKm)}</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {s.annual && <AnnualBadge />}
                    <Badge tone="success">{s.open.length} {s.open.length === 1 ? "oportunidade aberta" : "oportunidades abertas"}</Badge>
                    {!demoCentroid(s.state, s.city, s.neighborhood) && <Badge>Sem posição no mapa</Badge>}
                  </div>
                  <div className="flex justify-end">
                    <Button size="sm" variant="secondary" onClick={() => setSelectedId(s.id)}>Ver loja</Button>
                  </div>
                </article>
              </li>
            ))}
          </ol>
        </div>
      )}

      {selected && (
        <StoreDialog
          store={selected}
          onClose={() => setSelectedId(null)}
          onOpenOpportunity={(o) => { setSelectedId(null); setDetail(o); }}
        />
      )}
      <OpportunityDetail opportunity={detail} onClose={() => setDetail(null)} />
    </>
  );
}

function StoreDialog({ store: s, onClose, onOpenOpportunity }: { store: Ranked; onClose: () => void; onOpenOpportunity: (o: Opportunity) => void }) {
  const hasChannel = s.showWhatsapp || s.showPhone;
  return (
    <Dialog open onClose={onClose} title={s.name} description={`${s.neighborhood}, ${s.city}/${s.state} · ${formatApproxDistance(s.distanceKm)}`} footer={<Button variant="ghost" onClick={onClose}>Fechar</Button>}>
      <div className="flex flex-col gap-5" data-cartao-loja={s.id}>
        <PublicStoreCard
          store={{ name: s.name, description: s.description, state: s.state, city: s.city, neighborhood: s.neighborhood, is_searching: true }}
          photoUrls={[]}
          annual={s.annual}
        />
        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wide text-muted">Oportunidades abertas</h3>
          <ul className="mt-2 flex flex-col gap-2">
            {s.open.map((o) => (
              <li key={o.id} className="flex flex-wrap items-center justify-between gap-2 rounded-control border border-line p-3">
                <div className="min-w-0">
                  <p className="text-sm font-semibold">{o.shift}</p>
                  <p className="text-xs text-muted">{modalityLabels[o.modality]} · {o.remuneration}</p>
                </div>
                <Button size="sm" variant="secondary" onClick={() => onOpenOpportunity(o)}>Ver detalhes</Button>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wide text-muted">Canais autorizados pela loja</h3>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {s.showWhatsapp && <Badge tone="success"><MessageCircle className="size-3" aria-hidden /> WhatsApp</Badge>}
            {s.showPhone && <Badge><Phone className="size-3" aria-hidden /> Telefone</Badge>}
            {!hasChannel && <span className="text-xs text-muted">A loja não publicou canais de contato.</span>}
          </div>
          <p className="mt-2 text-xs text-muted">Na versão com login, o número é entregue pelo servidor somente pelos canais que a loja publicou. Esta demonstração não tem números reais.</p>
        </div>
      </div>
    </Dialog>
  );
}
