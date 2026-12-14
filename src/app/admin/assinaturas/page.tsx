import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";
import { Notice } from "@/components/ui/notice";
import { getBillingAlerts, getProfileNames, getStoreNamesAdmin, listSubscriptions, pageOf } from "@/features/admin/queries";
import { AdminTable, FilterBar, FilterSelect, Pager, RowLink, StatusPill, fmtBRL, fmtDate, param } from "@/features/admin/ui";
import { requireRole } from "@/lib/auth/dal";

export const metadata: Metadata = { title: "Assinaturas — Administração" };

const providerLabels: Record<string, string> = { teste_manual: "Teste (manual)" };

export default async function Page({ searchParams }: PageProps<"/admin/assinaturas">) {
  await requireRole("admin");
  const sp = await searchParams;
  const status = param(sp.status);
  const page = pageOf(param(sp.pagina));
  const [{ rows, total }, alerts] = await Promise.all([listSubscriptions({ status, page }), getBillingAlerts()]);
  const [stores, people] = await Promise.all([getStoreNamesAdmin(rows.map((r) => r.store_id)), getProfileNames(rows.map((r) => r.subscriber_id))]);
  const issues = (alerts.conflitos ?? 0) + (alerts.pagamentosConflito ?? 0) + (alerts.revisao ?? 0);

  return (
    <>
      <PageHeader title="Assinaturas" description="Consulta das assinaturas e da situação das contas. Somente leitura." />
      <Notice tone={issues > 0 ? "warning" : "info"} className="mb-5" title={issues > 0 ? "Itens de cobrança para revisar" : "Cobrança em modo consulta"}>
        {issues > 0
          ? `${alerts.conflitos ?? 0} conflito(s) de assinatura, ${alerts.pagamentosConflito ?? 0} de pagamento e ${alerts.revisao ?? 0} assinatura(s) marcadas para revisão. `
          : ""}
        Resolver conflitos e alterar cobranças depende da integração de pagamentos, que segue pendente (DECISIONS, item 6).
      </Notice>
      <FilterBar>
        <FilterSelect name="status" label="Status" defaultValue={status} options={[["", "Todas"], ["ativa", "Ativa"], ["pendente", "Pendente"], ["inadimplente", "Inadimplente"], ["cancelada", "Cancelada"], ["expirada", "Expirada"]]} />
      </FilterBar>
      <AdminTable
        rows={rows}
        rowKey={(r) => r.id}
        empty="Nenhuma assinatura neste filtro."
        columns={[
          { header: "Titular", cell: (r) => <RowLink href={`/admin/lojistas/${r.subscriber_id}`}>{people.get(r.subscriber_id)?.name ?? "Lojista"}</RowLink> },
          { header: "Estabelecimento", cell: (r) => (r.store_id ? <RowLink href={`/admin/estabelecimentos/${r.store_id}`}>{stores.get(r.store_id) ?? "Loja"}</RowLink> : "—") },
          { header: "Plano", cell: (r) => `${r.plan === "anual" ? "Anual" : "Mensal"} · ${fmtBRL(r.price)}` },
          { header: "Status", cell: (r) => <span className="flex flex-wrap gap-1"><StatusPill status={r.status} />{r.needs_review && <Badge tone="danger">Revisar</Badge>}{r.cancel_at_period_end && <Badge>Cancela no fim</Badge>}</span> },
          { header: "Vigente até", cell: (r) => fmtDate(r.current_period_end, false) },
          { header: "Origem", cell: (r) => providerLabels[r.provider ?? ""] ?? r.provider ?? "—" },
        ]}
      />
      <Pager page={page.page} total={total} params={{ status }} />
    </>
  );
}
