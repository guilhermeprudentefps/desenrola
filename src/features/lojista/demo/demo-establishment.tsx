"use client";

import { useState } from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowRight, Briefcase, Building2, Eye, EyeOff, Images, MessageCircle, Pencil, Phone, Save, Store } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Notice } from "@/components/ui/notice";
import { PublicStoreCard } from "@/features/stores/public-store-card";
import { StoreFields } from "@/features/stores/store-fields";
import { StoreLocationMedia } from "@/features/stores/store-location-media";
import { storeSchema, type StoreValues } from "@/lib/validations/store";
import { useLojistaDemo } from "../lojista-demo-context";
import { SearchingToggle } from "../searching-toggle";
import { demoAccess } from "./demo-access";
import { demoHref } from "./demo-shell-parts";

/** Dados permanentes da loja fictícia ativa, separados das oportunidades (espelha /lojista/estabelecimento). */
export function DemoEstablishment() {
  const { stores, currentStore: store, opportunities, hasPaidAccess, setSearching } = useLojistaDemo();
  const [editing, setEditing] = useState(false);
  const [saved, setSaved] = useState(false);
  const visible = hasPaidAccess(store.id);
  const access = demoAccess(store);
  const mine = opportunities.filter((o) => o.storeId === store.id);
  const open = mine.filter((o) => o.status === "aberta").length;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Meu estabelecimento"
        description="Dados permanentes da loja. Eles continuam no perfil mesmo sem oportunidade aberta."
        action={<Button onClick={() => { setSaved(false); setEditing(true); }}><Pencil className="size-4" aria-hidden /> Editar dados</Button>}
      />
      {saved && <Notice tone="success" title="Dados atualizados nesta demonstração">As alterações valem só nesta sessão e não são enviadas ao servidor.</Notice>}

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_24rem]">
        <div className="flex min-w-0 flex-col gap-6">
          <section aria-labelledby="identidade" className="rounded-card border border-line bg-white p-5 shadow-card sm:p-6">
            <div className="flex flex-wrap items-start gap-4">
              <span className="grid size-20 shrink-0 place-items-center rounded-2xl bg-ink text-white"><Store className="size-8" aria-hidden /></span>
              <div className="min-w-0 flex-1">
                <h2 id="identidade" className="break-words text-xl font-bold">{store.name}</h2>
                <div className="mt-2 flex flex-wrap gap-2">
                  {visible
                    ? <Badge tone="success"><Eye className="size-3" aria-hidden /> Visível para motoboys</Badge>
                    : <Badge><EyeOff className="size-3" aria-hidden /> Oculta para motoboys</Badge>}
                  <Badge tone={visible ? "success" : "neutral"}>{access.label}</Badge>
                </div>
                {store.description
                  ? <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-ink/80">{store.description}</p>
                  : <p className="mt-3 text-sm text-muted">Sem descrição. Conte em poucas linhas o que a loja faz e como é o trabalho de entrega.</p>}
              </div>
            </div>
            <p className="mt-4 rounded-control bg-ice p-3 text-sm text-ink/75">Sem logotipo. Na área real, o envio de logo e fotos fica em “Editar dados e mídia”; nesta demonstração não há envio de arquivos.</p>
          </section>

          <section aria-labelledby="procura" className="rounded-card border border-line bg-white p-5 shadow-card sm:p-6">
            <h2 id="procura" className="mb-1 font-bold">Status de procura</h2>
            <p className="mb-4 text-sm text-muted">Independe de ter oportunidade aberta: avisa a região se a loja está contratando.</p>
            <SearchingToggle on={store.isSearching} onChoose={(v) => setSearching(store.id, v)} visible={visible} />
          </section>

          <section aria-labelledby="regiao" className="rounded-card border border-line bg-white p-5 shadow-card sm:p-6">
            <div className="mb-4 flex items-center justify-between gap-3">
              <h2 id="regiao" className="font-bold">Cidade, bairro e região</h2>
              <Link href={demoHref("/regiao")} className="inline-flex items-center gap-1 text-sm font-semibold text-brand hover:text-brand-700">Mapa e região <ArrowRight className="size-4" aria-hidden /></Link>
            </div>
            <StoreLocationMedia storeName={store.name} neighborhood={store.neighborhood} city={store.city} state={store.state} />
            <p className="mt-3 text-xs text-muted">Motoboys veem só o bairro e a cidade. O endereço exato não é publicado.</p>
          </section>

          <section aria-labelledby="contatos" className="rounded-card border border-line bg-white p-5 shadow-card sm:p-6">
            <h2 id="contatos" className="mb-1 font-bold">Contatos profissionais</h2>
            <p className="mb-4 text-sm text-muted">Só os canais marcados como publicados podem ser solicitados por motoboys. Cada solicitação fica registrada.</p>
            <dl className="grid gap-3 sm:grid-cols-2">
              <ContactRow icon={MessageCircle} label="WhatsApp" value={store.whatsapp || null} published={store.showWhatsapp} />
              <ContactRow icon={Phone} label="Telefone" value={store.phone || null} published={store.showPhone} />
              <div className="flex items-center gap-3 rounded-control bg-ice p-3 sm:col-span-2">
                <Building2 className="size-5 shrink-0 text-ink/50" aria-hidden />
                <div className="min-w-0">
                  <dt className="text-xs text-muted">CNPJ (privado, opcional)</dt>
                  <dd className="truncate font-medium">{store.cnpj || "Não informado"}</dd>
                </div>
              </div>
            </dl>
          </section>

          <section aria-labelledby="fotos" className="rounded-card border border-line bg-white p-5 shadow-card sm:p-6">
            <h2 id="fotos" className="mb-4 flex items-center gap-2 font-bold"><Images className="size-5 text-brand" aria-hidden /> Fotos <span className="font-normal text-muted">(0 de 6)</span></h2>
            <p className="rounded-control bg-ice p-4 text-sm text-muted">Nenhuma foto. Fotos da fachada ajudam o motoboy a encontrar a loja.</p>
          </section>

          <section aria-labelledby="vinculadas" className="flex flex-col gap-3 rounded-card border border-dashed border-ink/20 bg-white p-5 sm:flex-row sm:items-center sm:p-6">
            <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand"><Briefcase className="size-5" aria-hidden /></span>
            <div className="min-w-0 flex-1">
              <h2 id="vinculadas" className="font-bold">Oportunidades vinculadas</h2>
              <p className="text-sm text-muted">{open} aberta(s) de {mine.length} publicada(s). Elas são gerenciadas à parte e não alteram o perfil da loja.</p>
            </div>
            <ButtonLink href={demoHref("/oportunidades")} variant="outline" size="sm" className="shrink-0">Minhas oportunidades</ButtonLink>
          </section>
        </div>

        <aside aria-labelledby="previa" className="flex flex-col gap-3 xl:sticky xl:top-24">
          <div>
            <h2 id="previa" className="font-bold">Prévia do perfil público</h2>
            <p className="text-sm text-muted">É o cartão que motoboys veem na busca de lojas.</p>
          </div>
          <div className={visible ? "" : "opacity-60"}>
            <PublicStoreCard
              store={{ name: store.name, description: store.description || null, state: store.state, city: store.city, neighborhood: store.neighborhood, is_searching: store.isSearching }}
              photoUrls={[]}
            />
          </div>
          {!visible && (
            <p className="rounded-control border border-brand/30 bg-brand-50 p-3 text-sm text-ink/80">
              Hoje este cartão <strong>não aparece</strong> para motoboys: a loja só fica visível com assinatura ativa.{" "}
              <Link href={demoHref("/assinatura")} className="font-semibold text-brand hover:text-brand-700">Planos e assinatura</Link>
            </p>
          )}
          <Link href={demoHref("/lojas")} className="inline-flex items-center gap-1 text-sm font-semibold text-brand hover:text-brand-700">
            {stores.length > 1 ? `Outras lojas da conta (${stores.length - 1})` : "Gerenciar lojas da conta"} <ArrowRight className="size-4" aria-hidden />
          </Link>
        </aside>
      </div>

      {editing && <EditStoreDialog onClose={() => setEditing(false)} onSaved={() => { setEditing(false); setSaved(true); }} />}
    </div>
  );
}

