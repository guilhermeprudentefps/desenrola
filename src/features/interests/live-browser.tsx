"use client";

import { useState, useTransition } from "react";
import { Ban, CircleCheck, Clock, Heart, HeartHandshake, MessageCircle, Phone, SearchX } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { SelectField } from "@/components/ui/field";
import { Notice } from "@/components/ui/notice";
import { Segmented } from "@/components/ui/segmented";
import { EmptyState } from "@/components/ui/states";
import { OpportunityCard, OpportunityStatusBadge, PayChips } from "@/features/opportunities/opportunity-card";
import { modalityLabels, type Modality, type Opportunity } from "@/features/opportunities/model";
import { OpportunityAddressBlock } from "@/features/opportunities/opportunity-address";
import { StoreLocationMedia } from "@/features/stores/store-location-media";
import { joinQueueAction, leaveQueueAction } from "./actions";

type ModalityFilter = "todas" | Modality;

/** Oportunidades abertas da região (motoboy), com entrada/saída real da fila de interesse. */
export function LiveOpportunityBrowser({ opportunities, queueStoreIds, regionLabel, limit }: { opportunities: Opportunity[]; queueStoreIds: string[]; regionLabel: string; limit?: number }) {
  const [modality, setModality] = useState<ModalityFilter>("todas");
  const [neighborhood, setNeighborhood] = useState("");
  const [selected, setSelected] = useState<Opportunity | null>(null);
  const inQueue = new Set(queueStoreIds);

  const neighborhoods = [...new Set(opportunities.map((o) => o.neighborhood))].sort((a, b) => a.localeCompare(b, "pt-BR"));
  const list = opportunities.filter((o) => (modality === "todas" || o.modality === modality) && (!neighborhood || o.neighborhood === neighborhood));
  const shown = limit ? list.slice(0, limit) : list;

  return (
    <>
      {!limit && (
        <div className="mb-6 grid gap-3 rounded-card border border-line bg-white p-4 shadow-card md:grid-cols-[auto_1fr] md:items-end">
          <div className="flex flex-col gap-1.5">
            <span className="text-sm font-medium">Modalidade</span>
            <Segmented
              label="Modalidade"
              value={modality}
              onChange={setModality}
              options={[{ value: "todas", label: "Todas" }, { value: "fixo", label: "Fixo" }, { value: "freelancer", label: "Freelancer" }]}
            />
          </div>
          <SelectField label={`Bairro em ${regionLabel}`} value={neighborhood} onChange={(e) => setNeighborhood(e.target.value)}>
            <option value="">Todos os bairros</option>
            {neighborhoods.map((n) => <option key={n} value={n}>{n}</option>)}
          </SelectField>
        </div>
      )}

      {shown.length === 0 ? (
        <div className="rounded-card border border-line bg-white">
          <EmptyState
            icon={SearchX}
            title={opportunities.length === 0 ? "Nenhuma oportunidade aberta na sua cidade" : "Nenhuma oportunidade com esses filtros"}
            description={opportunities.length === 0 ? "Só aparecem oportunidades de lojas com plano ativo. Deixe sua disponibilidade ligada: lojistas também buscam motoboys." : "Tente outro bairro ou outra modalidade."}
          />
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
                      {inQueue.has(o.storeId) && <Badge tone="brand"><Heart className="size-3 fill-current" aria-hidden /> Na fila</Badge>}
                      <Button size="sm" variant="secondary" onClick={() => setSelected(o)}>Ver detalhes</Button>
                    </div>
                  }
                />
              </div>
            </li>
          ))}
        </ul>
      )}

      {selected && <OpportunityDetail opportunity={selected} inQueue={inQueue.has(selected.storeId)} onClose={() => setSelected(null)} />}
    </>
  );
}

function OpportunityDetail({ opportunity: o, inQueue, onClose }: { opportunity: Opportunity; inQueue: boolean; onClose: () => void }) {
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const open = o.status === "aberta";

  const toggle = () =>
    startTransition(async () => {
      setError(null);
      const res = inQueue ? await leaveQueueAction(o.storeId) : await joinQueueAction({ storeId: o.storeId, opportunityId: o.id });
      if (!res.ok) setError(res.message);
    });

  return (
    <Dialog
      open
      onClose={onClose}
      title={o.storeName}
      description={`${modalityLabels[o.modality]} · ${o.neighborhood}, ${o.city}/${o.state}`}
      footer={
        open ? (
          <Button variant={inQueue ? "outline" : "primary"} onClick={toggle} loading={pending} fullWidth className="sm:w-auto">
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
        {open && <OpportunityAddressBlock opportunityId={o.id} />}
        <StoreLocationMedia storeName={o.storeName} neighborhood={o.neighborhood} city={o.city} state={o.state} />
        {error && <Notice tone="warning">{error}</Notice>}
        {inQueue ? (
          <p className="flex gap-2 rounded-control bg-status-50 p-4 text-sm text-status-700">
            <CircleCheck className="mt-0.5 size-4 shrink-0" aria-hidden />
            Você está na fila de interesse desta loja. A loja vê os interessados e entra em contato diretamente. A fila não tem prioridade por ordem de entrada.
          </p>
        ) : (
          <p className="rounded-control bg-ice p-4 text-sm text-ink/75">
            Ao demonstrar interesse você entra na fila desta loja e é avisado quando ela publicar novas oportunidades. O contato acontece direto entre vocês, por{" "}
            <MessageCircle className="inline size-3.5" aria-label="WhatsApp" /> WhatsApp ou <Phone className="inline size-3.5" aria-label="telefone" /> telefone, somente pelos canais que cada um autorizou.
          </p>
        )}
      </div>
    </Dialog>
  );
}

/** Botão "Sair da fila" (lista de interesses). */
export function LeaveQueueButton({ storeId }: { storeId: string }) {
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  return (
    <div className="flex flex-col items-end gap-1">
      <Button size="sm" variant="outline" loading={pending} onClick={() => startTransition(async () => { const r = await leaveQueueAction(storeId); if (!r.ok) setError(r.message); })}>
        <Ban className="size-4" aria-hidden /> Sair da fila
      </Button>
      {error && <p role="alert" className="text-xs font-medium text-danger">{error}</p>}
    </div>
  );
}
