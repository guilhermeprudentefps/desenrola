"use client";

import { useState, useTransition } from "react";
import { ExternalLink, MessageCircle, Phone } from "lucide-react";
import { Button, buttonClasses } from "@/components/ui/button";
import { cn } from "@/lib/utils/cn";
import { requestCourierContactAction } from "./actions";
import { addLocalContact } from "./local-history";
import { formatPhoneBR, telLink, whatsappLink } from "./phone";

type Channel = "whatsapp" | "telefone";
type Props = {
  courierId: string;
  courierName: string;
  hasWhatsapp: boolean;
  hasPhone: boolean;
  context: "perfil" | "busca" | "fila_interesse";
  compact?: boolean;
};

/**
 * Solicitar contato → o banco valida e registra → o número aparece com os atalhos
 * (WhatsApp / ligação). Depois de revelado, novos cliques só abrem o atalho, sem novo registro.
 */
export function ContactActions({ courierId, courierName, hasWhatsapp, hasPhone, context, compact }: Props) {
  const [revealed, setRevealed] = useState<Partial<Record<Channel, { number: string; storeName: string }>>>({});
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState<Channel | null>(null);
  const [, startTransition] = useTransition();

  if (!hasWhatsapp && !hasPhone) {
    return <p className="text-xs text-muted">Este motoboy não publicou nenhum canal de contato.</p>;
  }

  function request(channel: Channel) {
    setError(null);
    setPending(channel);
    startTransition(async () => {
      const res = await requestCourierContactAction({ courierId, channel, context });
      setPending(null);
      if (!res.ok) { setError(res.message); return; }
      setRevealed((r) => ({ ...r, [channel]: { number: res.number, storeName: res.storeName } }));
      addLocalContact({ courierId, courierName, storeId: res.storeId, storeName: res.storeName, channel, context, at: res.at });
    });
  }

  const firstName = courierName.split(" ")[0];
  const greeting = (storeName: string) => `Olá, ${firstName}! Vi seu perfil no Desenrola. Sou da ${storeName} e gostaria de conversar sobre uma vaga de entrega.`;
  const size = compact ? "sm" : "md";

  return (
    <div className="@container flex w-full flex-col gap-2">
      <div className={cn("grid gap-2", hasWhatsapp && hasPhone && "@[19rem]:grid-cols-2")}>
        {hasWhatsapp && (revealed.whatsapp ? (
          <a
            href={whatsappLink(revealed.whatsapp.number, greeting(revealed.whatsapp.storeName))}
            target="_blank"
            rel="noopener noreferrer"
            className={cn(buttonClasses({ variant: "primary", size }), "bg-status-700 shadow-none hover:bg-status-700/90 active:bg-status-700")}
          >
            <MessageCircle className="size-4" aria-hidden /> Abrir WhatsApp <ExternalLink className="size-3.5 opacity-80" aria-hidden />
          </a>
        ) : (
          <Button size={size} variant="primary" loading={pending === "whatsapp"} disabled={pending !== null} onClick={() => request("whatsapp")}>
            <MessageCircle className="size-4" aria-hidden /> {compact ? "WhatsApp" : "Contato por WhatsApp"}
          </Button>
        ))}
        {hasPhone && (revealed.telefone ? (
          <a href={telLink(revealed.telefone.number)} className={buttonClasses({ variant: "secondary", size })}>
            <Phone className="size-4" aria-hidden /> Ligar
          </a>
        ) : (
          <Button size={size} variant={hasWhatsapp ? "outline" : "primary"} loading={pending === "telefone"} disabled={pending !== null} onClick={() => request("telefone")}>
            <Phone className="size-4" aria-hidden /> {compact ? "Telefone" : "Contato por telefone"}
          </Button>
        ))}
      </div>
      {(revealed.whatsapp || revealed.telefone) && (
        <p className="text-sm" aria-live="polite">
          <span className="text-muted">Número: </span>
          <span className="font-semibold tabular-nums">{formatPhoneBR((revealed.whatsapp ?? revealed.telefone)!.number)}</span>
        </p>
      )}
      {error && <p role="alert" className="text-sm font-medium text-danger">{error}</p>}
      {!compact && !error && !revealed.whatsapp && !revealed.telefone && (
        <p className="text-xs text-muted">Cada solicitação fica registrada com data, hora, loja e canal. O número só aparece nos canais que o motoboy autorizou.</p>
      )}
    </div>
  );
}
