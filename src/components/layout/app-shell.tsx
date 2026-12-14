"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useState, type ReactNode } from "react";
import { Ellipsis, FlaskConical, LogOut, X } from "lucide-react";
import { OfflineBanner } from "@/features/pwa/offline-banner";
import { SignOutButton } from "@/features/auth/sign-out-button";
import { Logo, LogoMark } from "@/components/shared/logo";
import { navigation, roleLabels, type NavItem, type Role } from "@/config/navigation";
import { cn } from "@/lib/utils/cn";

function isActive(pathname: string, href: string, root: string) {
  return href === root ? pathname === root : pathname === href || pathname.startsWith(`${href}/`);
}

/**
 * Item com estado "ativo" pela URL. usePathname fica isolado atrás de <Suspense> para que
 * rotas com parâmetros dinâmicos (ex.: /lojista/lojas/[id]) continuem com o shell pré-renderizado;
 * o fallback é o mesmo item, só sem o destaque.
 */
function ActiveNavEntry({ item, root, compact }: { item: NavItem; root: string; compact?: boolean }) {
  const pathname = usePathname();
  return <NavEntry item={item} compact={compact} active={isActive(pathname, item.href, root)} />;
}

function NavItemSlot({ item, root, compact }: { item: NavItem; root: string; compact?: boolean }) {
  return (
    <Suspense fallback={<NavEntry item={item} compact={compact} active={false} />}>
      <ActiveNavEntry item={item} root={root} compact={compact} />
    </Suspense>
  );
}

function NavEntry({ item, active, compact }: { item: NavItem; active: boolean; compact?: boolean }) {
  const Icon = item.icon;
  const classes = cn(
    "flex items-center rounded-xl font-medium transition-colors",
    compact ? "relative flex-1 flex-col gap-1 py-2 text-[0.7rem]" : "gap-3 px-3 py-2.5 text-sm",
    active
      ? compact ? "text-brand" : "bg-brand text-white shadow-brand"
      : compact ? "text-ice/70 hover:text-white" : "text-ice/75 hover:bg-white/8 hover:text-white",
  );
  const content = (
    <>
      {compact && active && <span aria-hidden className="absolute inset-x-6 top-0 h-0.5 rounded-full bg-brand" />}
      <Icon className={compact ? "size-5" : "size-[1.1rem]"} aria-hidden />
      <span>{item.label}</span>
      {!item.ready && !compact && <span className="ml-auto text-[0.65rem] uppercase tracking-wide text-ice/40">em breve</span>}
    </>
  );

  if (!item.ready) {
    return (
      <span aria-disabled="true" title="Em breve" className={cn(classes, "cursor-not-allowed opacity-45 hover:bg-transparent")}>
        {content}
      </span>
    );
  }
  return (
    <Link href={item.href} aria-current={active ? "page" : undefined} className={classes}>
      {content}
    </Link>
  );
}

/** Barra inferior: telas que não cabem nela ficam no painel "Mais" (antes só existiam no desktop). */
function MoreMenu({ items, root }: { items: NavItem[]; root: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      {open && (
        <div className="fixed inset-0 z-30 lg:hidden" onClick={() => setOpen(false)}>
          <div className="absolute inset-0 bg-ink/40" aria-hidden />
          <nav
            id="menu-mais"
            aria-label="Mais opções"
            onClick={(e) => { if ((e.target as HTMLElement).closest("a")) setOpen(false); else e.stopPropagation(); }}
            className="safe-bottom absolute inset-x-0 bottom-0 rounded-t-panel bg-ink px-3 pb-20 pt-3 text-white shadow-2xl"
          >
            <div className="mx-auto flex max-w-lg flex-col gap-1">
              <div className="mb-1 flex items-center justify-between px-3">
                <span className="text-sm font-semibold text-ice/70">Mais opções</span>
                <button type="button" onClick={() => setOpen(false)} className="grid size-9 place-items-center rounded-full text-ice/70 hover:bg-white/10 hover:text-white" aria-label="Fechar">
                  <X className="size-5" aria-hidden />
                </button>
              </div>
              {items.map((item) => <NavItemSlot key={item.href} item={item} root={root} />)}
            </div>
          </nav>
        </div>
      )}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-controls="menu-mais"
        className={cn("relative z-40 flex flex-1 flex-col items-center gap-1 rounded-xl py-2 text-[0.7rem] font-medium transition-colors", open ? "text-brand" : "text-ice/70 hover:text-white")}
      >
        <Ellipsis className="size-5" aria-hidden />
        <span>Mais</span>
      </button>
    </>
  );
}

