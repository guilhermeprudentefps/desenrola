"use client";

import Link from "next/link";
import { Bell, CheckCheck } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/states";
import { cn } from "@/lib/utils/cn";
import { useLojistaDemo } from "../lojista-demo-context";
import { demoHref } from "./demo-shell-parts";

/** Central de notificações fictícias da conta demonstrativa. */
export function DemoNotifications() {
  const { notifications, unread, markAllRead, stores } = useLojistaDemo();
  const storeName = (id: string | null) => (id ? stores.find((s) => s.id === id)?.name : null);
  return (
    <>
      <PageHeader
        title="Notificações"
        description="Avisos da conta: interessados, situação da loja e da assinatura."
        action={unread > 0 ? <Button variant="outline" size="sm" onClick={markAllRead}><CheckCheck className="size-4" aria-hidden /> Marcar todas como lidas</Button> : undefined}
      />
      {notifications.length === 0 ? (
        <div className="rounded-card border border-line bg-white"><EmptyState icon={Bell} title="Nenhuma notificação" description="Os avisos da conta aparecem aqui." /></div>
      ) : (
        <ul className="divide-y divide-line rounded-card border border-line bg-white shadow-card">
          {notifications.map((n) => (
            <li key={n.id}>
              <Link href={demoHref(n.href)} className={cn("flex gap-3 px-5 py-4 transition-colors hover:bg-ice", !n.read && "bg-brand-50/40")}>
                <span aria-hidden className={cn("mt-1.5 size-2 shrink-0 rounded-full", n.read ? "bg-transparent" : "bg-brand")} />
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">{n.title}{!n.read && <span className="sr-only"> (não lida)</span>}</span>
                  <span className="block text-sm text-ink/75">{n.body}</span>
                  <span className="mt-1 block text-xs text-muted">{n.whenLabel}{storeName(n.storeId) ? ` · ${storeName(n.storeId)}` : ""}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
