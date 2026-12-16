"use client";

import { useTransition } from "react";
import Link from "next/link";
import { Bell, BellOff, Check, CheckCheck, Megaphone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/states";
import { cn } from "@/lib/utils/cn";
import { markNotificationsReadAction } from "./actions";

export type NotificationItem = {
  id: string; type: string; title: string; body: string; read_at: string | null; createdLabel: string; href: string | null;
};
export type NotificationGroup = { label: string; items: NotificationItem[] };

function MarkOne({ id }: { id: string }) {
  const [pending, startTransition] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      onClick={(e) => { e.preventDefault(); e.stopPropagation(); startTransition(async () => { await markNotificationsReadAction([id]); }); }}
      className="relative z-10 inline-flex h-9 shrink-0 items-center gap-1 self-start rounded-full px-3 text-xs font-semibold text-ink/70 hover:bg-ink/5 hover:text-ink disabled:opacity-50"
    >
      <Check className="size-3.5" aria-hidden /> <span className="max-sm:sr-only">Marcar como lida</span>
    </button>
  );
}

/** Lista agrupada por dia. Não lidas têm borda e ponto laranja; marcar uma ou todas como lidas. */
export function NotificationList({ groups, unreadTotal, unreadOnly, role }: { groups: NotificationGroup[]; unreadTotal: number; unreadOnly: boolean; role: "motoboy" | "lojista" }) {
  const [pending, startTransition] = useTransition();

  if (groups.length === 0) {
    return (
      <div className="rounded-card border border-line bg-white">
        <EmptyState
          icon={BellOff}
          title={unreadOnly ? "Tudo em dia" : "Nenhuma notificação"}
          description={unreadOnly
            ? "Você não tem notificações não lidas."
            : role === "motoboy" ? "Entre na fila de interesse de uma loja para ser avisado quando ela publicar novas oportunidades." : "Os avisos da sua conta aparecem aqui."}
        />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted" aria-live="polite">{unreadTotal === 0 ? "Nenhuma não lida" : `${unreadTotal} não ${unreadTotal === 1 ? "lida" : "lidas"}`}</p>
        {unreadTotal > 0 && (
          <Button size="sm" variant="secondary" loading={pending} onClick={() => startTransition(async () => { await markNotificationsReadAction("all"); })}>
            <CheckCheck className="size-4" aria-hidden /> Marcar todas como lidas
          </Button>
        )}
      </div>
      {groups.map((g) => (
        <section key={g.label} aria-label={g.label} className="flex flex-col gap-2">
          <h2 className="px-1 text-xs font-semibold uppercase tracking-wide text-muted">{g.label}</h2>
          <ul className="flex flex-col gap-2">
            {g.items.map((n) => {
              const Icon = n.type === "nova_oportunidade" ? Megaphone : Bell;
              const content = (
                <>
                  <span className={cn("grid size-10 shrink-0 place-items-center rounded-xl", n.read_at ? "bg-ink/6 text-muted" : "bg-brand-50 text-brand")}><Icon className="size-5" aria-hidden /></span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2">
                      <span className={cn("font-semibold", n.read_at && "font-medium text-ink/70")}>{n.title}</span>
                      {!n.read_at && <span className="size-2 shrink-0 rounded-full bg-brand" aria-label="não lida" />}
                    </span>
                    <span className="block text-sm text-muted">{n.body}</span>
                    <span className="mt-1 block text-xs text-muted">{n.createdLabel}{n.read_at ? " · lida" : ""}</span>
                  </span>
                </>
              );
              const classes = cn("relative flex gap-3 rounded-card border p-4 shadow-card transition-colors", n.read_at ? "border-line bg-white/70" : "border-brand/30 bg-white");
              return (
                <li key={n.id} className={classes}>
                  {n.href ? (
                    <Link href={n.href} className="flex min-w-0 flex-1 gap-3 after:absolute after:inset-0 after:rounded-card hover:[&_span.font-semibold]:text-brand" onClick={() => { if (!n.read_at) void markNotificationsReadAction([n.id]); }}>
                      {content}
                    </Link>
                  ) : (
                    <div className="flex min-w-0 flex-1 gap-3">{content}</div>
                  )}
                  {!n.read_at && <MarkOne id={n.id} />}
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
