import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/page-header";
import { getFreeTrialEnds, getPaidStoreIds, likeTerm, listStores, pageOf } from "@/features/admin/queries";
import { AdminTable, FilterBar, FilterText, Pager, RowLink, fmtDate, param } from "@/features/admin/ui";
import { Badge } from "@/components/ui/badge";
import { requireRole } from "@/lib/auth/dal";

export const metadata: Metadata = { title: "Estabelecimentos — Administração" };

export default async function Page({ searchParams }: PageProps<"/admin/estabelecimentos">) {
  await requireRole("admin");
  const sp = await searchParams;
  const q = likeTerm(param(sp.q));
  const uf = param(sp.uf).toUpperCase();
  const page = pageOf(param(sp.pagina));
  const { rows, total } = await listStores({ q, state: uf, page });
  const ids = rows.map((r) => r.id);
  const [paid, trial] = await Promise.all([getPaidStoreIds(ids), getFreeTrialEnds(ids)]);

  return (
    <>
      <PageHeader title="Estabelecimentos" description="Lojas cadastradas, região e situação da assinatura." />
      <FilterBar>
        <FilterText name="q" label="Nome da loja" defaultValue={q} placeholder="Buscar…" />
        <FilterText name="uf" label="UF" defaultValue={uf} placeholder="Ex.: SP" />
      </FilterBar>
      <AdminTable
        rows={rows}
        rowKey={(r) => r.id}
        columns={[
          { header: "Loja", cell: (r) => <RowLink href={`/admin/estabelecimentos/${r.id}`}>{r.name}</RowLink> },
          { header: "Região", cell: (r) => `${r.neighborhood}, ${r.city}/${r.state}` },
          { header: "Assinatura", cell: (r) => (paid.has(r.id) ? <Badge tone="success">Vigente</Badge>
            : trial.has(r.id) ? <Badge tone="brand">Teste gratuito até {fmtDate(trial.get(r.id))}</Badge>
            : <Badge>Sem acesso pago</Badge>) },
          { header: "Procurando motoboys", cell: (r) => (r.is_searching ? "Sim" : "Não") },
          { header: "Cadastro", cell: (r) => fmtDate(r.created_at, false) },
        ]}
      />
      <Pager page={page.page} total={total} params={{ q, uf }} />
    </>
  );
}
