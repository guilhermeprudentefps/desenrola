import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { redirect } from "next/navigation";
import { ArrowRight, Briefcase, Building2, Eye, EyeOff, Images, MapPin, MessageCircle, Pencil, Phone, Store } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { getCurrentStore } from "@/features/account/queries";
import { storeAccess } from "@/features/lojista/access-status";
import { SearchingStatus } from "@/features/lojista/searching-status";
import { getStoreOpportunities } from "@/features/opportunities/queries";
import { getStoresMedia, MAX_STORE_PHOTOS } from "@/features/stores/media-queries";
import { PublicStoreCard } from "@/features/stores/public-store-card";
import { formatCommercialAddress } from "@/features/opportunities/address-format";
import { StoreLocationMedia } from "@/features/stores/store-location-media";
import { requireRole } from "@/lib/auth/dal";
import { ONBOARDING_ROUTE } from "@/lib/auth/routes";
import { hasGeoSupport } from "@/lib/supabase/geo-rpc";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Meu estabelecimento — Lojista" };

function formatCnpj(cnpj: string) {
  return cnpj.length === 14 ? `${cnpj.slice(0, 2)}.${cnpj.slice(2, 5)}.${cnpj.slice(5, 8)}/${cnpj.slice(8, 12)}-${cnpj.slice(12)}` : cnpj;
}

function formatPhone(digits: string) {
  if (digits.length === 11) return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
  if (digits.length === 10) return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  return digits;
}

/**
 * Dados PERMANENTES da loja ativa (perfil, região, contatos, mídia), separados das
 * oportunidades vinculadas. A edição reaproveita o formulário e o gerenciador de mídia
 * existentes (`/lojista/lojas/[id]/editar`).
 */
