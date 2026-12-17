"use client";

import { useState } from "react";
import { Info, MessageCircle, Phone, SearchX } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { InputField, SelectField } from "@/components/ui/field";
import { SwitchField } from "@/components/ui/switch";
import { EmptyState } from "@/components/ui/states";
import { demoCouriers, demoNeighborhoods, type DemoCourierCard } from "@/features/demo/data";
import { normalizeSearch } from "@/lib/utils/text";
import { BillingGate } from "./billing-gate";
import { useLojistaDemo } from "./lojista-demo-context";

/** Busca de motoboys por região (espelha `search_couriers`: exige acesso pago; sem telefone na lista). */
export function CourierSearch() {
  const { stores, currentStore, viewerHasPaidAccess } = useLojistaDemo();
  const [city, setCity] = useState(currentStore.city);
  const [neighborhood, setNeighborhood] = useState("");
  const [onlyAvailable, setOnlyAvailable] = useState(false);
  const [selected, setSelected] = useState<DemoCourierCard | null>(null);

  if (!viewerHasPaidAccess) return <BillingGate action="buscar motoboys" storeCount={stores.length} />;

  const results = demoCouriers.filter((c) =>
    c.state === currentStore.state
    && normalizeSearch(c.city) === normalizeSearch(city)
    && (!neighborhood || c.neighborhood === neighborhood)
    && (!onlyAvailable || c.isAvailable));
  const availableCount = results.filter((c) => c.isAvailable).length;

  return (
    <>
      <form role="search" onSubmit={(e) => e.preventDefault()} className="mb-6 grid gap-3 min-[360px]:grid-cols-2 rounded-card border border-line bg-white p-4 shadow-card md:grid-cols-[1fr_1fr_auto] md:items-end">
        <InputField label={`Cidade (${currentStore.state})`} value={city} onChange={(e) => setCity(e.target.value)} />
        <SelectField label="Bairro" value={neighborhood} onChange={(e) => setNeighborhood(e.target.value)}>
          <option value="">Todos os bairros</option>
          {demoNeighborhoods.map((n) => <option key={n} value={n}>{n}</option>)}
        </SelectField>
        <SwitchField label="Só disponíveis agora" checked={onlyAvailable} onChange={(e) => setOnlyAvailable(e.target.checked)} className="py-3 min-[360px]:col-span-2 md:col-span-1" />
      </form>

      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-medium" aria-live="polite">
          {results.length} {results.length === 1 ? "motoboy encontrado" : "motoboys encontrados"}
          <span className="text-muted"> · {availableCount} disponíveis agora</span>
        </p>
      </div>

      {results.length === 0 ? (
        <div className="rounded-card border border-line bg-white">
          <EmptyState icon={SearchX} title="Nenhum motoboy nesta região" description="Os dados demonstrativos cobrem bairros de São Paulo/SP. Tente outro bairro ou desligue o filtro de disponibilidade." />
        </div>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {results.map((c) => (
            <li key={c.id}>
              <article className="flex h-full flex-col gap-4 rounded-card border border-line bg-white p-5 shadow-card">
                <div className="flex items-center gap-3">
                  <Avatar name={c.displayName} src={c.photoUrl} online={c.isAvailable} />
                  <div className="min-w-0">
                    <h2 className="truncate font-semibold">{c.displayName}</h2>
                    <p className="text-sm text-muted">{c.age} anos · {c.neighborhood}</p>
                  </div>
                </div>
                <StatusBadge active={c.isAvailable} activeLabel="Disponível" inactiveLabel="Indisponível" />
                <ul className="flex flex-wrap gap-1.5" aria-label="Habilidades">
                  {c.skills.map((s) => <li key={s} className="rounded-full bg-ice px-2.5 py-1 text-xs font-medium">{s}</li>)}
                </ul>
                <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
                  <ChannelIcons courier={c} />
                  <Button size="sm" variant="secondary" onClick={() => setSelected(c)}>Ver perfil</Button>
                </div>
              </article>
            </li>
          ))}
        </ul>
      )}

      {selected && <CourierDialog courier={selected} origin="busca" onClose={() => setSelected(null)} />}
    </>
  );
}

