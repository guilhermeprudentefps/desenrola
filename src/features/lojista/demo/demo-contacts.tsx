"use client";

import { History, MessageCircle, Phone } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/states";
import { useLojistaDemo } from "../lojista-demo-context";
import { demoHref } from "./demo-shell-parts";

const originLabel = { busca: "Busca de motoboys", fila_interesse: "Fila de interessados", perfil: "Perfil do motoboy" } as const;

/** Pedidos de contato da loja fictícia (espelha /lojista/contatos). */
export function DemoContacts() {
  const { currentStore: store, contacts } = useLojistaDemo();
  return (
    <>
      <PageHeader title="Histórico e contatos" description={`Pedidos de contato feitos em nome de ${store.name}: data, canal e onde o contato começou.`} />
      <p className="mb-6 text-sm text-muted">Um pedido de contato registra que a conversa começou. Ele não indica contratação: o acerto com o motoboy acontece fora do aplicativo.</p>
      {contacts.length === 0 ? (
        <div className="rounded-card border border-line bg-white">
          <EmptyState icon={History} title="Nenhum contato solicitado" description="Pedidos feitos na busca de motoboys ou na fila de interessados aparecem aqui." action={<ButtonLink href={demoHref("/motoboys")} size="sm" variant="outline">Buscar motoboys</ButtonLink>} />
        </div>
      ) : (
        <ul className="divide-y divide-line rounded-card border border-line bg-white shadow-card">
          {contacts.map((c) => (
            <li key={c.id} className="flex flex-wrap items-center gap-3 px-5 py-4">
              <Avatar name={c.courier.displayName} size="sm" />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold">{c.courier.displayName}</span>
                <span className="block truncate text-xs text-muted">{c.courier.neighborhood}, {c.courier.city} · {originLabel[c.origin]}</span>
              </span>
              <span className="flex items-center gap-2">
                <Badge tone={c.channel === "whatsapp" ? "success" : "neutral"}>
                  {c.channel === "whatsapp" ? <MessageCircle className="size-3" aria-hidden /> : <Phone className="size-3" aria-hidden />}
                  {c.channel === "whatsapp" ? "WhatsApp" : "Telefone"}
                </Badge>
                <span className="text-xs text-muted">{c.whenLabel}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
