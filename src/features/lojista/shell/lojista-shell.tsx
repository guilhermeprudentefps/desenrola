"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { Menu, Megaphone, X } from "lucide-react";
import { Logo, LogoMark } from "@/components/shared/logo";
import { SignOutButton } from "@/features/auth/sign-out-button";
import { OfflineBanner } from "@/features/pwa/offline-banner";
import {
  LOJISTA_ROOT, activeLojistaHref, lojistaNavItems, lojistaNavigation, lojistaSectionLabel, type LojistaNavItem,
} from "@/config/lojista-navigation";
import { cn } from "@/lib/utils/cn";

type Slots = {
  /** Loja ativa (seletor lido no servidor). */
  store: ReactNode;
  /** Sino de notificações. */
  bell: ReactNode;
  /** Nome e e-mail da conta. */
  account: ReactNode;
  children: ReactNode;
  /**
   * Raiz dos links. Padrão: a área real (`/lojista`). A demonstração pública usa `/demo/lojista`
   * com a mesma casca; os itens do menu são os mesmos, só o prefixo muda.
   */
  root?: string;
  /** Selo ao lado do logo (padrão: "Lojista"). */
  tag?: ReactNode;
  /** Ação abaixo da conta (padrão: sair da sessão). */
  footer?: ReactNode;
  /** Faixa fixa acima do conteúdo de todas as telas (ex.: aviso de demonstração). */
  notice?: ReactNode;
};

/** Prefixo das rotas da casca. Itens e regras de destaque são definidos em `/lojista/...`. */
const RootContext = createContext(LOJISTA_ROOT);
const withRoot = (root: string, href: string) => (root === LOJISTA_ROOT ? href : `${root}${href.slice(LOJISTA_ROOT.length)}`);
const fromRoot = (root: string, pathname: string) =>
  root !== LOJISTA_ROOT && (pathname === root || pathname.startsWith(`${root}/`)) ? `${LOJISTA_ROOT}${pathname.slice(root.length)}` : pathname;
function useRootedPath() {
  const root = useContext(RootContext);
  return fromRoot(root, usePathname());
}

/**
 * Casca da área REAL do lojista: painel de gestão claro, com navegação agrupada por tarefa.
 * Desktop: barra lateral fixa. Celular: barra inferior com as 4 tarefas mais usadas + menu completo.
 * O destaque da rota usa usePathname atrás de <Suspense> (o fallback é o mesmo menu sem destaque),
 * para que rotas dinâmicas mantenham a casca pré-renderizada.
 */
export function LojistaShell({ store, bell, account, children, root = LOJISTA_ROOT, tag, footer, notice }: Slots) {
  const [menuOpen, setMenuOpen] = useState(false);
  const exit = footer ?? <SignOutButton className="mt-2 text-muted hover:text-ink" />;

  return (
    <RootContext.Provider value={root}>
    <div className="flex min-h-dvh flex-1 bg-ice">
      <aside className="sticky top-0 hidden h-dvh w-72 shrink-0 flex-col border-r border-line bg-white lg:flex">
        <div className="flex h-16 items-center border-b border-line px-6">
          <Link href={root} aria-label="Desenrola — painel do lojista" className="flex items-center gap-2">
            <Logo />
          </Link>
          {tag ?? <span className="ml-auto rounded-full bg-ink px-2.5 py-1 text-[0.65rem] font-semibold uppercase tracking-wide text-white">Lojista</span>}
        </div>
        <div className="border-b border-line px-4 py-4">
          <p className="mb-2 px-1 text-[0.7rem] font-semibold uppercase tracking-wider text-muted">Loja ativa</p>
          {store}
        </div>
        <nav aria-label="Navegação principal" className="flex-1 overflow-y-auto px-3 py-4">
          <Suspense fallback={<GroupedNav active={null} />}>
            <ActiveGroupedNav />
          </Suspense>
        </nav>
        <div className="border-t border-line px-5 py-4">
          {account}
          {exit}
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 border-b border-line bg-white/95 backdrop-blur">
          <OfflineBanner />
          <div className="mx-auto flex h-16 w-full max-w-7xl items-center gap-3 px-4 sm:px-6 lg:px-8">
            <Link href={root} aria-label="Início do painel" className="lg:hidden"><LogoMark className="size-9" /></Link>
            <div className="min-w-0 flex-1">
              <Suspense fallback={<p className="truncate text-sm font-semibold lg:text-base">Painel do lojista</p>}>
                <SectionTitle />
              </Suspense>
            </div>
            <div className="flex shrink-0 items-center gap-1 sm:gap-2">
              <Link
                href={withRoot(root, "/lojista/oportunidades/nova")}
                className="hidden items-center gap-2 rounded-control bg-brand px-4 py-2.5 text-sm font-semibold text-white shadow-brand transition-colors hover:bg-brand-600 sm:inline-flex"
              >
                <Megaphone className="size-4" aria-hidden /> Criar oportunidade
              </Link>
              {bell}
              <button
                type="button"
                onClick={() => setMenuOpen(true)}
                aria-expanded={menuOpen}
                aria-controls="menu-lojista"
                aria-label="Abrir menu"
                className="grid size-10 place-items-center rounded-full text-ink transition-colors hover:bg-ink/5 lg:hidden"
              >
                <Menu className="size-5" aria-hidden />
              </button>
            </div>
          </div>
        </header>

        <main id="conteudo" className="mx-auto w-full max-w-7xl flex-1 px-4 pb-28 pt-6 sm:px-6 lg:px-8 lg:pb-12 lg:pt-8">
          {notice}
          {children}
        </main>

        <nav aria-label="Navegação inferior" className="safe-bottom fixed inset-x-0 bottom-0 z-30 border-t border-line bg-white lg:hidden">
          <div className="mx-auto flex max-w-lg px-1">
            <Suspense fallback={<BottomItems active={null} onMenu={() => setMenuOpen(true)} />}>
              <ActiveBottomItems onMenu={() => setMenuOpen(true)} />
            </Suspense>
          </div>
        </nav>
      </div>

      {menuOpen && (
        <MobileMenu onClose={() => setMenuOpen(false)} store={store} account={account} exit={exit} />
      )}
    </div>
    </RootContext.Provider>
  );
}

