import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/page-header";
import { listReports, pageOf } from "@/features/admin/queries";
import { AdminTable, FilterBar, FilterSelect, Pager, RowLink, StatusPill, fmtDate, param, targetLabels } from "@/features/admin/ui";
import { requireRole } from "@/lib/auth/dal";

export const metadata: Metadata = { title: "Denúncias — Administração" };

export default async function Page({ searchParams }: PageProps<"/admin/denuncias">) {
  await requireRole("admin");
  const sp = await searchParams;
  const status = typeof sp.status === "string" ? param(sp.status) : "pendentes";
  const page = pageOf(param(sp.pagina));
  // "pendentes" (padrão) = abertas + em análise
  const filter = status === "pendentes" ? "" : status;
  const { rows, total } = await listReports({ status: filter, page, pendingOnly: status === "pendentes" });

  return (
    <>
      <PageHeader title="Denúncias" description="Denúncias sobre motoboys, estabelecimentos e oportunidades. Cada decisão fica registrada na auditoria." />
      <FilterBar>
        <FilterSelect name="status" label="Status" defaultValue={status} options={[["pendentes", "Pendentes"], ["", "Todas"], ["aberta", "Abertas"], ["em_analise", "Em análise"], ["resolvida", "Resolvidas"], ["descartada", "Descartadas"]]} />
      </FilterBar>
      <AdminTable
        rows={rows}
        rowKey={(r) => r.id}
        empty="Nenhuma denúncia neste filtro."
        columns={[
          { header: "Motivo", cell: (r) => <RowLink href={`/admin/denuncias/${r.id}`}>{r.reason.length > 80 ? `${r.reason.slice(0, 80)}…` : r.reason}</RowLink>, className: "max-w-md" },
          { header: "Alvo", cell: (r) => targetLabels[r.target_kind] ?? r.target_kind },
          { header: "Status", cell: (r) => <StatusPill status={r.status} kind="report" /> },
          { header: "Recebida", cell: (r) => fmtDate(r.created_at) },
        ]}
      />
      <Pager page={page.page} total={total} params={{ status }} />
    </>
  );
}