export function ChannelIcons({ courier: c }: { courier: DemoCourierCard }) {
  if (!c.hasWhatsapp && !c.hasPhone) return <span className="text-xs text-muted">Sem canal publicado</span>;
  return (
    <span className="flex flex-wrap gap-1.5">
      {c.hasWhatsapp && <Badge tone="success"><MessageCircle className="size-3" aria-hidden /> WhatsApp</Badge>}
      {c.hasPhone && <Badge tone="neutral"><Phone className="size-3" aria-hidden /> Telefone</Badge>}
    </span>
  );
}

/** Perfil do motoboy fictício. "Solicitar contato" registra o pedido no histórico desta demonstração. */
export function CourierDialog({ courier: c, origin, onClose, distanceLabel }: { courier: DemoCourierCard; origin: "busca" | "fila_interesse"; onClose: () => void; distanceLabel?: string }) {
  const { requestContact } = useLojistaDemo();
  const [asked, setAsked] = useState<"whatsapp" | "telefone" | null>(null);
  const hasChannel = c.hasWhatsapp || c.hasPhone;
  const ask = (channel: "whatsapp" | "telefone") => { if (requestContact(c.id, channel, origin)) setAsked(channel); };
  return (
    <Dialog
      open
      onClose={onClose}
      title={c.displayName}
      description={`${c.age} anos · ${c.neighborhood}, ${c.city}/${c.state}`}
      footer={hasChannel ? (
        <>
          {c.hasWhatsapp && <Button onClick={() => ask("whatsapp")} disabled={asked !== null}><MessageCircle className="size-4" aria-hidden /> Solicitar WhatsApp</Button>}
          {c.hasPhone && <Button variant={c.hasWhatsapp ? "secondary" : "primary"} onClick={() => ask("telefone")} disabled={asked !== null}><Phone className="size-4" aria-hidden /> Solicitar telefone</Button>}
        </>
      ) : (
        <Button variant="ghost" onClick={onClose}>Fechar</Button>
      )}
    >
      <div className="flex flex-col gap-5">
        <div className="flex items-center gap-4">
          <Avatar name={c.displayName} src={c.photoUrl} size="lg" online={c.isAvailable} />
          <div className="flex flex-col gap-2">
            <StatusBadge active={c.isAvailable} activeLabel="Disponível" inactiveLabel="Indisponível" />
            <span className="text-xs text-muted">{c.availabilityLabel}</span>
          </div>
        </div>
        {distanceLabel && (
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wide text-muted">Distância da loja</h3>
            <p className="mt-1 text-sm font-medium" data-distancia>{distanceLabel}</p>
            <p className="mt-0.5 text-xs text-muted">Aproximada, entre os bairros cadastrados. Não usa GPS nem endereço residencial.</p>
          </div>
        )}
        {c.servedNeighborhoods && c.servedNeighborhoods.length > 0 && (
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wide text-muted">Bairros atendidos</h3>
            <ul className="mt-2 flex flex-wrap gap-1.5" aria-label="Bairros atendidos">
              {c.servedNeighborhoods.map((n) => <li key={n} className="rounded-full border border-line px-2.5 py-1 text-xs font-medium">{n}</li>)}
            </ul>
          </div>
        )}
        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wide text-muted">Habilidades</h3>
          <ul className="mt-2 flex flex-wrap gap-1.5">
            {c.skills.map((s) => <li key={s} className="rounded-full bg-ice px-2.5 py-1 text-xs font-medium">{s}</li>)}
          </ul>
        </div>
        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wide text-muted">Canais autorizados</h3>
          <div className="mt-2"><ChannelIcons courier={c} /></div>
        </div>
        {asked ? (
          <p className="flex gap-2 rounded-2xl bg-ice p-4 text-sm text-ink/80">
            <Info className="mt-0.5 size-4 shrink-0 text-brand" aria-hidden />
            Pedido registrado em “Histórico e contatos” desta demonstração. Na versão com login, o número é entregue pelo servidor só pelos canais que o motoboy autorizou. Esta demonstração não tem números reais e nenhum contato é feito.
          </p>
        ) : (
          !hasChannel && <p className="rounded-2xl bg-ice p-4 text-sm text-ink/80">Este motoboy ainda não publicou nenhum canal de contato.</p>
        )}
      </div>
    </Dialog>
  );
}