function ContactRow({ icon: Icon, label, value, published }: { icon: typeof Phone; label: string; value: string | null; published: boolean }) {
  return (
    <div className="flex items-center gap-3 rounded-control bg-ice p-3">
      <Icon className="size-5 shrink-0 text-ink/50" aria-hidden />
      <div className="min-w-0 flex-1">
        <dt className="text-xs text-muted">{label}</dt>
        <dd className="truncate font-medium">{value ?? "Não informado"}</dd>
      </div>
      {value && <Badge tone={published ? "success" : "neutral"}>{published ? "Publicado" : "Privado"}</Badge>}
    </div>
  );
}

function EditStoreDialog({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const { currentStore: s, updateStore } = useLojistaDemo();
  const { register, handleSubmit, formState: { errors } } = useForm<StoreValues>({
    resolver: zodResolver(storeSchema),
    defaultValues: {
      name: s.name, description: s.description, cnpj: s.cnpj, state: s.state, city: s.city, neighborhood: s.neighborhood,
      storePhone: s.phone ?? "", storeWhatsapp: s.whatsapp ?? "", showPhone: s.showPhone, showWhatsapp: s.showWhatsapp,
    },
  });
  const submit = handleSubmit((values) => { updateStore(s.id, values); onSaved(); });
  return (
    <Dialog
      open
      onClose={onClose}
      title="Editar estabelecimento"
      description="Dados demonstrativos: valem só nesta sessão e não são enviados."
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Cancelar</Button>
          <Button type="submit" form="editar-loja"><Save className="size-4" aria-hidden /> Salvar</Button>
        </>
      }
    >
      <form id="editar-loja" onSubmit={submit} noValidate>
        <StoreFields register={register} errors={errors} />
      </form>
    </Dialog>
  );
}