type AppShellProps = {
  role: Role;
  children: ReactNode;
  /** Conteúdo contextual da barra superior (ex.: seletor de loja, disponibilidade). */
  topbar?: ReactNode;
  /** Identifica a área como demonstração (dados fictícios, sem login), servida em `/demo`. */
  demo?: { userName: string };
  /** Área real: cartão do usuário logado (lido no servidor, atrás de Suspense). */
  account?: ReactNode;
};

/** Na demonstração os links levam a `/demo/...`; na área real só itens `live` ficam ativos. */
function itemsFor(role: Role, demo: boolean): NavItem[] {
  return navigation[role].map((item) =>
    demo ? { ...item, href: `/demo${item.href}` } : { ...item, ready: Boolean(item.live) },
  );
}

/** Estrutura de área autenticada: sidebar (desktop) + barra inferior (mobile, motoboy/lojista). */
export function AppShell({ role, children, topbar, demo, account }: AppShellProps) {
  const items = itemsFor(role, Boolean(demo));
  const root = items[0].href;
  // Barra inferior só com telas disponíveis no modo atual.
  const mobileItems = items.filter((i) => i.mobile && i.ready);
  const moreItems = items.filter((i) => !i.mobile && i.ready);
  const hasBottomNav = mobileItems.length > 0;

  return (
    <div className="flex min-h-dvh flex-1">
      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col gap-8 overflow-y-auto bg-ink px-4 py-6 text-white lg:flex">
        <Link href={root} className="px-2" aria-label={`Desenrola — ${roleLabels[role]}`}>
          <Logo tone="light" />
        </Link>
        <nav aria-label="Navegação principal" className="flex flex-col gap-1">
          {items.map((item) => (
            <NavItemSlot key={item.href} item={item} root={root} />
          ))}
        </nav>
        <div className="mt-auto flex flex-col gap-3">
          {demo && (
            <div className="rounded-2xl bg-white/6 p-3 ring-1 ring-white/10">
              <p className="text-sm font-semibold">{demo.userName}</p>
              <p className="text-xs text-ice/50">Conta demonstrativa · {roleLabels[role]}</p>
              <Link href="/" className="mt-3 flex items-center gap-2 text-xs font-medium text-ice/70 hover:text-white">
                <LogOut className="size-3.5" aria-hidden /> Sair da demonstração
              </Link>
            </div>
          )}
          {!demo && (
            <div className="rounded-2xl bg-white/6 p-3 ring-1 ring-white/10">
              {account}
              <p className="text-xs text-ice/50">Área {roleLabels[role].toLowerCase()}</p>
              <SignOutButton className="mt-3 text-xs text-ice/70 hover:text-white" />
            </div>
          )}
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 border-b border-line bg-white/90 backdrop-blur">
          <OfflineBanner />
          <div className="mx-auto flex h-16 w-full max-w-6xl items-center gap-3 px-4 sm:px-6">
            <Link href={root} aria-label="Início" className="lg:hidden"><LogoMark className="size-9" /></Link>
            <div className="flex min-w-0 flex-1 items-center justify-end gap-2 lg:justify-between">
              <div className="min-w-0">{topbar}</div>
              <div className="flex shrink-0 items-center gap-2">
                {demo && (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-dashed border-brand/50 bg-brand-50 px-2 py-1 text-xs font-semibold text-brand-700 sm:px-3" title="Demonstração: dados fictícios; nada é salvo">
                    <FlaskConical className="size-3.5" aria-hidden />
                    <span className="max-sm:sr-only">Demonstração</span>
                  </span>
                )}
                {!demo && <span className="rounded-full bg-ink px-3 py-1 text-xs font-semibold text-white lg:hidden">{roleLabels[role]}</span>}
                {!demo && <SignOutButton compact className="p-2 text-muted hover:bg-ink/5 hover:text-ink lg:hidden" />}
              </div>
            </div>
          </div>
        </header>

        {!hasBottomNav && (
          <nav aria-label="Navegação principal" className="flex gap-1 overflow-x-auto bg-ink px-3 py-2 lg:hidden">
            {items.map((item) => (
              <div key={item.href} className="shrink-0"><NavItemSlot item={item} root={root} /></div>
            ))}
          </nav>
        )}

        <main id="conteudo" className={cn("mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 lg:py-10", hasBottomNav && "pb-28 lg:pb-10")}>
          {children}
        </main>

        {hasBottomNav && (
          <nav aria-label="Navegação inferior" className="safe-bottom fixed inset-x-0 bottom-0 z-40 bg-ink lg:hidden">
            <div className="mx-auto flex max-w-lg px-2">
              {mobileItems.map((item) => (
                <NavItemSlot key={item.href} compact item={item} root={root} />
              ))}
              {moreItems.length > 0 && <MoreMenu items={moreItems} root={root} />}
            </div>
          </nav>
        )}
      </div>
    </div>
  );
}
