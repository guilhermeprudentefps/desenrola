import type { Metadata } from "next";
import Image from "next/image";
import { CircleCheck, CreditCard, Images, Pencil, Plus, Store } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { PageHeader } from "@/components/layout/page-header";
import { getCurrentStore, getStoreStats } from "@/features/account/queries";
import { StoreSearchingToggle, UseStoreButton } from "@/features/account/store-controls";
import { getStoresMedia } from "@/features/stores/media-queries";
import { StoreLocationMedia } from "@/features/stores/store-location-media";
import { EmptyState } from "@/components/ui/states";
import { requireRole } from "@/lib/auth/dal";
import { cn } from "@/lib/utils/cn";

export const metadata: Metadata = { title: "Lojas — Lojista" };

function formatCnpj(cnpj: string) {
  return cnpj.length === 14 ? `${cnpj.slice(0, 2)}.${cnpj.slice(2, 5)}.${cnpj.slice(5, 8)}/${cnpj.slice(8, 12)}-${cnpj.slice(12)}` : cnpj;
}

export default async function Page() {
  await requireRole("lojista");
  const { stores, current } = await getCurrentStore();
  const [stats, media] = await Promise.all([getStoreStats(stores.map((s) => s.id)), getStoresMedia(stores.map((s) => s.id))]);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Suas lojas"
        description="A loja ativa define o que você vê no painel. Dados privados (contatos, CNPJ) só você vê."
        action={<ButtonLink href="/lojista/lojas/nova"><Plus className="size-4" aria-hidden /> Nova loja</ButtonLink>}
      />
      {stores.length === 0 && (
        <div className="rounded-card border border-line bg-white">
          <EmptyState icon={Store} title="Nenhuma loja cadastrada" description="Cadastre sua primeira loja para publicar oportunidades e buscar motoboys." action={<ButtonLink href="/lojista/lojas/nova" size="sm">Cadastrar loja</ButtonLink>} />
        </div>
      )}
      <ul className="grid gap-4 md:grid-cols-2">
        {stores.map((s) => {
          const selected = s.id === current?.id;
          const st = stats.get(s.id) ?? { open: 0, interested: 0 };
          return (
            <li key={s.id}>
              <article className={cn("flex h-full flex-col gap-4 rounded-card border bg-white p-5 shadow-card", selected ? "border-brand ring-4 ring-brand/15" : "border-line")}>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="relative grid size-12 shrink-0 place-items-center overflow-hidden rounded-xl bg-ink text-white">
                      {media.get(s.id)?.logoUrl ? <Image src={media.get(s.id)!.logoUrl!} alt="" fill unoptimized sizes="48px" className="object-cover" /> : <Store className="size-5" aria-hidden />}
                    </span>
                    <div className="min-w-0">
                      <h2 className="break-words text-lg font-bold leading-snug">{s.name}</h2>
                      <p className="flex items-center gap-1 text-xs text-muted"><Images className="size-3.5" aria-hidden /> {media.get(s.id)?.photos.length ?? 0} foto(s)</p>
                    </div>
                  </div>
                  {s.paid
                    ? <Badge tone="success"><CreditCard className="size-3" aria-hidden /> Plano {s.plan}</Badge>
                    : <Badge tone="neutral">Sem assinatura</Badge>}
                </div>
                {s.description && <p className="-mt-1 text-sm text-ink/75">{s.description}</p>}
                <StoreLocationMedia storeName={s.name} neighborhood={s.neighborhood} city={s.city} state={s.state} />
                <dl className="grid grid-cols-3 gap-2 rounded-control bg-ice p-3 text-center">
                  <div><dt className="text-[0.7rem] text-muted">Abertas</dt><dd className="text-lg font-bold">{st.open}</dd></div>
                  <div><dt className="text-[0.7rem] text-muted">Interessados</dt><dd className="text-lg font-bold">{s.paid ? st.interested : "—"}</dd></div>
                  <div><dt className="text-[0.7rem] text-muted">Visível</dt><dd className="text-lg font-bold">{s.paid ? "Sim" : "Não"}</dd></div>
                </dl>
                <dl className="grid gap-1.5 text-sm">
                  <Row label="WhatsApp" value={s.private?.whatsapp ?? "Não informado"} hint={s.show_whatsapp ? "publicado" : "privado"} />
                  <Row label="Telefone" value={s.private?.phone ?? "Não informado"} hint={s.show_phone ? "publicado" : "privado"} />
                  <Row label="CNPJ" value={s.private?.cnpj ? formatCnpj(s.private.cnpj) : "Não informado"} />
                </dl>
                <StoreSearchingToggle storeId={s.id} isSearching={s.is_searching} />
                {!s.paid && <p className="-mt-2 text-xs text-muted">O aviso só aparece para motoboys quando a loja estiver visível (assinatura ativa).</p>}
                <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
                  <ButtonLink href={`/lojista/lojas/${s.id}/editar`} variant="ghost" size="sm"><Pencil className="size-4" aria-hidden /> Editar dados e fotos</ButtonLink>
                  {selected
                    ? <span className="inline-flex items-center gap-1 text-sm font-semibold text-brand"><CircleCheck className="size-4" aria-hidden /> Loja ativa</span>
                    : <UseStoreButton storeId={s.id} />}
                </div>
              </article>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function Row({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-muted">{label}</dt>
      <dd className="min-w-0 truncate text-right font-medium">{value}{hint && <span className="ml-1.5 text-xs font-normal text-muted">({hint})</span>}</dd>
    </div>
  );
}
