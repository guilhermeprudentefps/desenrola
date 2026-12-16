"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { Ban, Eye, Megaphone, Repeat, Users } from "lucide-react";
import { Button, ButtonLink } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Notice } from "@/components/ui/notice";
import { Segmented } from "@/components/ui/segmented";
import { EmptyState } from "@/components/ui/states";
import type { OpportunityValues } from "@/lib/validations/opportunity";
import { closeOpportunityAction, publishOpportunityAction, updateOpportunityAction, type OpportunityResult } from "./actions";
import type { Opportunity, OpportunityStatus } from "./model";
import { OpportunityCard } from "./opportunity-card";
import { OpportunityEditor } from "./opportunity-editor";

function ErrorNotice({ result }: { result: OpportunityResult | null }) {
  return result && !result.ok ? <Notice tone="warning" title="Não foi possível salvar">{result.message}</Notice> : null;
}

/** Publicar ou republicar (área real). */
export function PublishOpportunityForm({ storeId, storeName, defaultValues, republishedFrom }: { storeId: string; storeName: string; defaultValues: OpportunityValues; republishedFrom?: string }) {
  const [result, setResult] = useState<OpportunityResult | null>(null);
  const [pending, startTransition] = useTransition();
  return (
    <OpportunityEditor
      storeId={storeId}
      storeName={storeName}
      defaultValues={defaultValues}
      cancelHref="/lojista/oportunidades"
      submitLabel={republishedFrom ? "Republicar oportunidade" : "Publicar oportunidade"}
      pending={pending}
      error={<ErrorNotice result={result} />}
      onSubmit={(values) => startTransition(async () => { setResult(null); setResult(await publishOpportunityAction({ storeId, values, republishedFrom })); })}
    />
  );
}

/** Editar oportunidade aberta (área real). Cada alteração entra no histórico. */
export function EditOpportunityForm({ id, storeId, storeName, defaultValues }: { id: string; storeId: string; storeName: string; defaultValues: OpportunityValues }) {
  const [result, setResult] = useState<OpportunityResult | null>(null);
  const [pending, startTransition] = useTransition();
  return (
    <OpportunityEditor
      storeId={storeId}
      storeName={storeName}
      defaultValues={defaultValues}
      cancelHref="/lojista/oportunidades"
      submitLabel="Salvar alterações"
      pending={pending}
      error={result?.ok ? <Notice tone="success">Alterações salvas e registradas no histórico.</Notice> : <ErrorNotice result={result} />}
      aside={<p className="text-xs text-muted">Toda alteração fica registrada no histórico desta oportunidade.</p>}
      onSubmit={(values) => startTransition(async () => { setResult(null); setResult(await updateOpportunityAction(id, values)); })}
    />
  );
}

type Filter = "todas" | OpportunityStatus;

