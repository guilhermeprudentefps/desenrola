import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/layout/page-header";
import { Notice } from "@/components/ui/notice";
import { AccountStatusControl } from "@/features/admin/forms";
import { getAuditFor, getProfile, getProfileNames, getStoreNamesAdmin, getSubscriptionsBySubscriber } from "@/features/admin/queries";
import { AdminTable, AuditTrail, BackLink, DetailList, RowLink, Section, StatusPill, fmtBRL, fmtDate, isUuid } from "@/features/admin/ui";
import { requireRole } from "@/lib/auth/dal";

export const metadata: Metadata = { title: "Lojista — Administração" };

export default async function Page({ params }: PageProps<"/admin/lojistas/[id]">) {
  await requireRole("admin");
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const profile = await getProfile(id);
  if (!profile || profile.role !== "lojista") notFound();

  const [subs, audit] = await Promise.all([getSubscriptionsBySubscriber(id), getAuditFor("profile", id)]);
  const [stores, actors] = await Promise.all([getStoreNamesAdmin(subs.map((s) => s.store_id)), getProfileNames(audit.map((a) => a.actor_id))]);

  return (
    <div className="flex flex-col gap-6">
      <BackLink href="/admin/lojistas" label="Lojistas" />
      <PageHeader title={profile.full_name} description={`Lojista · cadastro em ${fmtDate(profile.created_at, false)}`} action={<StatusPill status={profile.status} />} />

      <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
        <div className="flex flex-col gap-6">
          <Section title="Conta">
            <DetailList items={[
              ["Nome completo", profile.full_name], ["Telefone", profile.phone ?? "—"],
              ["Situação", <StatusPill key="s" status={profile.status} />], ["Atualizado em", fmtDate(profile.updated_at)],
            ]} />
          </Section>
          <Section title="Assinaturas" description="Somente leitura. Pagamentos seguem pendentes de definição (DECISIONS, item 6).">
            <AdminTable
              rows={subs}
              rowKey={(s) => s.id}
              empty="Nenhuma assinatura registrada."
              columns={[
                { header: "Estabelecimento", cell: (s) => (s.store_id ? <RowLink href={`/admin/estabelecimentos/${s.store_id}`}>{stores.get(s.store_id) ?? "Loja"}</RowLink> : "—") },
                { header: "Plano", cell: (s) => `${s.plan === "anual" ? "Anual" : "Mensal"} · ${fmtBRL(s.price)}` },
                { header: "Status", cell: (s) => <StatusPill status={s.status} /> },
                { header: "Vigente até", cell: (s) => fmtDate(s.current_period_end, false) },
              ]}
            />
          </Section>
          <Notice tone="info" title="Estabelecimentos deste lojista">
            A ligação direta loja ↔ dono (<code>stores.owner_id</code>) não é liberada para leitura pelo navegador, nem para administradores.
            Aqui aparecem só as lojas ligadas por assinatura. Ver DECISIONS (Fase 06A).
          </Notice>
        </div>
        <div className="flex flex-col gap-6">
          <Section title="Ações" description="Registradas na auditoria com o motivo informado.">
            <AccountStatusControl profileId={profile.id} status={profile.status} name={profile.full_name} />
          </Section>
          <Section title="Auditoria da conta"><AuditTrail rows={audit} actors={actors} /></Section>
        </div>
      </div>
    </div>
  );
}
