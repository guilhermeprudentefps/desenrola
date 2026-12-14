import type { ReactNode } from "react";
import { Banknote, Clock, MapPin, Repeat } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils/cn";
import { formatBRL, modalityLabels, statusLabels, type Opportunity } from "./model";

export function OpportunityStatusBadge({ status }: { status: Opportunity["status"] }) {
  if (status === "aberta") {
    return (
      <Badge tone="success">
        <span aria-hidden className="size-2 rounded-full bg-status" /> {statusLabels.aberta}
      </Badge>
    );
  }
  return <Badge tone="neutral" title="Indisponível: não aceita interessados e não reabre">{statusLabels[status]}<span className="sr-only"> · indisponível</span></Badge>;
}

export function PayChips({ opportunity: o }: { opportunity: Opportunity }) {
  if (o.payDaily === null && o.payPerKm === null) return null;
  return (
    <div className="flex flex-wrap gap-2">
      {o.payDaily !== null && (
        <span className="rounded-lg bg-ink px-2.5 py-1 text-xs font-semibold text-white">{formatBRL(o.payDaily)} <span className="font-normal text-white/70">diária</span></span>
      )}
      {o.payPerKm !== null && (
        <span className="rounded-lg bg-ink px-2.5 py-1 text-xs font-semibold text-white">{formatBRL(o.payPerKm)} <span className="font-normal text-white/70">/km</span></span>
      )}
    </div>
  );
}

/** Cartão de oportunidade. `showStore` exibe o nome da loja (visão do motoboy). */
export function OpportunityCard({ opportunity: o, showStore = true, footer, highlight }: { opportunity: Opportunity; showStore?: boolean; footer?: ReactNode; highlight?: boolean }) {
  const open = o.status === "aberta";
  return (
    <article className={cn("flex flex-col gap-4 rounded-card border bg-white p-5 shadow-card transition-shadow", highlight ? "border-brand ring-4 ring-brand/15" : "border-line", !open && "bg-white/70")}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={o.modality === "fixo" ? "dark" : "brand"}>{modalityLabels[o.modality]}</Badge>
            {o.republishedFrom && (
              <Badge tone="neutral"><Repeat className="size-3" aria-hidden /> Republicada</Badge>
            )}
          </div>
          <h3 className={cn("mt-2 text-base font-semibold leading-snug", !open && "text-ink/60")}>{showStore ? o.storeName : o.shift}</h3>
          <p className="mt-0.5 flex items-center gap-1 text-sm text-muted">
            <MapPin className="size-3.5" aria-hidden /> {o.neighborhood}, {o.city}/{o.state}
          </p>
        </div>
        <OpportunityStatusBadge status={o.status} />
      </div>

      <dl className="grid gap-2 text-sm">
        {showStore && (
          <div className="flex gap-2">
            <dt className="sr-only">Turno</dt>
            <Clock className="mt-0.5 size-4 shrink-0 text-brand" aria-hidden />
            <dd>{o.shift}</dd>
          </div>
        )}
        <div className="flex gap-2">
          <dt className="sr-only">Remuneração</dt>
          <Banknote className="mt-0.5 size-4 shrink-0 text-brand" aria-hidden />
          <dd className="font-medium">{o.remuneration}</dd>
        </div>
      </dl>

      <PayChips opportunity={o} />

      <div className="mt-auto flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3">
        <span className="text-xs text-muted">Publicada {o.publishedLabel}</span>
        {footer}
      </div>
    </article>
  );
}
