import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/page-header";
import { getCourierExtras, likeTerm, listProfiles, pageOf } from "@/features/admin/queries";
import { AdminTable, FilterBar, FilterSelect, FilterText, Pager, RowLink, StatusPill, accountStatusOptions, fmtDate, param } from "@/features/admin/ui";
import { requireRole } from "@/lib/auth/dal";

export const metadata: Metadata = { title: "Motoboys — Administração" };


export default async function Page({ searchParams }: PageProps<"/admin/motoboys">) {
  await requireRole("admin");
  const sp = await searchParams;
  const q = likeTerm(param(sp.q));
  const status = param(sp.status);
  const page = pageOf(param(sp.pagina));
  const { rows, total } = await listProfiles({ role: "motoboy", q, status, page });
  const extras = await getCourierExtras(rows.map((r) => r.id));

  return (
    <>
      <PageHeader title="Motoboys" description="Contas de motoboys, perfil profissional e situação da conta." />
      <FilterBar>
        <FilterText name="q" label="Nome ou telefone" defaultValue={q} placeholder="Buscar…" />
        <FilterSelect name="status" label="Situação" defaultValue={status} options={accountStatusOptions} />
      </FilterBar>
      <AdminTable
        rows={rows}
        rowKey={(r) => r.id}
        columns={[
          { header: "Nome", cell: (r) => <><RowLink href={`/admin/motoboys/${r.id}`}>{r.full_name}</RowLink>{extras.get(r.id)?.display_name && <span className="block text-xs text-muted">Exibe como “{extras.get(r.id)!.display_name}”</span>}</> },
          { header: "Região", cell: (r) => { const c = extras.get(r.id); return c ? `${c.neighborhood}, ${c.city}/${c.state}` : <span className="text-muted">Perfil incompleto</span>; } },
          { header: "Disponível", cell: (r) => { const c = extras.get(r.id); return c ? (c.is_available ? "Sim" : "Não") : "—"; } },
          { header: "Conta", cell: (r) => <StatusPill status={r.status} /> },
          { header: "Cadastro", cell: (r) => fmtDate(r.created_at, false) },
        ]}
      />
      <Pager page={page.page} total={total} params={{ q, status }} />
    </>
  );
}
