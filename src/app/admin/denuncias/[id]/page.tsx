import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/layout/page-header";
import { ReportDecisionForm } from "@/features/admin/forms";
import { getAuditFor, getOpportunityAdmin, getProfile, getProfileNames, getReport, getStoreNamesAdmin } from "@/features/admin/queries";
import { AuditTrail, BackLink, DetailList, RowLink, Section, StatusPill, fmtDate, isUuid, targetLabels } from "@/features/admin/ui";
import { requireRole } from "@/lib/auth/dal";

export const metadata: Metadata = { title: "Denúncia — Administração" };

async function resolveTarget(r: { target_kind: string; target_courier_id: string | null; target_store_id: string | null; target_opportunity_id: string | null }) {
  if (r.target_kind === "motoboy" && r.target_courier_id) {
    const p = await getProfile(r.target_courier_id);
    return { href: `/admin/motoboys/${r.target_courier_id}`, label: p?.full_name ?? "Motoboy" };
  }
  if (r.target_kind === "estabelecimento" && r.target_store_id) {
    const names = await getStoreNamesAdmin([r.target_store_id]);
    return { href: `/admin/estabelecimentos/${r.target_store_id}`, label: names.get(r.target_store_id) ?? "Estabelecimento" };
  }
  if (r.target_kind === "oportunidade" && r.target_opportunity_id) {
    const { opp } = await getOpportunityAdmin(r.target_opportunity_id);
    return { href: `/admin/oportunidades/${r.target_opportunity_id}`, label: opp?.shift ?? "Oportunidade" };
  }
  return null;
}

export default async function Page({ params }: PageProps<"/admin/denuncias/[id]">) {
  await requireRole("admin");
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const { report, moderation } = await getReport(id);
  if (!report) notFound();
  const [target, audit] = await Promise.all([resolveTarget(report), getAuditFor("report", id)]);
  const people = await getProfileNames([report.reporter_id, moderation?.decided_by ?? null, ...audit.map((a) => a.actor_id)]);
  const reporter = report.reporter_id ? people.get(report.reporter_id) : undefined;
  const reporterHref = reporter && report.reporter_id ? `/admin/${reporter.role === "motoboy" ? "motoboys" : "lojistas"}/${report.reporter_id}` : null;

  return (
    <div className="flex flex-col gap-6">
      <BackLink href="/admin/denuncias" label="Denúncias" />
      <PageHeader title={`Denúncia · ${targetLabels[report.target_kind] ?? report.target_kind}`} description={`Recebida em ${fmtDate(report.created_at)}`} action={<StatusPill status={report.status} kind="report" />} />

      <div className="grid gap-6 lg:grid-cols-[1fr_22rem]">
        <div className="flex flex-col gap-6">
          <Section title="Relato">
            <p className="whitespace-pre-wrap text-sm leading-relaxed">{report.reason}</p>
          </Section>
          <Section title="Envolvidos">
            <DetailList items={[
              ["Alvo", target ? <RowLink key="a" href={target.href}>{target.label}</RowLink> : "Registro removido ou anonimizado"],
              ["Denunciante", reporter && reporterHref ? <RowLink key="d" href={reporterHref}>{reporter.name}</RowLink> : "Conta removida"],
              ["Última decisão", moderation ? `${fmtDate(moderation.decided_at)} · ${moderation.decided_by ? (people.get(moderation.decided_by)?.name ?? "Admin") : "—"}` : "Nenhuma"],
              ["Encerrada em", fmtDate(report.resolved_at)],
            ]} />
          </Section>
          <Section title="Auditoria da denúncia"><AuditTrail rows={audit} actors={people} /></Section>
        </div>
        <Section title="Tratamento" description="O denunciante vê apenas o status. As notas são internas.">
          <ReportDecisionForm reportId={report.id} status={report.status} notes={moderation?.notes ?? ""} />
        </Section>
      </div>
    </div>
  );
}