function SectionTitle() {
  const pathname = useRootedPath();
  return <p className="truncate text-sm font-semibold lg:text-base">{lojistaSectionLabel(pathname)}</p>;
}

function ActiveGroupedNav({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = useRootedPath();
  return <GroupedNav active={activeLojistaHref(pathname)} onNavigate={onNavigate} />;
}

function GroupedNav({ active, onNavigate }: { active: string | null; onNavigate?: () => void }) {
  return (
    <div className="flex flex-col gap-5">
      {lojistaNavigation.map((group) => (
        <div key={group.label}>
          <p className="mb-1.5 px-3 text-[0.7rem] font-semibold uppercase tracking-wider text-muted">{group.label}</p>
          <ul className="flex flex-col gap-0.5">
            {group.items.map((item) => (
              <li key={item.href}><SideLink item={item} active={active === item.href} onNavigate={onNavigate} /></li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

function SideLink({ item, active, onNavigate }: { item: LojistaNavItem; active: boolean; onNavigate?: () => void }) {
  const Icon = item.icon;
  const root = useContext(RootContext);
  return (
    <Link
      href={withRoot(root, item.href)}
      onClick={onNavigate}
      aria-current={active ? "page" : undefined}
      className={cn(
        "relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors",
        active ? "bg-brand-50 text-brand-700" : "text-ink/75 hover:bg-ink/5 hover:text-ink",
      )}
    >
      {active && <span aria-hidden className="absolute inset-y-2 left-0 w-1 rounded-full bg-brand" />}
      <Icon className={cn("size-[1.1rem]", active ? "text-brand" : "text-ink/50")} aria-hidden />
      {item.label}
    </Link>
  );
}

function ActiveBottomItems({ onMenu }: { onMenu: () => void }) {
  const pathname = useRootedPath();
  return <BottomItems active={activeLojistaHref(pathname)} onMenu={onMenu} />;
}

const bottomLabels: Record<string, string> = {
  "/lojista": "Início",
  "/lojista/motoboys": "Buscar",
  "/lojista/oportunidades": "Oportunidades",
  "/lojista/interessados": "Interessados",
};

function BottomItems({ active, onMenu }: { active: string | null; onMenu: () => void }) {
  const root = useContext(RootContext);
  const items = lojistaNavItems.filter((i) => i.mobile);
  const inMenu = active !== null && !items.some((i) => i.href === active);
  const base = "relative flex flex-1 flex-col items-center gap-1 py-2 text-[0.68rem] font-medium transition-colors";
  return (
    <>
      {items.map((item) => {
        const Icon = item.icon;
        const on = active === item.href;
        return (
          <Link key={item.href} href={withRoot(root, item.href)} aria-current={on ? "page" : undefined} className={cn(base, on ? "text-brand-700" : "text-ink/60 hover:text-ink")}>
            {on && <span aria-hidden className="absolute inset-x-5 top-0 h-0.5 rounded-full bg-brand" />}
            <Icon className="size-5" aria-hidden />
            <span className="max-w-full truncate px-0.5">{bottomLabels[item.href] ?? item.label}</span>
          </Link>
        );
      })}
      <button type="button" onClick={onMenu} className={cn(base, inMenu ? "text-brand-700" : "text-ink/60 hover:text-ink")} aria-label="Abrir menu completo">
        {inMenu && <span aria-hidden className="absolute inset-x-5 top-0 h-0.5 rounded-full bg-brand" />}
        <Menu className="size-5" aria-hidden />
        <span>Menu</span>
      </button>
    </>
  );
}

function MobileMenu({ onClose, store, account, exit }: { onClose: () => void; store: ReactNode; account: ReactNode; exit: ReactNode }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", onKey); document.body.style.overflow = overflow; };
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 lg:hidden">
      <div className="absolute inset-0 bg-ink/40" aria-hidden onClick={onClose} />
      <div id="menu-lojista" role="dialog" aria-modal="true" aria-label="Menu do lojista" className="absolute inset-y-0 right-0 flex w-[min(22rem,100%)] flex-col bg-white shadow-2xl">
        <div className="flex h-16 items-center justify-between border-b border-line px-5">
          <Logo />
          <button type="button" onClick={onClose} className="grid size-10 place-items-center rounded-full text-muted hover:bg-ink/5 hover:text-ink" aria-label="Fechar menu">
            <X className="size-5" aria-hidden />
          </button>
        </div>
        {/* Loja, menu e conta rolam juntos: em telas baixas nenhum item fica escondido atrás do rodapé. */}
        <div className="flex-1 overflow-y-auto overscroll-contain">
          <div className="border-b border-line px-4 py-4">
            <p className="mb-2 px-1 text-[0.7rem] font-semibold uppercase tracking-wider text-muted">Loja ativa</p>
            {store}
          </div>
          <nav aria-label="Menu completo" className="px-3 py-4">
            <Suspense fallback={<GroupedNav active={null} onNavigate={onClose} />}>
              <ActiveGroupedNav onNavigate={onClose} />
            </Suspense>
          </nav>
          <div className="safe-bottom border-t border-line px-5 py-4">
            {account}
            {exit}
          </div>
        </div>
      </div>
    </div>
  );
}
