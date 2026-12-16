import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/page-header";
import { getStoreNamesAdmin, likeTerm, listOpportunities, pageOf } from "@/features/admin/queries";
import { AdminTable, FilterBar, FilterSelect, FilterText, Pager, RowLink, StatusPill, fmtDate, param } from "@/features/admin/ui";
import { requireRole } from "@/lib/auth/dal";

export const metadata: Metadata = { title: "Oportunidades — Administração" };

export default async function Page({ searchParams }: PageProps<"/admin/oportunidades">) {
  await requireRole("admin");
  const sp = await searchParams;
  const q = likeTerm(param(sp.q));
  const status = param(sp.status);
  const uf = param(sp.uf).toUpperCase();
  const page = pageOf(param(sp.pagina));
  const { rows, total } = await listOpportunities({ status, state: uf, q, page });
  const stores = await getStoreNamesAdmin(rows.map((r) => r.store_id));

  return (
    <>
      <PageHeader title="Oportunidades" description="Todas as oportunidades publicadas, com histórico de alterações e denúncias." />
      <FilterBar>
        <FilterText name="q" label="Turno" defaultValue={q} placeholder="Buscar…" />
        <FilterSelect name="status" label="Status" defaultValue={status} options={[["", "Todos"], ["aberta", "Aberta"], ["encerrada", "Encerrada"], ["expirada", "Expirada"]]} />
        <FilterText name="uf" label="UF" defaultValue={uf} placeholder="Ex.: SP" />
      </FilterBar>
      <AdminTable
        rows={rows}
        rowKey={(r) => r.id}
        columns={[
          { header: "Turno", cell: (r) => <><RowLink href={`/admin/oportunidades/${r.id}`}>{r.shift}</RowLink>{r.republished_from && <span className="block text-xs text-muted">Republicação</span>}</> },
          { header: "Loja", cell: (r) => <RowLink href={`/admin/estabelecimentos/${r.store_id}`}>{stores.get(r.store_id) ?? "Loja"}</RowLink> },
          { header: "Região", cell: (r) => `${r.neighborhood}, ${r.city}/${r.state}` },
          { header: "Status", cell: (r) => <StatusPill status={r.status} /> },
          { header: "Publicada", cell: (r) => fmtDate(r.published_at) },
          { header: "Prazo", cell: (r) => fmtDate(r.expires_at) },
        ]}
      />
      <Pager page={page.page} total={total} params={{ q, status, uf }} />
    </>
  );
}
