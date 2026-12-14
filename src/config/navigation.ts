import {
  BadgeCheck, Bell, Briefcase, ChartColumn, ClipboardList, CreditCard, Flag, Heart, House,
  History, LayoutDashboard, Power, Search, ShieldCheck, Store, User, Users, type LucideIcon,
} from "lucide-react";

export type Role = "motoboy" | "lojista" | "admin";

/**
 * `ready`: tela existe na DEMONSTRAÇÃO (servida em `/demo${href}`).
 * `live`: tela existe na área REAL (com login e dados do banco).
 * Itens sem a flag do modo atual aparecem desabilitados ("em breve"), sem link quebrado.
 */
export type NavItem = { href: string; label: string; icon: LucideIcon; ready: boolean; live?: boolean; mobile?: boolean };

export const roleLabels: Record<Role, string> = {
  motoboy: "Motoboy",
  lojista: "Lojista",
  admin: "Administração",
};

export const navigation: Record<Role, NavItem[]> = {
  motoboy: [
    { href: "/motoboy", label: "Início", icon: House, ready: true, live: true, mobile: true },
    { href: "/motoboy/oportunidades", label: "Oportunidades", icon: Briefcase, ready: true, live: true, mobile: true },
    { href: "/motoboy/disponibilidade", label: "Disponibilidade", icon: Power, ready: true, live: true, mobile: true },
    { href: "/motoboy/perfil", label: "Perfil", icon: User, ready: true, live: true, mobile: true },
    { href: "/motoboy/buscar", label: "Buscar lojas", icon: Search, ready: true, live: true, mobile: true },
    { href: "/motoboy/interesses", label: "Interesses", icon: Heart, ready: true, live: true, mobile: true },
    { href: "/motoboy/historico", label: "Histórico", icon: History, ready: false, live: true },
    { href: "/motoboy/notificacoes", label: "Notificações", icon: Bell, ready: false, live: true },
  ],
  lojista: [
    { href: "/lojista", label: "Início", icon: House, ready: true, live: true, mobile: true },
    { href: "/lojista/motoboys", label: "Motoboys", icon: Search, ready: true, live: true, mobile: true },
    { href: "/lojista/oportunidades", label: "Oportunidades", icon: Briefcase, ready: true, live: true, mobile: true },
    { href: "/lojista/lojas", label: "Lojas", icon: Store, ready: true, live: true, mobile: true },
    { href: "/lojista/interessados", label: "Interessados", icon: Users, ready: false, live: true },
    { href: "/lojista/contatos", label: "Contatos", icon: History, ready: false, live: true },
    { href: "/lojista/assinatura", label: "Assinatura", icon: CreditCard, ready: true, live: true },
    { href: "/lojista/notificacoes", label: "Notificações", icon: Bell, ready: false, live: true },
  ],
  admin: [
    { href: "/admin", label: "Visão geral", icon: LayoutDashboard, ready: false, live: true, mobile: true },
    { href: "/admin/motoboys", label: "Motoboys", icon: Users, ready: false, live: true, mobile: true },
    { href: "/admin/lojistas", label: "Lojistas", icon: User, ready: false, live: true },
    { href: "/admin/estabelecimentos", label: "Estabelecimentos", icon: Store, ready: false, live: true, mobile: true },
    { href: "/admin/oportunidades", label: "Oportunidades", icon: ClipboardList, ready: false, live: true },
    { href: "/admin/denuncias", label: "Denúncias", icon: Flag, ready: false, live: true, mobile: true },
    { href: "/admin/assinaturas", label: "Assinaturas", icon: BadgeCheck, ready: false, live: true },
    { href: "/admin/indicadores", label: "Indicadores", icon: ChartColumn, ready: false },
    { href: "/admin/auditoria", label: "Auditoria", icon: ShieldCheck, ready: false, live: true },
  ],
};
