import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Card, CardDescription, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/layout/page-header";
import { getCurrentStore } from "@/features/account/queries";
import { StoreEditForm } from "@/features/account/store-controls";
import { MAX_STORE_PHOTOS, getStoresMedia } from "@/features/stores/media-queries";
import { StoreMediaManager } from "@/features/stores/store-media-manager";
import { requireRole } from "@/lib/auth/dal";

export const metadata: Metadata = { title: "Editar loja — Lojista" };

export default async function Page({ params }: PageProps<"/lojista/lojas/[id]/editar">) {
  await requireRole("lojista");
  const { id } = await params;
  // Só lojas do próprio usuário (list_my_stores); id alheio = 404.
  const { stores, current } = await getCurrentStore();
  const store = stores.find((s) => s.id === id);
  if (!store) notFound();
  const media = (await getStoresMedia([store.id])).get(store.id);

  return (
    <div className="flex flex-col gap-6">
      {current?.id === store.id
        ? <Link href="/lojista/estabelecimento" className="inline-flex items-center gap-1 text-sm font-medium text-muted hover:text-ink"><ArrowLeft className="size-4" aria-hidden /> Meu estabelecimento</Link>
        : <Link href="/lojista/lojas" className="inline-flex items-center gap-1 text-sm font-medium text-muted hover:text-ink"><ArrowLeft className="size-4" aria-hidden /> Suas lojas</Link>}
      <PageHeader title="Editar loja" description={store.name} />
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_24rem]">
      <Card className="flex flex-col gap-5">
        <div>
          <CardTitle>Dados da loja</CardTitle>
          <CardDescription>Nome, região, CNPJ e canais de contato que motoboys podem solicitar.</CardDescription>
        </div>
        <StoreEditForm
          storeId={store.id}
          defaultValues={{
            name: store.name, description: store.description ?? "", cnpj: store.private?.cnpj ?? "",
            state: store.state, city: store.city, neighborhood: store.neighborhood,
            storePhone: store.private?.phone ?? "", storeWhatsapp: store.private?.whatsapp ?? "",
            showPhone: store.show_phone, showWhatsapp: store.show_whatsapp,
            street: store.private?.street ?? "", streetNumber: store.private?.street_number ?? "",
            complement: store.private?.complement ?? "",
            postalCode: store.private?.postal_code ? store.private.postal_code.replace(/^(\d{5})(\d{3})$/, "$1-$2") : "",
          }}
        />
      </Card>
      <Card className="flex flex-col gap-5 lg:sticky lg:top-24">
        <div>
          <CardTitle>Logo e fotos</CardTitle>
          <CardDescription>Ajudam o motoboy a reconhecer a loja.</CardDescription>
        </div>
        <StoreMediaManager
          storeId={store.id}
          storeName={store.name}
          logoUrl={media?.logoUrl ?? null}
          hasLogo={Boolean(media?.logoPath)}
          photos={(media?.photos ?? []).map((p) => ({ id: p.id, url: p.url }))}
          max={MAX_STORE_PHOTOS}
        />
      </Card>
      </div>
    </div>
  );
}
