import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/page-header";
import { getProfileNames, listAudit, pageOf } from "@/features/admin/queries";
import { AdminTable, FilterBar, FilterSelect, Pager, RowLink, auditLabels, fmtDate, param } from "@/features/admin/ui";
import { requireRole } from "@/lib/auth/dal";

export const metadata: Metadata = { title: "Auditoria — Administração" };

const entityLinks: Record<string, (id: string, role?: string) => string | null> = {
  report: (id) => `/admin/denuncias/${id}`,
  store: (id) => `/admin/estabelecimentos/${id}`,
  opportunity: (id) => `/admin/oportunidades/${id}`,
};
const entityLabels: Record<string, string> = { profile: "Conta", report: "Denúncia", store: "Loja", subscription: "Assinatura", payment: "Pagamento", opportunity: "Oportunidade" };

function summary(meta: unknown) {
  if (!meta || typeof meta !== "object") return "";
  const m = meta as Record<string, unknown>;
  const parts: string[] = [];
  const st = m.status as { de?: string; para?: string } | string | undefined;
  if (typeof st === "string") parts.push(`status: ${st}`);
  else if (st && st.de !== st.para) parts.push(`status: ${st.de ?? "—"} → ${st.para ?? "—"}`);
  if (typeof m.motivo === "string") parts.push(`motivo: ${m.motivo}`);
  return parts.join(" · ");
}

/** Registro imutável (o banco bloqueia UPDATE/DELETE/TRUNCATE em audit_logs). */
export default async function Page({ searchParams }: PageProps<"/admin/auditoria">) {
  await requireRole("admin");
  const sp = await searchParams;
  const entity = param(sp.entidade);
  const page = pageOf(param(sp.pagina));
  const { rows, total } = await listAudit({ entity, action: "", page });
  const people = await getProfileNames(rows.flatMap((r) => [r.actor_id, r.entity_type === "profile" ? r.entity_id : null]));

  const target = (r: (typeof rows)[number]) => {
    if (!r.entity_id) return "—";
    if (r.entity_type === "profile") {
      const p = people.get(r.entity_id);
      if (!p) return "Conta";
      const base = p.role === "motoboy" ? "motoboys" : p.role === "lojista" ? "lojistas" : null;
      return base ? <RowLink href={`/admin/${base}/${r.entity_id}`}>{p.name}</RowLink> : p.name;
    }
    const href = entityLinks[r.entity_type]?.(r.entity_id);
    const label = entityLabels[r.entity_type] ?? r.entity_type;
    return href ? <RowLink href={href}>{label}</RowLink> : label;
  };

  return (
    <>
      <PageHeader title="Auditoria" description="Ações administrativas e eventos sensíveis, gravados pelo banco. Não podem ser editados nem apagados." />
      <FilterBar>
        <FilterSelect name="entidade" label="Tipo" defaultValue={entity} options={[["", "Todos"], ["profile", "Contas"], ["report", "Denúncias"], ["store", "Lojas"], ["subscription", "Assinaturas"], ["payment", "Pagamentos"]]} />
      </FilterBar>
      <AdminTable
        rows={rows}
        rowKey={(r) => String(r.id)}
        empty="Nenhum registro neste filtro."
        columns={[
          { header: "Quando", cell: (r) => fmtDate(r.created_at), className: "whitespace-nowrap" },
          { header: "Ação", cell: (r) => <><span className="font-semibold">{auditLabels[r.action] ?? r.action}</span>{summary(r.metadata) && <span className="block text-xs text-muted">{summary(r.metadata)}</span>}</>, className: "max-w-md" },
          { header: "Registro", cell: target },
          { header: "Autor", cell: (r) => (r.actor_id ? (people.get(r.actor_id)?.name ?? "Usuário") : "Sistema") },
        ]}
      />
      <Pager page={page.page} total={total} params={{ entidade: entity }} />
    </>
  );
}
