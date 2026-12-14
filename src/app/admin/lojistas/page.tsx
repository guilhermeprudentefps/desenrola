import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/page-header";
import { likeTerm, listProfiles, pageOf } from "@/features/admin/queries";
import { AdminTable, FilterBar, FilterSelect, FilterText, Pager, RowLink, StatusPill, accountStatusOptions, fmtDate, param } from "@/features/admin/ui";
import { requireRole } from "@/lib/auth/dal";

export const metadata: Metadata = { title: "Lojistas — Administração" };

export default async function Page({ searchParams }: PageProps<"/admin/lojistas">) {
  await requireRole("admin");
  const sp = await searchParams;
  const q = likeTerm(param(sp.q));
  const status = param(sp.status);
  const page = pageOf(param(sp.pagina));
  const { rows, total } = await listProfiles({ role: "lojista", q, status, page });

  return (
    <>
      <PageHeader title="Lojistas" description="Contas de lojistas, assinaturas e situação da conta. Estabelecimentos ficam em uma lista própria." />
      <FilterBar>
        <FilterText name="q" label="Nome ou telefone" defaultValue={q} placeholder="Buscar…" />
        <FilterSelect name="status" label="Situação" defaultValue={status} options={accountStatusOptions} />
      </FilterBar>
      <AdminTable
        rows={rows}
        rowKey={(r) => r.id}
        columns={[
          { header: "Nome", cell: (r) => <RowLink href={`/admin/lojistas/${r.id}`}>{r.full_name}</RowLink> },
          { header: "Telefone", cell: (r) => r.phone ?? "—" },
          { header: "Conta", cell: (r) => <StatusPill status={r.status} /> },
          { header: "Cadastro", cell: (r) => fmtDate(r.created_at, false) },
        ]}
      />
      <Pager page={page.page} total={total} params={{ q, status }} />
    </>
  );
}
