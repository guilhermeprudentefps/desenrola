import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/layout/page-header";
import { Notice } from "@/components/ui/notice";
import { getOpportunityAdmin, getProfileNames, getReportsFor, getStoreNamesAdmin } from "@/features/admin/queries";
import { BackLink, DetailList, ReportsMini, RowLink, Section, StatusPill, fmtBRL, fmtDate, isUuid } from "@/features/admin/ui";
import { requireRole } from "@/lib/auth/dal";

export const metadata: Metadata = { title: "Oportunidade — Administração" };

const fieldLabels: Record<string, string> = {
  state: "UF", city: "Cidade", neighborhood: "Bairro", modality: "Modalidade", shift: "Turno",
  remuneration: "Remuneração", pay_daily: "Diária", pay_per_km: "Valor por km", description: "Descrição",
  expires_at: "Prazo", status: "Status", closed_at: "Encerrada em",
};
const show = (v: unknown) => (v === null || v === undefined || v === "" ? "—" : String(v));

export default async function Page({ params }: PageProps<"/admin/oportunidades/[id]">) {
  await requireRole("admin");
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const [{ opp, revisions }, reports] = await Promise.all([getOpportunityAdmin(id), getReportsFor({ kind: "oportunidade", id })]);
  if (!opp) notFound();
  const [stores, people] = await Promise.all([getStoreNamesAdmin([opp.store_id]), getProfileNames(revisions.map((r) => r.changed_by))]);

  return (
    <div className="flex flex-col gap-6">
      <BackLink href="/admin/oportunidades" label="Oportunidades" />
      <PageHeader title={opp.shift} description={`${stores.get(opp.store_id) ?? "Loja"} · publicada em ${fmtDate(opp.published_at)}`} action={<StatusPill status={opp.status} />} />

      <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
        <div className="flex flex-col gap-6">
          <Section title="Dados da vaga">
            <DetailList items={[
              ["Estabelecimento", <RowLink key="l" href={`/admin/estabelecimentos/${opp.store_id}`}>{stores.get(opp.store_id) ?? "Loja"}</RowLink>],
              ["Modalidade", opp.modality === "fixo" ? "Fixo" : "Freelancer"], ["Turno", opp.shift],
              ["Região", `${opp.neighborhood}, ${opp.city}/${opp.state}`], ["Remuneração", opp.remuneration || "—"],
              ["Diária", fmtBRL(opp.pay_daily)], ["Valor por km", fmtBRL(opp.pay_per_km)],
              ["Prazo", fmtDate(opp.expires_at)], ["Encerrada em", fmtDate(opp.closed_at)],
              ["Origem", opp.republished_from ? <RowLink key="o" href={`/admin/oportunidades/${opp.republished_from}`}>Republicação de outra vaga</RowLink> : "Publicação original"],
              ["Descrição", opp.description || "—"],
            ]} />
          </Section>
          <Section title="Histórico de alterações" description="Registrado automaticamente pelo banco a cada edição.">
            {revisions.length === 0 ? <p className="text-sm text-muted">Nenhuma alteração desde a publicação.</p> : (
              <ol className="flex flex-col gap-4">
                {revisions.map((r) => {
                  const changes = Object.entries((r.changes ?? {}) as Record<string, { de: unknown; para: unknown }>).filter(([k]) => k in fieldLabels);
                  return (
                    <li key={r.id} className="border-l-2 border-line pl-3 text-sm">
                      <p className="text-xs text-muted">{fmtDate(r.changed_at)} · {r.changed_by ? (people.get(r.changed_by)?.name ?? "Usuário") : "Sistema"}</p>
                      <ul className="mt-1 flex flex-col gap-0.5">
                        {changes.map(([k, v]) => <li key={k}><span className="font-semibold">{fieldLabels[k]}:</span> {show(v?.de)} → {show(v?.para)}</li>)}
                      </ul>
                    </li>
                  );
                })}
              </ol>
            )}
          </Section>
        </div>
        <div className="flex flex-col gap-6">
          <Section title="Denúncias"><ReportsMini rows={reports} /></Section>
          <Notice tone="info" title="Encerrar ou ocultar pelo admin">
            Ainda não disponível: o banco não tem função de moderação de vagas para administradores, e a política de moderação está pendente (DECISIONS, item 8).
            Por enquanto, trate pela denúncia ou suspenda a conta responsável.
          </Notice>
        </div>
      </div>
    </div>
  );
}
