import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import Image from "next/image";
import { ArrowRight, Briefcase, CreditCard, History, Lock, MapPin, Megaphone, Radar, Search, Store, Users, type LucideIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Stat } from "@/components/ui/stat";
import { getCurrentStore, getStoreStats } from "@/features/account/queries";
import { OpportunityCard } from "@/features/opportunities/opportunity-card";
import { getStoreOpportunities } from "@/features/opportunities/queries";
import { RecentContacts } from "@/features/contacts/contact-history";
import { signCourierPhotos } from "@/features/courier/queries";
import { CourierCard } from "@/features/couriers/courier-card";
import { getStoreQueue } from "@/features/interests/queries";
import { InstallAppCard } from "@/features/pwa/install-app";
import { getStoresMedia } from "@/features/stores/media-queries";
import { requireRole } from "@/lib/auth/dal";
import { cn } from "@/lib/utils/cn";
import { ONBOARDING_ROUTE } from "@/lib/auth/routes";

export const metadata: Metadata = { title: "Início — Lojista" };

export default async function Page() {
  const { profile } = await requireRole("lojista");
  const { stores, current: store } = await getCurrentStore();
  if (!store) redirect(ONBOARDING_ROUTE);

  const paid = store.paid;
  const [stats, opportunities, media, queue] = await Promise.all([
    getStoreStats([store.id]),
    getStoreOpportunities(store.id, store.name),
    getStoresMedia([store.id]),
    paid ? getStoreQueue(store.id) : Promise.resolve([]),
  ]);
  const st = stats.get(store.id) ?? { open: 0, interested: 0 };
  const logoUrl = media.get(store.id)?.logoUrl ?? null;
  const latest = [...queue].reverse().filter((q) => q.card).slice(0, 3);
  const photos = await signCourierPhotos(latest.map((q) => q.card?.photo_path));
  const periodEnd = store.periodEnd ? new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeZone: "America/Sao_Paulo" }).format(new Date(store.periodEnd)) : null;
  const shortcuts: { href: string; label: string; hint: string; icon: LucideIcon; locked?: boolean }[] = [
    { href: "/lojista/oportunidades/nova", label: "Publicar oportunidade", hint: "Com a remuneração clara", icon: Megaphone, locked: !paid },
    { href: "/lojista/motoboys", label: "Buscar motoboys", hint: "Por cidade e bairro", icon: Search, locked: !paid },
    { href: "/lojista/interessados", label: "Interessados", hint: paid ? `${st.interested} na fila` : "Fila da loja", icon: Users, locked: !paid },
    { href: "/lojista/contatos", label: "Contatos", hint: "Histórico", icon: History },
    { href: "/lojista/lojas", label: "Lojas", hint: `${stores.length} na conta`, icon: Store },
    { href: "/lojista/assinatura", label: "Assinatura", hint: paid ? `Até ${periodEnd ?? "—"}` : "Sem plano ativo", icon: CreditCard },
  ];
  const ghost = "text-white ring-1 ring-white/20 hover:bg-white/10";

  return (
    <div className="flex flex-col gap-8">
      <section className="relative isolate overflow-hidden rounded-panel bg-ink p-6 text-white sm:p-8">
        <div aria-hidden className="absolute -right-24 -top-24 -z-10 size-80 rounded-full bg-brand/30 blur-3xl" />
        <div aria-hidden className="absolute inset-y-0 right-0 -z-10 hidden w-1/2 opacity-[0.06] sm:block [background:repeating-linear-gradient(-12deg,transparent_0_18px,white_18px_20px)]" />
        <p className="text-sm text-white/60">Olá, {profile.fullName.split(" ")[0]}</p>
        <div className="mt-1 flex flex-wrap items-center gap-3">
          {logoUrl && <span className="relative size-12 shrink-0 overflow-hidden rounded-xl ring-2 ring-white/20"><Image src={logoUrl} alt="" fill unoptimized sizes="48px" className="object-cover" /></span>}
          <h1 className="break-words text-3xl font-extrabold tracking-tight sm:text-4xl">{store.name}</h1>
          {paid ? <Badge tone="success"><CreditCard className="size-3" aria-hidden /> Assinatura ativa</Badge> : <Badge className="bg-white/10 text-white">Sem assinatura</Badge>}
        </div>
        <p className="mt-2 flex items-center gap-1.5 text-sm text-white/65"><MapPin className="size-4" aria-hidden /> {store.neighborhood}, {store.city}/{store.state}</p>
        <div className="mt-6 flex flex-wrap gap-3">
          {paid ? (
            <>
              <ButtonLink href="/lojista/oportunidades/nova"><Megaphone className="size-4" aria-hidden /> Publicar oportunidade</ButtonLink>
              <ButtonLink href="/lojista/motoboys" variant="ghost" className={ghost}><Search className="size-4" aria-hidden /> Buscar motoboys</ButtonLink>
            </>
          ) : (
            <>
              <ButtonLink href="/lojista/assinatura">Ver assinatura</ButtonLink>
              <ButtonLink href="/lojista/lojas" variant="ghost" className={ghost}><Store className="size-4" aria-hidden /> Trocar de loja</ButtonLink>
            </>
          )}
        </div>
      </section>

      {!paid && (
        <p className="rounded-2xl border border-brand/25 bg-brand-50 p-4 text-sm text-ink/80">
          <strong className="text-ink">Esta loja está oculta para motoboys.</strong> Sem assinatura ativa ela não aparece nas buscas, não publica oportunidades e não recebe interessados. Encerrar oportunidades continua permitido. O checkout está indisponível no momento; nenhuma cobrança é feita pelo aplicativo.
        </p>
      )}

      <InstallAppCard />

      <nav aria-label="Atalhos" className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {shortcuts.map((a) => (
          <Link
            key={a.href}
            href={a.locked ? "/lojista/assinatura" : a.href}
            className={cn("flex flex-col gap-2 rounded-card border bg-white p-4 shadow-card transition-colors hover:border-brand/50", a.locked ? "border-dashed border-ink/20" : "border-line")}
          >
            <span className={cn("grid size-10 place-items-center rounded-xl", a.locked ? "bg-ink/6 text-muted" : "bg-brand-50 text-brand")}>
              {a.locked ? <Lock className="size-5" aria-hidden /> : <a.icon className="size-5" aria-hidden />}
            </span>
            <span className="text-sm font-semibold leading-tight">{a.label}</span>
            <span className="text-xs text-muted">{a.locked ? "Requer assinatura" : a.hint}</span>
          </Link>
        ))}
      </nav>

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <Stat tone="brand" icon={Briefcase} value={st.open} label="Oportunidades abertas" hint="nesta loja" />
        <Stat icon={Users} value={paid ? st.interested : "—"} label="Na fila de interesse" hint={paid ? "motoboys interessados" : "requer assinatura"} />
        <Stat icon={Radar} value={store.is_searching ? "Sim" : "Não"} label="Buscando motoboys" hint="aviso da loja" />
        <Stat icon={Store} value={stores.length} label="Lojas na conta" hint={`${stores.filter((s) => s.paid).length} com assinatura`} />
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
        <section aria-labelledby="fila" className="min-w-0">
          <div className="mb-4 flex items-center justify-between gap-3">
            <h2 id="fila" className="text-lg font-bold">Últimos interessados</h2>
            {paid && <Link href="/lojista/interessados" className="inline-flex items-center gap-1 text-sm font-semibold text-brand hover:text-brand-700">Ver fila <ArrowRight className="size-4" aria-hidden /></Link>}
          </div>
          {!paid ? (
            <p className="rounded-card border border-dashed border-ink/20 bg-white p-6 text-sm text-muted">A fila de interessados fica disponível com assinatura ativa.</p>
          ) : latest.length === 0 ? (
            <p className="rounded-card border border-line bg-white p-6 text-sm text-muted">Ninguém na fila ainda. Publique uma oportunidade para atrair interessados.</p>
          ) : (
            <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {latest.map((q) => (
                <li key={q.id}>
                  <CourierCard courier={q.card!} photoUrl={q.card!.photo_path ? photos.get(q.card!.photo_path) : null} href={`/lojista/motoboys/${q.card!.user_id}?origem=fila`} />
                </li>
              ))}
            </ul>
          )}
        </section>
        <section aria-labelledby="contatos-recentes" className="flex h-fit flex-col gap-3 rounded-card border border-line bg-white p-5 shadow-card">
          <div className="flex items-center justify-between gap-2">
            <h2 id="contatos-recentes" className="font-bold">Contatos recentes</h2>
            <Link href="/lojista/contatos" className="text-sm font-semibold text-brand hover:text-brand-700">Ver todos</Link>
          </div>
          <RecentContacts storeId={store.id} />
          <p className="text-xs text-muted">Lista deste aparelho.</p>
        </section>
      </div>

      <section aria-labelledby="ultimas">
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 id="ultimas" className="text-lg font-bold">Oportunidades da loja</h2>
          <Link href="/lojista/oportunidades" className="inline-flex items-center gap-1 text-sm font-semibold text-brand hover:text-brand-700">
            Gerenciar <ArrowRight className="size-4" aria-hidden />
          </Link>
        </div>
        {opportunities.length === 0 ? (
          <p className="rounded-card border border-line bg-white p-6 text-sm text-muted">Nenhuma oportunidade publicada por esta loja ainda.</p>
        ) : (
          <ul className="grid gap-4 md:grid-cols-2">
            {opportunities.slice(0, 2).map((o) => (
              <li key={o.id} className="flex"><div className="flex w-full flex-col"><OpportunityCard opportunity={o} showStore={false} /></div></li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
