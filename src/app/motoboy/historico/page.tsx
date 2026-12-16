import type { Metadata } from "next";
import { Bell, Clock, Heart, History, MapPin } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/states";
import { getMyOpportunityHistory } from "@/features/courier/queries";
import { modalityLabels } from "@/features/opportunities/model";
import { OpportunityStatusBadge } from "@/features/opportunities/opportunity-card";
import { requireRole } from "@/lib/auth/dal";

export const metadata: Metadata = { title: "Histórico — Motoboy" };

const date = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short", timeZone: "America/Sao_Paulo" });
const fmt = (v: string | null | undefined) => (v ? date.format(new Date(v)) : null);

/** Vagas em que o motoboy demonstrou interesse ou de que recebeu aviso, com o status ATUAL. */
export default async function Page() {
  const { profile } = await requireRole("motoboy");
  const { rows, hidden } = await getMyOpportunityHistory(profile.id);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Histórico de oportunidades" description="Oportunidades em que você demonstrou interesse ou de que foi avisado. O status mostrado é o atual." />
      {rows.length === 0 ? (
        <div className="rounded-card border border-line bg-white">
          <EmptyState
            icon={History}
            title="Nenhuma oportunidade no histórico"
            description="Quando você demonstrar interesse numa oportunidade ou for avisado de uma nova, ela aparece aqui."
            action={<ButtonLink href="/motoboy/oportunidades" size="sm">Ver oportunidades</ButtonLink>}
          />
        </div>
      ) : (
        <ul className="flex flex-col gap-3">
          {rows.map((o) => (
            <li key={o.id} id={`vaga-${o.id}`} className="scroll-mt-24 rounded-card border border-line bg-white p-4 shadow-card target:border-brand target:ring-2 target:ring-brand/30 sm:p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-semibold">{o.storeName}</p>
                  <p className="text-sm text-ink/80">{o.shift} · {modalityLabels[o.modality]}</p>
                  <p className="mt-1 flex items-center gap-1 text-xs text-muted"><MapPin className="size-3.5" aria-hidden /> {o.neighborhood}, {o.city}</p>
                </div>
                <OpportunityStatusBadge status={o.effectiveStatus} />
              </div>
              <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 border-t border-line pt-3 text-xs text-muted">
                <span className="flex items-center gap-1"><Clock className="size-3.5" aria-hidden /> Publicada em {fmt(o.published_at)}</span>
                {o.interest && <span className="flex items-center gap-1 text-brand-700"><Heart className="size-3.5" aria-hidden /> Você demonstrou interesse em {fmt(o.interest)}</span>}
                {o.notified && <span className="flex items-center gap-1"><Bell className="size-3.5" aria-hidden /> Aviso recebido em {fmt(o.notified)}</span>}
                {o.effectiveStatus === "encerrada" && o.closed_at && <span>Encerrada em {fmt(o.closed_at)}</span>}
              </div>
            </li>
          ))}
        </ul>
      )}
      {hidden > 0 && (
        <p className="text-xs text-muted">
          {hidden} {hidden === 1 ? "oportunidade não aparece" : "oportunidades não aparecem"} porque a loja não está mais visível na plataforma.
        </p>
      )}
    </div>
  );
}