export default async function Page() {
  await requireRole("lojista");
  const { stores, current: store } = await getCurrentStore();
  if (!store) redirect(ONBOARDING_ROUTE);

  const [media, opportunities, addressPublic] = await Promise.all([
    getStoresMedia([store.id]), getStoreOpportunities(store.id, store.name), createClient().then(hasGeoSupport),
  ]);
  const commercialAddress = store.private?.street
    ? formatCommercialAddress({ ...store.private, neighborhood: store.neighborhood, city: store.city, state: store.state })
    : "";
  const m = media.get(store.id);
  const photos = (m?.photos ?? []).flatMap((p) => (p.url ? [{ id: p.id, url: p.url }] : []));
  const access = storeAccess(store);
  const visible = store.paid;
  const open = opportunities.filter((o) => o.status === "aberta").length;
  const editHref = `/lojista/lojas/${store.id}/editar`;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Meu estabelecimento"
        description="Dados permanentes da loja. Eles continuam no perfil mesmo sem oportunidade aberta."
        action={<ButtonLink href={editHref}><Pencil className="size-4" aria-hidden /> Editar dados e mídia</ButtonLink>}
      />

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_24rem]">
        <div className="flex min-w-0 flex-col gap-6">
          {/* Identidade */}
          <section aria-labelledby="identidade" className="rounded-card border border-line bg-white p-5 shadow-card sm:p-6">
            <div className="flex flex-wrap items-start gap-4">
              <span className="relative grid size-20 shrink-0 place-items-center overflow-hidden rounded-2xl bg-ink text-white">
                {m?.logoUrl ? <Image src={m.logoUrl} alt={`Logo de ${store.name}`} fill unoptimized sizes="80px" className="object-cover" /> : <Store className="size-8" aria-hidden />}
              </span>
              <div className="min-w-0 flex-1">
                <h2 id="identidade" className="break-words text-xl font-bold">{store.name}</h2>
                <div className="mt-2 flex flex-wrap gap-2">
                  {visible
                    ? <Badge tone="success"><Eye className="size-3" aria-hidden /> Visível para motoboys</Badge>
                    : <Badge><EyeOff className="size-3" aria-hidden /> Oculta para motoboys</Badge>}
                  <Badge tone={access.kind === "assinatura" ? "success" : access.kind === "demonstracao" || access.kind === "teste_gratuito" ? "brand" : "neutral"}>{access.label}</Badge>
                </div>
                {store.description
                  ? <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-ink/80">{store.description}</p>
                  : <p className="mt-3 text-sm text-muted">Sem descrição. Conte em poucas linhas o que a loja faz e como é o trabalho de entrega.</p>}
              </div>
            </div>
            {!m?.logoUrl && (
              <p className="mt-4 rounded-control bg-ice p-3 text-sm text-ink/75">Sem logotipo. <Link href={editHref} className="font-semibold text-brand hover:text-brand-700">Enviar logotipo</Link></p>
            )}
          </section>

          {/* Procura */}
          <section aria-labelledby="procura" className="rounded-card border border-line bg-white p-5 shadow-card sm:p-6">
            <h2 id="procura" className="mb-1 font-bold">Status de procura</h2>
            <p className="mb-4 text-sm text-muted">Independe de ter oportunidade aberta: avisa a região se a loja está contratando.</p>
            <SearchingStatus storeId={store.id} isSearching={store.is_searching} visible={visible} />
          </section>

          {/* Região */}
          <section aria-labelledby="regiao" className="rounded-card border border-line bg-white p-5 shadow-card sm:p-6">
            <div className="mb-4 flex items-center justify-between gap-3">
              <h2 id="regiao" className="font-bold">Cidade, bairro e região</h2>
              <Link href="/lojista/regiao" className="inline-flex items-center gap-1 text-sm font-semibold text-brand hover:text-brand-700">Mapa e região <ArrowRight className="size-4" aria-hidden /></Link>
            </div>
            <StoreLocationMedia storeName={store.name} neighborhood={store.neighborhood} city={store.city} state={store.state} />
            <p className="mt-3 text-xs text-muted">
              {addressPublic
                ? "Na busca e no mapa, motoboys veem só o bairro e a cidade (posição aproximada). O endereço comercial aparece apenas no detalhe das oportunidades abertas da loja."
                : "Motoboys veem só o bairro e a cidade. O endereço exato não é publicado."}
            </p>
          </section>

          {/* Contatos profissionais */}
          <section aria-labelledby="contatos" className="rounded-card border border-line bg-white p-5 shadow-card sm:p-6">
            <h2 id="contatos" className="mb-1 font-bold">Contatos profissionais</h2>
            <p className="mb-4 text-sm text-muted">Só os canais marcados como publicados podem ser solicitados por motoboys. Cada solicitação fica registrada.</p>
            <dl className="grid gap-3 sm:grid-cols-2">
              <ContactRow icon={MessageCircle} label="WhatsApp" value={store.private?.whatsapp ? formatPhone(store.private.whatsapp) : null} published={store.show_whatsapp} />
              <ContactRow icon={Phone} label="Telefone" value={store.private?.phone ? formatPhone(store.private.phone) : null} published={store.show_phone} />
              <div className="flex items-center gap-3 rounded-control bg-ice p-3 sm:col-span-2" data-endereco-comercial>
                <MapPin className="size-5 shrink-0 text-ink/50" aria-hidden />
                <div className="min-w-0">
                  <dt className="text-xs text-muted">Endereço comercial {addressPublic ? "(visível no detalhe das oportunidades abertas)" : "(privado)"}</dt>
                  <dd className="break-words font-medium">{commercialAddress || "Não informado"}</dd>
                </div>
              </div>
              <div className="flex items-center gap-3 rounded-control bg-ice p-3 sm:col-span-2">
                <Building2 className="size-5 shrink-0 text-ink/50" aria-hidden />
                <div className="min-w-0">
                  <dt className="text-xs text-muted">CNPJ (privado, opcional)</dt>
                  <dd className="truncate font-medium">{store.private?.cnpj ? formatCnpj(store.private.cnpj) : "Não informado"}</dd>
                </div>
              </div>
            </dl>
          </section>

          {/* Fotos */}
          <section aria-labelledby="fotos" className="rounded-card border border-line bg-white p-5 shadow-card sm:p-6">
            <div className="mb-4 flex items-center justify-between gap-3">
              <h2 id="fotos" className="font-bold">Fotos <span className="font-normal text-muted">({m?.photos.length ?? 0} de {MAX_STORE_PHOTOS})</span></h2>
              <Link href={editHref} className="inline-flex items-center gap-1 text-sm font-semibold text-brand hover:text-brand-700"><Images className="size-4" aria-hidden /> Gerenciar fotos</Link>
            </div>
            {photos.length === 0 ? (
              <p className="rounded-control bg-ice p-4 text-sm text-muted">Nenhuma foto. Fotos da fachada ajudam o motoboy a encontrar a loja.</p>
            ) : (
              <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
                {photos.slice(0, 8).map((p) => (
                  <li key={p.id} className="relative aspect-[4/3] overflow-hidden rounded-xl bg-ice">
                    <Image src={p.url} alt={`Foto de ${store.name}`} fill unoptimized sizes="(max-width: 640px) 50vw, 200px" className="object-cover" />
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Oportunidades vinculadas (separadas dos dados permanentes) */}
          <section aria-labelledby="vinculadas" className="flex flex-col gap-3 rounded-card border border-dashed border-ink/20 bg-white p-5 sm:flex-row sm:items-center sm:p-6">
            <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand"><Briefcase className="size-5" aria-hidden /></span>
            <div className="min-w-0 flex-1">
              <h2 id="vinculadas" className="font-bold">Oportunidades vinculadas</h2>
              <p className="text-sm text-muted">{open} aberta(s) de {opportunities.length} publicada(s). Elas são gerenciadas à parte e não alteram o perfil da loja.</p>
            </div>
            <ButtonLink href="/lojista/oportunidades" variant="outline" size="sm" className="shrink-0">Minhas oportunidades</ButtonLink>
          </section>
        </div>

        {/* Prévia pública */}
        <aside aria-labelledby="previa" className="flex flex-col gap-3 xl:sticky xl:top-24">
          <div>
            <h2 id="previa" className="font-bold">Prévia do perfil público</h2>
            <p className="text-sm text-muted">É o cartão que motoboys veem na busca de lojas.</p>
          </div>
          <div className={visible ? "" : "opacity-60"}>
            <PublicStoreCard store={store} logoUrl={m?.logoUrl} photoUrls={photos} />
          </div>
          {!visible && (
            <p className="rounded-control border border-brand/30 bg-brand-50 p-3 text-sm text-ink/80">
              Hoje este cartão <strong>não aparece</strong> para motoboys: a loja só fica visível com assinatura ativa.{" "}
              <Link href="/lojista/assinatura" className="font-semibold text-brand hover:text-brand-700">Planos e assinatura</Link>
            </p>
          )}
          {stores.length > 1 && (
            <Link href="/lojista/lojas" className="inline-flex items-center gap-1 text-sm font-semibold text-brand hover:text-brand-700">Outras lojas da conta ({stores.length - 1}) <ArrowRight className="size-4" aria-hidden /></Link>
          )}
          {stores.length === 1 && (
            <Link href="/lojista/lojas" className="text-sm font-medium text-muted hover:text-ink">Gerenciar lojas da conta</Link>
          )}
        </aside>
      </div>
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
