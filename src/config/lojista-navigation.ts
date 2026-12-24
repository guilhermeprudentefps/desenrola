import {
  Bell, Briefcase, CreditCard, History, House, Map, Megaphone, Search, Settings, Store, Users, type LucideIcon,
} from "lucide-react";

/**
 * Navegação da área REAL do lojista (painel de gestão), agrupada por tarefa.
 * A demonstração (`/demo/lojista`) usa os mesmos itens com o prefixo `/demo` (LojistaShell `root`).
 * `mobile`: aparece na barra inferior do celular; o resto fica no menu completo.
 * `exact`: só fica ativo na rota exata (evita "Minhas oportunidades" ativo em "Criar oportunidade").
 */
export type LojistaNavItem = { href: string; label: string; icon: LucideIcon; mobile?: boolean; exact?: boolean };
export type LojistaNavGroup = { label: string; items: LojistaNavItem[] };

export const LOJISTA_ROOT = "/lojista";

export const lojistaNavigation: LojistaNavGroup[] = [
  {
    label: "Painel",
    items: [{ href: "/lojista", label: "Início", icon: House, mobile: true, exact: true }],
  },
  {
    label: "Estabelecimento",
    items: [
      { href: "/lojista/estabelecimento", label: "Meu estabelecimento", icon: Store },
      { href: "/lojista/regiao", label: "Mapa e região", icon: Map },
    ],
  },
  {
    label: "Contratação",
    items: [
      { href: "/lojista/motoboys", label: "Buscar motoboys", icon: Search, mobile: true },
      { href: "/lojista/oportunidades", label: "Minhas oportunidades", icon: Briefcase, mobile: true },
      { href: "/lojista/oportunidades/nova", label: "Criar oportunidade", icon: Megaphone, exact: true },
      { href: "/lojista/interessados", label: "Interessados", icon: Users, mobile: true },
      { href: "/lojista/contatos", label: "Histórico e contatos", icon: History },
    ],
  },
  {
    label: "Conta",
    items: [
      { href: "/lojista/assinatura", label: "Planos e assinatura", icon: CreditCard },
      { href: "/lojista/notificacoes", label: "Notificações", icon: Bell },
      { href: "/lojista/configuracoes", label: "Configurações", icon: Settings },
    ],
  },
];

export const lojistaNavItems = lojistaNavigation.flatMap((g) => g.items);

/** Item ativo para a URL atual: o de prefixo mais longo vence (ex.: /oportunidades/nova). */
export function activeLojistaHref(pathname: string): string | null {
  let best: LojistaNavItem | null = null;
  for (const item of lojistaNavItems) {
    const match = item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`);
    if (match && (!best || item.href.length > best.href.length)) best = item;
  }
  // /lojista/oportunidades/[id] continua em "Minhas oportunidades"; /lojista/lojas/* em "Meu estabelecimento".
  if (!best && pathname.startsWith("/lojista/lojas")) return "/lojista/estabelecimento";
  return best?.href ?? null;
}

/** Título curto da seção atual (barra superior no celular). */
export function lojistaSectionLabel(pathname: string): string {
  const href = activeLojistaHref(pathname);
  return lojistaNavItems.find((i) => i.href === href)?.label ?? "Painel do lojista";
}
