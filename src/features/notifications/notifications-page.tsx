import Link from "next/link";
import { PageHeader } from "@/components/layout/page-header";
import { cn } from "@/lib/utils/cn";
import { formatRelativeTime } from "@/lib/utils/text";
import { NotificationList, type NotificationGroup } from "./notification-list";
import { dayLabel, getMyNotifications, getUnreadCount } from "./queries";

/** Central de notificações (motoboy e lojista): todas/não lidas, agrupadas por dia. */
export async function NotificationsPage({ role, filter }: { role: "motoboy" | "lojista"; filter?: string }) {
  const unreadOnly = filter === "nao-lidas";
  const base = `/${role}/notificacoes`;
  const [rows, unread] = await Promise.all([getMyNotifications({ unreadOnly, limit: 100 }), getUnreadCount()]);

  const groups: NotificationGroup[] = [];
  for (const n of rows) {
    const label = dayLabel(n.created_at);
    const item = {
      id: n.id, type: n.type, title: n.title, body: n.body, read_at: n.read_at,
      createdLabel: formatRelativeTime(n.created_at),
      // Vaga pode ter sido encerrada: o histórico mostra o status ATUAL, nunca uma vaga antiga como aberta.
      href: n.type === "nova_oportunidade" && role === "motoboy" && n.opportunity_id ? `/motoboy/historico#vaga-${n.opportunity_id}` : null,
    };
    const last = groups.at(-1);
    if (last && last.label === label) last.items.push(item); else groups.push({ label, items: [item] });
  }

  const tab = (active: boolean) => cn("rounded-full px-4 py-2 text-sm font-semibold transition-colors", active ? "bg-ink text-white" : "text-ink/70 hover:bg-ink/5 hover:text-ink");
  return (
    <>
      <PageHeader
        title="Notificações"
        description={role === "motoboy"
          ? "Avisos de novas oportunidades das lojas em cuja fila você está. Em breve, os avisos também chegarão como notificação no celular."
          : "Avisos da sua conta. Em breve, eles também chegarão como notificação no celular."}
      />
      <nav aria-label="Filtrar notificações" className="mb-5 flex w-fit gap-1 rounded-full border border-line bg-white p-1 shadow-card">
        <Link href={base} className={tab(!unreadOnly)} aria-current={!unreadOnly ? "page" : undefined}>Todas</Link>
        <Link href={`${base}?filtro=nao-lidas`} className={tab(unreadOnly)} aria-current={unreadOnly ? "page" : undefined}>
          Não lidas{unread > 0 && <span className="ml-1.5 rounded-full bg-brand px-1.5 py-0.5 text-[0.7rem] text-white">{unread}</span>}
        </Link>
      </nav>
      <NotificationList groups={groups} unreadTotal={unread} unreadOnly={unreadOnly} role={role} />
    </>
  );
}
