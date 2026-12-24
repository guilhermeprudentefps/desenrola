import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { redirect } from "next/navigation";
import {
  ArrowRight, Briefcase, CircleAlert, CreditCard, History, ImagePlus, Lock, MapPin, Megaphone, Search, Store, Users,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { getCurrentStore } from "@/features/account/queries";
import { RecentContacts } from "@/features/contacts/contact-history";
import { signCourierPhotos } from "@/features/courier/queries";
import { getInterestCountsByOpportunity, getStoreQueue } from "@/features/interests/queries";
import { storeAccess } from "@/features/lojista/access-status";
import { SearchingStatus } from "@/features/lojista/searching-status";
import { modalityLabels } from "@/features/opportunities/model";
import { getStoreOpportunities } from "@/features/opportunities/queries";
import { InstallAppCard } from "@/features/pwa/install-app";
import { getStoresMedia } from "@/features/stores/media-queries";
import { requireRole } from "@/lib/auth/dal";
import { ONBOARDING_ROUTE } from "@/lib/auth/routes";
import { cn } from "@/lib/utils/cn";
import { formatRelativeTime } from "@/lib/utils/text";

export const metadata: Metadata = { title: "Início — Lojista" };

export default async function Page() {
  const { profile } = await requireRole("lojista");
  const { stores, current: store } = await getCurrentStore();
  if (!store) redirect(ONBOARDING_ROUTE);

  const paid = store.paid;
  const access = storeAccess(store);
  const [opportunities, media, queue, interestedBy] = await Promise.all([
    getStoreOpportunities(store.id, store.name),
    getStoresMedia([store.id]),
    paid ? getStoreQueue(store.id) : Promise.resolve([]),
    paid ? getInterestCountsByOpportunity(store.id) : Promise.resolve({} as Record<string, number>),
  ]);
  const open = opportunities.filter((o) => o.status === "aberta");
  const finished = opportunities.length - open.length;
  const storeMedia = media.get(store.id);
  const logoUrl = storeMedia?.logoUrl ?? null;
  const photoCount = storeMedia?.photos.length ?? 0;
  const latest = [...queue].reverse().filter((q) => q.card).slice(0, 4);
  const photos = await signCourierPhotos(latest.map((q) => q.card?.photo_path));
  const firstName = profile.fullName.split(" ")[0];

  // Avisos derivados do estado real da loja (nada fictício).
  const notices: { tone: "warning" | "info"; title: string; text: string; href: string; cta: string }[] = [];
  if (access.kind === "sem_assinatura") notices.push({ tone: "warning", title: "Loja oculta para motoboys", text: "Sem assinatura ativa, a loja não aparece nas buscas, não publica oportunidades e não recebe interessados. Encerrar oportunidades continua permitido.", href: "/lojista/assinatura", cta: "Ver planos" });
  if (access.kind === "nao_confirmado") notices.push({ tone: "warning", title: access.label, text: access.detail, href: "/lojista/assinatura", cta: "Ver assinatura" });
  if (access.kind === "teste_gratuito") notices.push({ tone: "info", title: `${access.label} até ${access.until}`, text: access.detail, href: "/lojista/assinatura", cta: "Ver planos" });
  if (access.kind === "demonstracao") notices.push({ tone: "info", title: "Loja de demonstração", text: access.detail, href: "/lojista/assinatura", cta: "Ver detalhes" });
  if (!logoUrl || photoCount === 0) notices.push({ tone: "info", title: "Complete o perfil da loja", text: `${!logoUrl ? "Falta o logotipo" : "Faltam fotos"}. Logo e fotos ajudam o motoboy a reconhecer o estabelecimento.`, href: "/lojista/estabelecimento", cta: "Meu estabelecimento" });
  if (paid && store.is_searching && open.length === 0) notices.push({ tone: "info", title: "Procurando, mas sem oportunidade aberta", text: "Sua loja avisa que está procurando motoboys. Publicar uma oportunidade com turno e remuneração atrai interessados.", href: "/lojista/oportunidades/nova", cta: "Criar oportunidade" });

  const kpis = [
    { label: "Oportunidades abertas", value: String(open.length), hint: !open.length ? "nenhuma no momento" : paid ? "visíveis na região" : "ocultas: loja sem assinatura", icon: Briefcase, href: "/lojista/oportunidades" },
    { label: "Interessados na fila", value: paid ? String(queue.length) : "—", hint: paid ? "fila da loja, sem prioridade" : "requer assinatura", icon: Users, href: "/lojista/interessados" },
    { label: "Encerradas ou expiradas", value: String(finished), hint: "histórico da loja", icon: History, href: "/lojista/oportunidades" },
    { label: "Lojas na conta", value: String(stores.length), hint: `${stores.filter((s) => s.paid).length} com acesso pago`, icon: Store, href: "/lojista/lojas" },
  ];

  return (
    <div className="flex flex-col gap-6">
      {/* Cabeçalho do estabelecimento */}
      <section className="flex flex-col gap-5 rounded-card border border-line bg-white p-5 shadow-card sm:p-6 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex min-w-0 items-center gap-4">
          <span className="relative grid size-16 shrink-0 place-items-center overflow-hidden rounded-2xl bg-ink text-white">
            {logoUrl ? <Image src={logoUrl} alt={`Logo de ${store.name}`} fill unoptimized sizes="64px" className="object-cover" /> : <Store className="size-7" aria-hidden />}
          </span>
          <div className="min-w-0">
            <p className="text-sm text-muted">Olá, {firstName}. Este é o painel de</p>
            <h1 className="break-words text-2xl font-extrabold tracking-tight sm:text-3xl">{store.name}</h1>
            <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted">
              <span className="inline-flex items-center gap-1"><MapPin className="size-4" aria-hidden /> {store.neighborhood}, {store.city}/{store.state}</span>
              <AccessBadge kind={access.kind} label={access.label} />
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {paid ? (
            <>
              <ButtonLink href="/lojista/oportunidades/nova"><Megaphone className="size-4" aria-hidden /> Criar oportunidade</ButtonLink>
              <ButtonLink href="/lojista/motoboys" variant="secondary"><Search className="size-4" aria-hidden /> Buscar motoboys</ButtonLink>
            </>
          ) : (
            <>
              <ButtonLink href="/lojista/assinatura"><CreditCard className="size-4" aria-hidden /> Planos e assinatura</ButtonLink>
              <ButtonLink href="/lojista/estabelecimento" variant="secondary"><Store className="size-4" aria-hidden /> Meu estabelecimento</ButtonLink>
            </>
          )}
        </div>
      </section>

      {notices.length > 0 && (
        <section aria-labelledby="avisos" className="flex flex-col gap-2">
          <h2 id="avisos" className="sr-only">Avisos importantes</h2>
          {notices.map((n) => (
            <div key={n.title} className={cn("flex flex-col gap-3 rounded-card border p-4 sm:flex-row sm:items-center", n.tone === "warning" ? "border-brand/30 bg-brand-50" : "border-line bg-white")}>
              <span className={cn("grid size-9 shrink-0 place-items-center rounded-xl", n.tone === "warning" ? "bg-brand text-white" : "bg-ink/6 text-ink")}>
                {n.tone === "warning" ? <CircleAlert className="size-5" aria-hidden /> : <ImagePlus className="size-5" aria-hidden />}
              </span>
              <div className="min-w-0 flex-1 text-sm">
                <p className="font-semibold">{n.title}</p>
                <p className="text-ink/75">{n.text}</p>
              </div>
              <ButtonLink href={n.href} size="sm" variant={n.tone === "warning" ? "primary" : "outline"} className="shrink-0">{n.cta}</ButtonLink>
            </div>
          ))}
        </section>
      )}

      {/* Operação: procura + assinatura */}
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <section aria-labelledby="procura" className="flex flex-col gap-4 rounded-card bg-ink p-5 text-white shadow-card sm:p-6">
          <div>
            <h2 id="procura" className="text-lg font-bold">Procura por motoboys</h2>
            <p className="text-sm text-white/65">Diga à região se a loja está contratando agora.</p>
          </div>
          <SearchingStatus storeId={store.id} isSearching={store.is_searching} visible={paid} tone="dark" />
        </section>
        <section aria-labelledby="assinatura-resumo" className="flex flex-col gap-3 rounded-card border border-line bg-white p-5 shadow-card sm:p-6">
          <div className="flex items-start justify-between gap-3">
            <h2 id="assinatura-resumo" className="text-lg font-bold">Assinatura</h2>
            <AccessBadge kind={access.kind} label={access.label} />
          </div>
          <p className="text-sm text-ink/75">{access.detail}</p>
          <p className="text-xs text-muted">Planos: mensal R$ 59,99 ou anual R$ 480,00, com as mesmas funcionalidades.</p>
          <Link href="/lojista/assinatura" className="mt-auto inline-flex items-center gap-1 text-sm font-semibold text-brand hover:text-brand-700">Planos e assinatura <ArrowRight className="size-4" aria-hidden /></Link>
        </section>
      </div>

      {/* Indicadores */}
      <section aria-label="Indicadores" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {kpis.map((k) => (
          <Link key={k.label} href={k.href} className="group flex flex-col gap-2 rounded-card border border-line bg-white p-4 shadow-card transition-colors hover:border-brand/40">
            <span className="flex items-center justify-between gap-2 text-xs font-medium text-muted">
              {k.label}
              <k.icon className="size-4 shrink-0 text-ink/40 group-hover:text-brand" aria-hidden />
            </span>
            <span className="text-3xl font-extrabold tracking-tight tabular-nums">{k.value}</span>
            <span className="text-xs text-muted">{k.hint}</span>
          </Link>
        ))}
      </section>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="flex min-w-0 flex-col gap-6">
          {/* Oportunidades abertas */}
          <section aria-labelledby="abertas" className="rounded-card border border-line bg-white shadow-card">
            <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
              <h2 id="abertas" className="font-bold">Oportunidades abertas</h2>
              <Link href="/lojista/oportunidades" className="inline-flex items-center gap-1 text-sm font-semibold text-brand hover:text-brand-700">Gerenciar <ArrowRight className="size-4" aria-hidden /></Link>
            </div>
            {open.length === 0 ? (
              <div className="flex flex-col items-start gap-3 p-5 text-sm text-muted">
                <p>Nenhuma oportunidade aberta nesta loja.</p>
                {paid && <ButtonLink href="/lojista/oportunidades/nova" size="sm" variant="outline"><Megaphone className="size-4" aria-hidden /> Criar oportunidade</ButtonLink>}
              </div>
            ) : (
              <ul className="divide-y divide-line">
                {open.slice(0, 5).map((o) => (
                  <li key={o.id}>
                    <Link href={`/lojista/oportunidades/${o.id}`} className="flex items-center gap-3 px-5 py-3.5 transition-colors hover:bg-ice">
                      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand"><Briefcase className="size-5" aria-hidden /></span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-semibold">{o.shift}</span>
                        <span className="block truncate text-xs text-muted">{modalityLabels[o.modality]} · {o.remuneration} · {o.publishedLabel}</span>
                      </span>
                      {paid && (
                        <span className="shrink-0 text-right">
                          <span className="block text-lg font-bold tabular-nums">{interestedBy[o.id] ?? 0}</span>
                          <span className="block text-[0.7rem] text-muted">interessados</span>
                        </span>
                      )}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Últimos interessados */}
          <section aria-labelledby="interessados" className="rounded-card border border-line bg-white shadow-card">
            <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
              <h2 id="interessados" className="font-bold">Últimos interessados</h2>
              {paid && <Link href="/lojista/interessados" className="inline-flex items-center gap-1 text-sm font-semibold text-brand hover:text-brand-700">Ver fila <ArrowRight className="size-4" aria-hidden /></Link>}
            </div>
            {!paid ? (
              <p className="flex items-center gap-2 p-5 text-sm text-muted"><Lock className="size-4" aria-hidden /> A fila de interessados fica disponível com assinatura ativa.</p>
            ) : latest.length === 0 ? (
              <p className="p-5 text-sm text-muted">Ninguém na fila ainda. Motoboys entram ao demonstrar interesse nas suas oportunidades.</p>
            ) : (
              <ul className="divide-y divide-line">
                {latest.map((q) => {
                  const c = q.card!;
                  const photo = c.photo_path ? photos.get(c.photo_path) : null;
                  return (
                    <li key={q.id}>
                      <Link href={`/lojista/motoboys/${c.user_id}?origem=fila`} className="flex items-center gap-3 px-5 py-3 transition-colors hover:bg-ice">
                        <span className="relative grid size-10 shrink-0 place-items-center overflow-hidden rounded-full bg-ice text-sm font-bold text-ink/60">
                          {photo ? <Image src={photo} alt="" fill unoptimized sizes="40px" className="object-cover" /> : c.display_name.slice(0, 1).toUpperCase()}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-semibold">{c.display_name}</span>
                          <span className="block truncate text-xs text-muted">{c.neighborhood}, {c.city} · entrou {formatRelativeTime(q.created_at)}</span>
                        </span>
                        <Badge tone={c.is_available ? "success" : "neutral"}>{c.is_available ? "Disponível" : "Indisponível"}</Badge>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>

        <div className="flex flex-col gap-6">
          <section aria-labelledby="contatos-recentes" className="flex flex-col gap-3 rounded-card border border-line bg-white p-5 shadow-card">
            <div className="flex items-center justify-between gap-2">
              <h2 id="contatos-recentes" className="font-bold">Últimos contatos</h2>
              <Link href="/lojista/contatos" className="text-sm font-semibold text-brand hover:text-brand-700">Ver histórico</Link>
            </div>
            <RecentContacts storeId={store.id} />
            <p className="text-xs text-muted">Pedidos de contato feitos neste aparelho. Contato iniciado não significa contratação.</p>
          </section>
          <nav aria-label="Atalhos" className="grid grid-cols-2 gap-2 rounded-card border border-line bg-white p-3 shadow-card">
            {[
              { href: "/lojista/estabelecimento", label: "Meu estabelecimento", icon: Store },
              { href: "/lojista/regiao", label: "Mapa e região", icon: MapPin },
              { href: "/lojista/interessados", label: "Interessados", icon: Users },
              { href: "/lojista/contatos", label: "Histórico", icon: History },
            ].map((a) => (
              <Link key={a.href} href={a.href} className="flex flex-col gap-2 rounded-xl p-3 text-sm font-semibold transition-colors hover:bg-ice">
                <a.icon className="size-5 text-brand" aria-hidden />
                {a.label}
              </Link>
            ))}
          </nav>
          <InstallAppCard />
        </div>
      </div>
    </div>
  );
}

function AccessBadge({ kind, label }: { kind: ReturnType<typeof storeAccess>["kind"]; label: string }) {
  const tone = kind === "assinatura" ? "success" : kind === "demonstracao" || kind === "teste_gratuito" ? "brand" : "neutral";
  return <Badge tone={tone}>{kind === "assinatura" && <CreditCard className="size-3" aria-hidden />}{label}</Badge>;
}
