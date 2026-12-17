"use client";

import { useState } from "react";
import { Ban, CircleCheck, Clock, Heart, HeartHandshake, MessageCircle, Phone, SearchX } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { SelectField } from "@/components/ui/field";
import { Segmented } from "@/components/ui/segmented";
import { SwitchField } from "@/components/ui/switch";
import { EmptyState } from "@/components/ui/states";
import { OpportunityCard, OpportunityStatusBadge, PayChips } from "@/features/opportunities/opportunity-card";
import { StoreLocationMedia } from "@/features/stores/store-location-media";
import { modalityLabels, type Modality, type Opportunity } from "@/features/opportunities/model";
import { normalizeSearch } from "@/lib/utils/text";
import { useMotoboyDemo } from "./motoboy-demo-context";

type ModalityFilter = "todas" | Modality;

export function OpportunityBrowser({ limit }: { limit?: number }) {
  const { opportunities, profile, interestStoreIds } = useMotoboyDemo();
  const [modality, setModality] = useState<ModalityFilter>("todas");
  const [neighborhood, setNeighborhood] = useState("");
  const [showClosed, setShowClosed] = useState(false);
  const [selected, setSelected] = useState<Opportunity | null>(null);

  // "Lojas da sua região": mesma UF e cidade do perfil (a demonstração também tem lojas em outra UF, para o mapa).
  const regional = opportunities.filter((o) => o.state === profile.state && normalizeSearch(o.city) === normalizeSearch(profile.city));
  const neighborhoods = [...new Set(regional.map((o) => o.neighborhood))].sort();
  const list = regional.filter((o) =>
    (modality === "todas" || o.modality === modality)
    && (!neighborhood || o.neighborhood === neighborhood)
    && (showClosed || o.status === "aberta"));
  const shown = limit ? list.slice(0, limit) : list;

  return (
    <>
      {!limit && (
        <div className="mb-6 grid gap-3 rounded-card border border-line bg-white p-4 shadow-card md:grid-cols-[auto_1fr_auto] md:items-end">
          <div className="flex flex-col gap-1.5">
            <span className="text-sm font-medium">Modalidade</span>
            <Segmented
              label="Modalidade"
              value={modality}
              onChange={setModality}
              options={[{ value: "todas", label: "Todas" }, { value: "fixo", label: "Fixo" }, { value: "freelancer", label: "Freelancer" }]}
            />
          </div>
          <SelectField label={`Bairro em ${profile.city}/${profile.state}`} value={neighborhood} onChange={(e) => setNeighborhood(e.target.value)}>
            <option value="">Todos os bairros</option>
            {neighborhoods.map((n) => <option key={n} value={n}>{n}</option>)}
          </SelectField>
          <SwitchField label="Mostrar indisponíveis" description="Encerradas e expiradas" checked={showClosed} onChange={(e) => setShowClosed(e.target.checked)} className="py-3" />
        </div>
      )}

      {shown.length === 0 ? (
        <div className="rounded-card border border-line bg-white">
          <EmptyState icon={SearchX} title="Nenhuma oportunidade com esses filtros" description="Tente outro bairro ou outra modalidade." />
        </div>
      ) : (
        <ul className="grid gap-4 md:grid-cols-2">
          {shown.map((o) => (
            <li key={o.id} className="flex">
              <div className="flex w-full flex-col">
                <OpportunityCard
                  opportunity={o}
                  footer={
                    <div className="flex items-center gap-2">
                      {interestStoreIds.has(o.storeId) && <Badge tone="brand"><Heart className="size-3 fill-current" aria-hidden /> Na fila</Badge>}
                      <Button size="sm" variant={o.status === "aberta" ? "secondary" : "ghost"} onClick={() => setSelected(o)}>Ver detalhes</Button>
                    </div>
                  }
                />
              </div>
            </li>
          ))}
        </ul>
      )}

      <OpportunityDetail opportunity={selected} onClose={() => setSelected(null)} />
    </>
  );
}

export function OpportunityDetail({ opportunity: o, onClose }: { opportunity: Opportunity | null; onClose: () => void }) {
  const { interestStoreIds, toggleInterest } = useMotoboyDemo();
  if (!o) return null;
  const inQueue = interestStoreIds.has(o.storeId);
  const open = o.status === "aberta";

  return (
    <Dialog
      open
      onClose={onClose}
      title={o.storeName}
      description={`${modalityLabels[o.modality]} · ${o.neighborhood}, ${o.city}/${o.state}`}
      footer={
        open ? (
          <Button variant={inQueue ? "outline" : "primary"} onClick={() => toggleInterest(o.storeId)} fullWidth className="sm:w-auto">
            {inQueue ? <><Ban className="size-4" aria-hidden /> Sair da fila desta loja</> : <><HeartHandshake className="size-4" aria-hidden /> Tenho interesse</>}
          </Button>
        ) : (
          <Button variant="ghost" onClick={onClose}>Fechar</Button>
        )
      }
    >
      <div className="flex flex-col gap-5">
        <div className="flex flex-wrap items-center gap-2">
          <OpportunityStatusBadge status={o.status} />
          <span className="text-xs text-muted">Publicada {o.publishedLabel}</span>
        </div>

        <dl className="grid gap-4 text-sm">
          <div>
            <dt className="text-xs font-semibold uppercase tracking-wide text-muted">Turno</dt>
            <dd className="mt-1 flex items-center gap-2 font-medium"><Clock className="size-4 text-brand" aria-hidden /> {o.shift}</dd>
          </div>
          <div>
            <dt className="text-xs font-semibold uppercase tracking-wide text-muted">Remuneração</dt>
            <dd className="mt-1 font-medium">{o.remuneration}</dd>
            <dd className="mt-2"><PayChips opportunity={o} /></dd>
          </div>
          {o.description && (
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wide text-muted">Descrição</dt>
              <dd className="mt-1 text-ink/80">{o.description}</dd>
            </div>
          )}
        </dl>

        <StoreLocationMedia
          placeId={o.placeId}
          placePhotoUrl={o.placePhotoUrl}
          placePhotoAttribution={o.placePhotoAttribution}
          storeName={o.storeName}
          neighborhood={o.neighborhood}
          city={o.city}
          state={o.state}
        />

        {open ? (
          inQueue ? (
            <p className="flex gap-2 rounded-control bg-status-50 p-4 text-sm text-status-700">
              <CircleCheck className="mt-0.5 size-4 shrink-0" aria-hidden />
              Você está na fila de interesse desta loja. A loja vê os interessados e entra em contato diretamente. A fila não tem prioridade por ordem de entrada.
            </p>
          ) : (
            <p className="rounded-control bg-ice p-4 text-sm text-ink/75">
              Ao demonstrar interesse você entra na fila desta loja. O contato acontece direto entre vocês, por{" "}
              <MessageCircle className="inline size-3.5" aria-label="WhatsApp" /> WhatsApp ou <Phone className="inline size-3.5" aria-label="telefone" /> telefone, somente pelos canais que cada um autorizou.
            </p>
          )
        ) : (
          <p className="rounded-control bg-ice p-4 text-sm text-ink/75">Esta oportunidade está {o.status} e não aceita mais interessados. Oportunidades encerradas ou expiradas não reabrem.</p>
        )}
      </div>
    </Dialog>
  );
}
