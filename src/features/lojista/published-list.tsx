"use client";

import { useState } from "react";
import { Ban, Megaphone, Pencil, Repeat } from "lucide-react";
import { Button, ButtonLink } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Notice } from "@/components/ui/notice";
import { Segmented } from "@/components/ui/segmented";
import { EmptyState } from "@/components/ui/states";
import { OpportunityCard } from "@/features/opportunities/opportunity-card";
import type { Opportunity, OpportunityStatus } from "@/features/opportunities/model";
import { useLojistaDemo } from "./lojista-demo-context";

type Filter = "todas" | OpportunityStatus;

/** Lista de oportunidades da loja fictícia ativa (demonstração): publicar, editar, encerrar e republicar. */
export function PublishedList({ editedId }: { editedId?: string | null }) {
  const { currentStore, opportunities, hasPaidAccess, close, republish, lastPublishedId } = useLojistaDemo();
  const [filter, setFilter] = useState<Filter>("todas");
  const [closing, setClosing] = useState<Opportunity | null>(null);
  const paid = hasPaidAccess(currentStore.id);

  const mine = opportunities.filter((o) => o.storeId === currentStore.id);
  const count = (s: OpportunityStatus) => mine.filter((o) => o.status === s).length;
  const list = mine.filter((o) => filter === "todas" || o.status === filter);
  const highlighted = mine.find((o) => o.id === lastPublishedId);
  const edited = editedId ? mine.find((o) => o.id === editedId) : undefined;

  return (
    <>
      {highlighted && !edited && (
        <Notice tone="success" title={highlighted.republishedFrom ? "Oportunidade republicada" : "Oportunidade publicada"} className="mb-6">
          Ela aparece em destaque abaixo. Publicada só nesta demonstração; nada foi enviado ao servidor.
        </Notice>
      )}
      {edited && (
        <Notice tone="success" title="Alterações salvas" className="mb-6">
          “{edited.shift}” foi atualizada só nesta demonstração; nada foi enviado ao servidor.
        </Notice>
      )}
      {!paid && (
        <Notice tone="warning" title={`${currentStore.name} está sem assinatura`} className="mb-6">
          Sem assinatura a loja fica oculta e não publica nem republica. Encerrar uma oportunidade continua permitido.
        </Notice>
      )}

      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <Segmented
          label="Filtrar por status"
          value={filter}
          onChange={setFilter}
          className="w-full sm:w-auto"
          options={[
            { value: "todas", label: `Todas (${mine.length})` },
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
            title={mine.length === 0 ? "Nenhuma oportunidade publicada" : "Nada com este status"}
            description={mine.length === 0 ? "Publique a primeira oportunidade desta loja para motoboys da região." : "Troque o filtro para ver as demais."}
            action={paid && mine.length === 0 ? <ButtonLink href="/demo/lojista/oportunidades/nova" size="sm">Criar oportunidade</ButtonLink> : undefined}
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
                  highlight={o.id === lastPublishedId}
                  footer={
                    o.status === "aberta" ? (
                      <span className="flex flex-wrap gap-2">
                        {paid && <ButtonLink size="sm" variant="secondary" href={`/demo/lojista/oportunidades/editar?id=${o.id}`}><Pencil className="size-4" aria-hidden /> Editar</ButtonLink>}
                        <Button size="sm" variant="outline" onClick={() => setClosing(o)}><Ban className="size-4" aria-hidden /> Encerrar</Button>
                      </span>
                    ) : (
                      <Button
                        size="sm"
                        variant="secondary"
                        disabled={!paid}
                        title={paid ? undefined : "Republicar exige assinatura ativa"}
                        onClick={() => { republish(o.id); window.scrollTo({ top: 0, behavior: "smooth" }); }}
                      >
                        <Repeat className="size-4" aria-hidden /> Republicar
                      </Button>
                    )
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
              <Button variant="danger" onClick={() => { close(closing.id); setClosing(null); }}><Ban className="size-4" aria-hidden /> Encerrar</Button>
            </>
          }
        >
          <p className="text-sm text-ink/80">
            A oportunidade passa a aparecer como indisponível e <strong>não pode ser reaberta</strong>. Se precisar de novo, use “Republicar”: ela vira uma nova oportunidade ligada a esta.
          </p>
        </Dialog>
      )}
    </>
  );
}
