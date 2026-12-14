"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { CircleCheck, CreditCard, Plus, Radar, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Notice } from "@/components/ui/notice";
import { StoreFields } from "@/features/stores/store-fields";
import { StoreLocationMedia } from "@/features/stores/store-location-media";
import { emptyStore, storeSchema, type StoreValues } from "@/lib/validations/store";
import { cn } from "@/lib/utils/cn";
import { useLojistaDemo } from "./lojista-demo-context";

export function StoresManager() {
  const { stores, currentStore, selectStore, hasPaidAccess, toggleSearching, opportunities } = useLojistaDemo();
  const [creating, setCreating] = useState(false);
  const [justCreated, setJustCreated] = useState<string | null>(null);

  return (
    <>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted">{stores.length} {stores.length === 1 ? "loja" : "lojas"} nesta conta. A loja selecionada define o que você vê no painel.</p>
        <Button onClick={() => setCreating(true)}><Plus className="size-4" aria-hidden /> Nova loja</Button>
      </div>

      {justCreated && (
        <Notice tone="success" title="Loja cadastrada nesta demonstração" className="mb-6">
          Ela começa sem assinatura: fica oculta e não publica oportunidades até um plano ser ativado.
        </Notice>
      )}

      <ul className="grid gap-4 md:grid-cols-2">
        {stores.map((s) => {
          const paid = hasPaidAccess(s.id);
          const selected = s.id === currentStore.id;
          const openCount = opportunities.filter((o) => o.storeId === s.id && o.status === "aberta").length;
          return (
            <li key={s.id}>
              <article className={cn("flex h-full flex-col gap-4 rounded-card border bg-white p-5 shadow-card", selected ? "border-brand ring-4 ring-brand/15" : "border-line")}>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="text-lg font-bold leading-snug">{s.name}</h2>
                  </div>
                  {paid ? (
                    <Badge tone="success"><CreditCard className="size-3" aria-hidden /> Plano {s.billing?.plan}</Badge>
                  ) : (
                    <Badge tone="neutral">Sem assinatura</Badge>
                  )}
                </div>

                {s.description && <p className="-mt-1 text-sm text-ink/75">{s.description}</p>}

                <StoreLocationMedia storeName={s.name} neighborhood={s.neighborhood} city={s.city} state={s.state} />

                <dl className="grid grid-cols-3 gap-2 rounded-control bg-ice p-3 text-center">
                  <div><dt className="text-[0.7rem] text-muted">Abertas</dt><dd className="text-lg font-bold">{openCount}</dd></div>
                  <div><dt className="text-[0.7rem] text-muted">Interessados</dt><dd className="text-lg font-bold">{paid ? s.interestedCount : "—"}</dd></div>
                  <div><dt className="text-[0.7rem] text-muted">Visível</dt><dd className="text-lg font-bold">{paid ? "Sim" : "Não"}</dd></div>
                </dl>

                <label className="flex cursor-pointer items-center justify-between gap-3 text-sm">
                  <span className="flex items-center gap-2 font-medium"><Radar className="size-4 text-brand" aria-hidden /> Buscando motoboys</span>
                  <input type="checkbox" role="switch" checked={s.isSearching} onChange={() => toggleSearching(s.id)} className="peer sr-only" />
                  <span aria-hidden className="relative h-6 w-11 rounded-full bg-ink/15 transition-colors peer-checked:bg-brand peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-brand after:absolute after:left-0.5 after:top-0.5 after:size-5 after:rounded-full after:bg-white after:shadow after:transition-transform peer-checked:after:translate-x-5" />
                </label>
                {!paid && <p className="-mt-2 text-xs text-muted">O aviso só aparece para motoboys quando a loja estiver visível (assinatura ativa).</p>}

                <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
                  <span className="text-xs text-muted">{paid ? `Assinatura ${s.billing?.periodEndLabel}` : "Oculta para motoboys"}</span>
                  {selected ? (
                    <span className="inline-flex items-center gap-1 text-sm font-semibold text-brand"><CircleCheck className="size-4" aria-hidden /> Loja ativa</span>
                  ) : (
                    <Button size="sm" variant="secondary" onClick={() => selectStore(s.id)}>Usar esta loja</Button>
                  )}
                </div>
              </article>
            </li>
          );
        })}
      </ul>

      <p className="mt-6 flex items-center gap-2 text-xs text-muted"><Users className="size-3.5" aria-hidden /> Nesta demonstração cada loja tem assinatura própria. A assinatura por conta, que cobre todas as lojas, também é suportada.</p>

      <NewStoreDialog open={creating} onClose={() => setCreating(false)} onCreated={(id) => { setJustCreated(id); setCreating(false); }} />
    </>
  );
}

function NewStoreDialog({ open, onClose, onCreated }: { open: boolean; onClose: () => void; onCreated: (id: string) => void }) {
  const { addStore, selectStore } = useLojistaDemo();
  const { register, handleSubmit, reset, formState: { errors } } = useForm<StoreValues>({ resolver: zodResolver(storeSchema), defaultValues: emptyStore });

  const submit = handleSubmit((values) => {
    const id = addStore(values);
    selectStore(id);
    reset(emptyStore);
    onCreated(id);
  });

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Nova loja"
      description="Cadastre outra unidade nesta conta. Dados demonstrativos, não enviados."
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Cancelar</Button>
          <Button type="submit" form="nova-loja"><Plus className="size-4" aria-hidden /> Cadastrar loja</Button>
        </>
      }
    >
      <form id="nova-loja" onSubmit={submit} noValidate>
        <StoreFields register={register} errors={errors} />
      </form>
    </Dialog>
  );
}
