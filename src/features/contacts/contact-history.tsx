"use client";

import Link from "next/link";
import { History, MessageCircle, Phone, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/states";
import { clearLocalContacts, useLocalContacts } from "./local-history";

const contextLabels = { perfil: "Perfil", busca: "Busca", fila_interesse: "Fila de interesse" } as const;
const dateTime = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short" });

export function ContactHistory({ storeId }: { storeId?: string }) {
  const all = useLocalContacts();
  const [onlyStore, rows] = storeId ? [true, all.filter((c) => c.storeId === storeId)] : [false, all];

  if (all.length === 0) {
    return (
      <div className="rounded-card border border-line bg-white">
        <EmptyState icon={History} title="Nenhum contato neste aparelho" description="Os contatos que você solicitar pela busca, pelo perfil ou pela fila de interessados aparecem aqui." />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <span className="text-muted">{rows.length} {rows.length === 1 ? "contato" : "contatos"}{onlyStore ? " desta loja" : ""}</span>
        <Button variant="ghost" size="sm" onClick={() => { if (window.confirm("Limpar o histórico guardado neste aparelho? O registro oficial no servidor não é afetado.")) clearLocalContacts(); }}>
          <Trash2 className="size-4" aria-hidden /> Limpar deste aparelho
        </Button>
      </div>
      {rows.length === 0 ? (
        <p className="rounded-card border border-line bg-white p-6 text-center text-sm text-muted">Nenhum contato desta loja neste aparelho.</p>
      ) : (
        <ul className="divide-y divide-line overflow-hidden rounded-card border border-line bg-white shadow-card">
          {rows.map((c) => (
            <li key={c.id} className="flex items-center gap-3 p-4">
              <span className={`grid size-10 shrink-0 place-items-center rounded-xl ${c.channel === "whatsapp" ? "bg-status-50 text-status-700" : "bg-ink/5 text-ink"}`}>
                {c.channel === "whatsapp" ? <MessageCircle className="size-5" aria-hidden /> : <Phone className="size-5" aria-hidden />}
              </span>
              <div className="min-w-0 flex-1">
                <Link href={`/lojista/motoboys/${c.courierId}`} className="block truncate font-semibold hover:text-brand">{c.courierName}</Link>
                <p className="text-xs text-muted">
                  {c.channel === "whatsapp" ? "WhatsApp" : "Telefone"} · {contextLabels[c.context]} · {c.storeName}
                </p>
              </div>
              <time dateTime={c.at} className="shrink-0 text-xs text-muted tabular-nums">{dateTime.format(new Date(c.at))}</time>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Últimos contatos deste aparelho (resumo para o painel). */
export function RecentContacts({ storeId, limit = 4 }: { storeId: string; limit?: number }) {
  const rows = useLocalContacts().filter((c) => c.storeId === storeId).slice(0, limit);
  if (rows.length === 0) return <p className="text-sm text-muted">Nenhum contato solicitado neste aparelho ainda.</p>;
  return (
    <ul className="flex flex-col divide-y divide-line">
      {rows.map((c) => (
        <li key={c.id} className="flex items-center gap-3 py-2.5 text-sm">
          {c.channel === "whatsapp" ? <MessageCircle className="size-4 shrink-0 text-status-700" aria-hidden /> : <Phone className="size-4 shrink-0" aria-hidden />}
          <Link href={`/lojista/motoboys/${c.courierId}`} className="min-w-0 flex-1 truncate font-medium hover:text-brand">{c.courierName}</Link>
          <time dateTime={c.at} className="shrink-0 text-xs text-muted tabular-nums">{dateTime.format(new Date(c.at))}</time>
        </li>
      ))}
    </ul>
  );
}