/** Lista de oportunidades da loja ativa (mesmo visual da demonstração). */
export function StoreOpportunityList({ opportunities, paid, highlightId, interested = {} }: { opportunities: Opportunity[]; paid: boolean; highlightId?: string; interested?: Record<string, number> }) {
  const [filter, setFilter] = useState<Filter>("todas");
  const [closing, setClosing] = useState<Opportunity | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const count = (s: OpportunityStatus) => opportunities.filter((o) => o.status === s).length;
  const list = opportunities.filter((o) => filter === "todas" || o.status === filter);

  const confirmClose = () => {
    if (!closing) return;
    startTransition(async () => {
      setError(null);
      const res = await closeOpportunityAction(closing.id);
      if (!res.ok) setError(res.message);
      setClosing(null);
    });
  };

  return (
    <>
      {error && <Notice tone="warning" className="mb-6">{error}</Notice>}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <Segmented
          label="Filtrar por status"
          value={filter}
          onChange={setFilter}
          className="w-full sm:w-auto"
          options={[
            { value: "todas", label: `Todas (${opportunities.length})` },
            { value: "aberta", label: `Abertas (${count("aberta")})` },
            { value: "encerrada", label: `Encerradas (${count("encerrada")})` },
            { value: "expirada", label: `Expiradas (${count("expirada")})` },
          ]}
        />
      </div>

      {list.length === 0 ? (
        <div className="rounded-card border border-line bg-white">
          <EmptyState
            icon={Megaphone}
            title={opportunities.length === 0 ? "Nenhuma oportunidade publicada" : "Nada com este status"}
            description={opportunities.length === 0 ? "Publique a primeira oportunidade desta loja para motoboys da região." : "Troque o filtro para ver as demais."}
            action={paid && opportunities.length === 0 ? <ButtonLink href="/lojista/oportunidades/nova" size="sm">Publicar oportunidade</ButtonLink> : undefined}
          />
        </div>
      ) : (
        <ul className="grid gap-4 md:grid-cols-2">
          {list.map((o) => (
            <li key={o.id} className="flex">
              <div className="flex w-full flex-col">
                <OpportunityCard
                  opportunity={o}
                  showStore={false}
                  highlight={o.id === highlightId}
                  footer={
                    <div className="flex flex-wrap gap-2">
                      <ButtonLink href={`/lojista/oportunidades/${o.id}`} size="sm" variant="ghost"><Eye className="size-4" aria-hidden /> Detalhes</ButtonLink>
                      {(interested[o.id] ?? 0) > 0 && (
                        <ButtonLink href={`/lojista/interessados?vaga=${o.id}`} size="sm" variant="ghost"><Users className="size-4" aria-hidden /> {interested[o.id]} {interested[o.id] === 1 ? "interessado" : "interessados"}</ButtonLink>
                      )}
                      {o.status === "aberta" ? (
                        <Button size="sm" variant="outline" onClick={() => setClosing(o)}><Ban className="size-4" aria-hidden /> Encerrar</Button>
                      ) : paid ? (
                        <ButtonLink href={`/lojista/oportunidades/nova?republicar=${o.id}`} size="sm" variant="secondary"><Repeat className="size-4" aria-hidden /> Republicar</ButtonLink>
                      ) : (
                        <Button size="sm" variant="secondary" disabled title="Republicar exige assinatura ativa"><Repeat className="size-4" aria-hidden /> Republicar</Button>
                      )}
                    </div>
                  }
                />
              </div>
            </li>
          ))}
        </ul>
      )}

      {closing && (
        <Dialog
          open
          onClose={() => setClosing(null)}
          title="Encerrar oportunidade?"
          description={closing.shift}
          footer={
            <>
              <Button variant="ghost" onClick={() => setClosing(null)}>Manter aberta</Button>
              <Button variant="danger" loading={pending} onClick={confirmClose}><Ban className="size-4" aria-hidden /> Encerrar</Button>
            </>
          }
        >
          <p className="text-sm text-ink/80">
            A oportunidade passa a aparecer como indisponível e <strong>não pode ser reaberta</strong>. Se precisar de novo, use “Republicar”: ela vira uma nova oportunidade ligada a esta.
          </p>
          <p className="mt-2 text-xs text-muted">Encerrar não exige assinatura. <Link href={`/lojista/oportunidades/${closing.id}`} className="underline">Ver detalhes</Link></p>
        </Dialog>
      )}
    </>
  );
}

export function CloseOpportunityButton({ id }: { id: string }) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  return (
    <>
      <Button variant="outline" onClick={() => setOpen(true)}><Ban className="size-4" aria-hidden /> Encerrar</Button>
      {error && <Notice tone="warning">{error}</Notice>}
      {open && (
        <Dialog
          open
          onClose={() => setOpen(false)}
          title="Encerrar oportunidade?"
          footer={
            <>
              <Button variant="ghost" onClick={() => setOpen(false)}>Manter aberta</Button>
              <Button variant="danger" loading={pending} onClick={() => startTransition(async () => { const r = await closeOpportunityAction(id); if (!r.ok) setError(r.message); setOpen(false); })}>
                <Ban className="size-4" aria-hidden /> Encerrar
              </Button>
            </>
          }
        >
          <p className="text-sm text-ink/80">Ela não pode ser reaberta; para oferecer de novo, republique.</p>
        </Dialog>
      )}
    </>
  );
}
