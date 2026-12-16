"use client";

import Link from "next/link";
import {
  ArrowRight, Briefcase, CircleAlert, CreditCard, History, ImagePlus, Lock, MapPin, Megaphone, Search, Store, Users,
} from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { modalityLabels } from "@/features/opportunities/model";
import { cn } from "@/lib/utils/cn";
import { useLojistaDemo } from "../lojista-demo-context";
import { SearchingToggle } from "../searching-toggle";
import { demoAccess } from "./demo-access";
import { demoHref } from "./demo-shell-parts";

/** Início da demonstração: mesmo layout do painel real, com dados fictícios em memória. */
export function DemoHome() {
  const { stores, currentStore: store, opportunities, hasPaidAccess, setSearching, queue, contacts } = useLojistaDemo();
  const paid = hasPaidAccess(store.id);
  const access = demoAccess(store);
  const mine = opportunities.filter((o) => o.storeId === store.id);
  const open = mine.filter((o) => o.status === "aberta");
  const finished = mine.length - open.length;
  const interestedBy = (id: string) => queue.filter((q) => q.sourceOpportunityId === id).length;

  const notices: { tone: "warning" | "info"; title: string; text: string; href: string; cta: string }[] = [];
  if (!paid) notices.push({ tone: "warning", title: "Loja oculta para motoboys", text: "Sem assinatura ativa, a loja não aparece nas buscas, não publica oportunidades e não recebe interessados. Encerrar oportunidades continua permitido.", href: demoHref("/assinatura"), cta: "Ver planos" });
  notices.push({ tone: "info", title: "Complete o perfil da loja", text: "Falta o logotipo. Logo e fotos ajudam o motoboy a reconhecer o estabelecimento.", href: demoHref("/estabelecimento"), cta: "Meu estabelecimento" });
  if (paid && store.isSearching && open.length === 0) notices.push({ tone: "info", title: "Procurando, mas sem oportunidade aberta", text: "Sua loja avisa que está procurando motoboys. Publicar uma oportunidade com turno e remuneração atrai interessados.", href: demoHref("/oportunidades/nova"), cta: "Criar oportunidade" });

  const kpis = [
    { label: "Oportunidades abertas", value: String(open.length), hint: !open.length ? "nenhuma no momento" : paid ? "visíveis na região" : "ocultas: loja sem assinatura", icon: Briefcase, href: demoHref("/oportunidades") },
    { label: "Interessados na fila", value: paid ? String(queue.length) : "—", hint: paid ? "fila da loja, sem prioridade" : "requer assinatura", icon: Users, href: demoHref("/interessados") },
    { label: "Encerradas ou expiradas", value: String(finished), hint: "histórico da loja", icon: History, href: demoHref("/oportunidades") },
    { label: "Lojas na conta", value: String(stores.length), hint: `${stores.filter((s) => hasPaidAccess(s.id)).length} com acesso pago`, icon: Store, href: demoHref("/lojas") },
  ];

  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-col gap-5 rounded-card border border-line bg-white p-5 shadow-card sm:p-6 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex min-w-0 items-center gap-4">
          <span className="grid size-16 shrink-0 place-items-center rounded-2xl bg-ink text-white"><Store className="size-7" aria-hidden /></span>
          <div className="min-w-0">
            <p className="text-sm text-muted">Olá, Mariana. Este é o painel de</p>
            <h1 className="break-words text-2xl font-extrabold tracking-tight sm:text-3xl">{store.name}</h1>
            <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted">
              <span className="inline-flex items-center gap-1"><MapPin className="size-4" aria-hidden /> {store.neighborhood}, {store.city}/{store.state}</span>
              <Badge tone={paid ? "success" : "neutral"}>{paid && <CreditCard className="size-3" aria-hidden />}{access.label}</Badge>
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {paid ? (
            <>
              <ButtonLink href={demoHref("/oportunidades/nova")}><Megaphone className="size-4" aria-hidden /> Criar oportunidade</ButtonLink>
              <ButtonLink href={demoHref("/motoboys")} variant="secondary"><Search className="size-4" aria-hidden /> Buscar motoboys</ButtonLink>
            </>
          ) : (
            <>
              <ButtonLink href={demoHref("/assinatura")}><CreditCard className="size-4" aria-hidden /> Planos e assinatura</ButtonLink>
              <ButtonLink href={demoHref("/estabelecimento")} variant="secondary"><Store className="size-4" aria-hidden /> Meu estabelecimento</ButtonLink>
            </>
          )}
        </div>
      </section>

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

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <section aria-labelledby="procura" className="flex flex-col gap-4 rounded-card bg-ink p-5 text-white shadow-card sm:p-6">
          <div>
            <h2 id="procura" className="text-lg font-bold">Procura por motoboys</h2>
            <p className="text-sm text-white/65">Diga à região se a loja está contratando agora.</p>
          </div>
          <SearchingToggle on={store.isSearching} onChoose={(v) => setSearching(store.id, v)} visible={paid} tone="dark" />
        </section>
        <section aria-labelledby="assinatura-resumo" className="flex flex-col gap-3 rounded-card border border-line bg-white p-5 shadow-card sm:p-6">
          <div className="flex items-start justify-between gap-3">
            <h2 id="assinatura-resumo" className="text-lg font-bold">Assinatura</h2>
            <Badge tone={paid ? "success" : "neutral"}>{access.label}</Badge>
          </div>
          <p className="text-sm text-ink/75">{access.detail}</p>
          <p className="text-xs text-muted">Planos: mensal R$ 59,99 ou anual R$ 480,00, com as mesmas funcionalidades.</p>
          <Link href={demoHref("/assinatura")} className="mt-auto inline-flex items-center gap-1 text-sm font-semibold text-brand hover:text-brand-700">Planos e assinatura <ArrowRight className="size-4" aria-hidden /></Link>
        </section>
      </div>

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
          <section aria-labelledby="abertas" className="rounded-card border border-line bg-white shadow-card">
            <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
              <h2 id="abertas" className="font-bold">Oportunidades abertas</h2>
              <Link href={demoHref("/oportunidades")} className="inline-flex items-center gap-1 text-sm font-semibold text-brand hover:text-brand-700">Gerenciar <ArrowRight className="size-4" aria-hidden /></Link>
            </div>
            {open.length === 0 ? (
              <div className="flex flex-col items-start gap-3 p-5 text-sm text-muted">
                <p>Nenhuma oportunidade aberta nesta loja.</p>
                {paid && <ButtonLink href={demoHref("/oportunidades/nova")} size="sm" variant="outline"><Megaphone className="size-4" aria-hidden /> Criar oportunidade</ButtonLink>}
              </div>
            ) : (
              <ul className="divide-y divide-line">
                {open.slice(0, 5).map((o) => (
                  <li key={o.id}>
                    <Link href={demoHref(`/oportunidades/editar?id=${o.id}`)} className="flex items-center gap-3 px-5 py-3.5 transition-colors hover:bg-ice">
                      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand"><Briefcase className="size-5" aria-hidden /></span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-semibold">{o.shift}</span>
                        <span className="block truncate text-xs text-muted">{modalityLabels[o.modality]} · {o.remuneration} · {o.publishedLabel}</span>
                      </span>
                      {paid && (
                        <span className="shrink-0 text-right">
                          <span className="block text-lg font-bold tabular-nums">{interestedBy(o.id)}</span>
                          <span className="block text-[0.7rem] text-muted">interessados</span>
                        </span>
                      )}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section aria-labelledby="interessados" className="rounded-card border border-line bg-white shadow-card">
            <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
              <h2 id="interessados" className="font-bold">Últimos interessados</h2>
              {paid && <Link href={demoHref("/interessados")} className="inline-flex items-center gap-1 text-sm font-semibold text-brand hover:text-brand-700">Ver fila <ArrowRight className="size-4" aria-hidden /></Link>}
            </div>
            {!paid ? (
              <p className="flex items-center gap-2 p-5 text-sm text-muted"><Lock className="size-4" aria-hidden /> A fila de interessados fica disponível com assinatura ativa.</p>
            ) : queue.length === 0 ? (
              <p className="p-5 text-sm text-muted">Ninguém na fila ainda. Motoboys entram ao demonstrar interesse nas suas oportunidades.</p>
            ) : (
              <ul className="divide-y divide-line">
                {queue.slice(0, 4).map((q) => (
                  <li key={q.id}>
                    <Link href={demoHref("/interessados")} className="flex items-center gap-3 px-5 py-3 transition-colors hover:bg-ice">
                      <Avatar name={q.courier.displayName} online={q.courier.isAvailable} size="sm" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-semibold">{q.courier.displayName}</span>
                        <span className="block truncate text-xs text-muted">{q.courier.neighborhood}, {q.courier.city} · entrou {q.enteredLabel}</span>
                      </span>
                      <Badge tone={q.courier.isAvailable ? "success" : "neutral"}>{q.courier.isAvailable ? "Disponível" : "Indisponível"}</Badge>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <div className="flex flex-col gap-6">
          <section aria-labelledby="contatos-recentes" className="flex flex-col gap-3 rounded-card border border-line bg-white p-5 shadow-card">
            <div className="flex items-center justify-between gap-2">
              <h2 id="contatos-recentes" className="font-bold">Últimos contatos</h2>
              <Link href={demoHref("/contatos")} className="text-sm font-semibold text-brand hover:text-brand-700">Ver histórico</Link>
            </div>
            {contacts.length === 0 ? (
              <p className="text-sm text-muted">Nenhum contato solicitado por esta loja.</p>
            ) : (
              <ul className="flex flex-col gap-2 text-sm">
                {contacts.slice(0, 3).map((c) => (
                  <li key={c.id} className="flex items-center justify-between gap-2">
                    <span className="truncate font-medium">{c.courier.displayName}</span>
                    <span className="shrink-0 text-xs text-muted">{c.channel === "whatsapp" ? "WhatsApp" : "Telefone"} · {c.whenLabel}</span>
                  </li>
                ))}
              </ul>
            )}
            <p className="text-xs text-muted">Contato iniciado não significa contratação.</p>
          </section>
          <nav aria-label="Atalhos" className="grid grid-cols-2 gap-2 rounded-card border border-line bg-white p-3 shadow-card">
            {[
              { href: demoHref("/estabelecimento"), label: "Meu estabelecimento", icon: Store },
              { href: demoHref("/regiao"), label: "Mapa e região", icon: MapPin },
              { href: demoHref("/interessados"), label: "Interessados", icon: Users },
              { href: demoHref("/contatos"), label: "Histórico", icon: History },
            ].map((a) => (
              <Link key={a.href} href={a.href} className="flex flex-col gap-2 rounded-xl p-3 text-sm font-semibold transition-colors hover:bg-ice">
                <a.icon className="size-5 text-brand" aria-hidden />
                {a.label}
              </Link>
            ))}
          </nav>
        </div>
      </div>
    </div>
  );
}
