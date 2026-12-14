import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/layout/page-header";
import { getAuditFor, getContactEvents, getProfileNames, getReportsFor, getStoreDetail } from "@/features/admin/queries";
import { AdminTable, AuditTrail, BackLink, ContactEventsList, DetailList, ReportsMini, RowLink, Section, StatusPill, fmtDate, isUuid } from "@/features/admin/ui";
import { requireRole } from "@/lib/auth/dal";

export const metadata: Metadata = { title: "Estabelecimento — Administração" };

export default async function Page({ params }: PageProps<"/admin/estabelecimentos/[id]">) {
  await requireRole("admin");
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const [detail, reports, audit, contacts] = await Promise.all([getStoreDetail(id), getReportsFor({ kind: "estabelecimento", id }), getAuditFor("store", id), getContactEvents({ storeId: id })]);
  const { store, priv, subscription, opportunities, activeQueue } = detail;
  if (!store) notFound();
  const people = await getProfileNames([subscription?.subscriber_id ?? null, ...audit.map((a) => a.actor_id), ...contacts.rows.map((c) => c.target_courier_id)]);
  const subscriber = subscription ? people.get(subscription.subscriber_id) : undefined;
  const address = priv ? [priv.street && `${priv.street}${priv.street_number ? `, ${priv.street_number}` : ""}`, priv.complement, priv.postal_code].filter(Boolean).join(" · ") : "";

  return (
    <div className="flex flex-col gap-6">
      <BackLink href="/admin/estabelecimentos" label="Estabelecimentos" />
      <PageHeader title={store.name} description={`${store.neighborhood}, ${store.city}/${store.state} · cadastro em ${fmtDate(store.created_at, false)}`} />

      <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
        <div className="flex flex-col gap-6">
          <Section title="Dados da loja">
            <DetailList items={[
              ["Nome", store.name], ["Região", `${store.neighborhood}, ${store.city}/${store.state}`],
              ["CNPJ", priv?.cnpj || "—"], ["Endereço", address || "—"],
              ["Telefone", priv?.phone || "—"], ["WhatsApp", priv?.whatsapp || "—"],
              ["Contato visível", [store.show_phone && "Telefone", store.show_whatsapp && "WhatsApp"].filter(Boolean).join(" e ") || "Nenhum"],
              ["Procurando motoboys", store.is_searching ? "Sim" : "Não"], ["Motoboys na fila", String(activeQueue)],
              ["Descrição", store.description || "—"],
            ]} />
          </Section>
          <Section title="Oportunidades" description="As 50 mais recentes.">
            <AdminTable
              rows={opportunities}
              rowKey={(o) => o.id}
              empty="Nenhuma oportunidade publicada."
              columns={[
                { header: "Turno", cell: (o) => <RowLink href={`/admin/oportunidades/${o.id}`}>{o.shift}</RowLink> },
                { header: "Modalidade", cell: (o) => (o.modality === "fixo" ? "Fixo" : "Freelancer") },
                { header: "Status", cell: (o) => <StatusPill status={o.status} /> },
                { header: "Publicada", cell: (o) => fmtDate(o.published_at) },
              ]}
            />
          </Section>
          <Section title="Contatos solicitados" description={`${contacts.total} registro(s) em nome desta loja ou para ela.`}>
            <ContactEventsList rows={contacts.rows} total={contacts.total} people={people} stores={new Map([[store.id, store.name]])} show="courier" />
          </Section>
          <Section title="Denúncias contra esta loja"><ReportsMini rows={reports} /></Section>
        </div>
        <div className="flex flex-col gap-6">
          <Section title="Assinatura" description="Somente leitura.">
            {subscription ? (
              <DetailList items={[
                ["Status", <StatusPill key="s" status={subscription.status} />],
                ["Plano", subscription.plan === "anual" ? "Anual" : "Mensal"],
                ["Vigente até", fmtDate(subscription.current_period_end, false)],
                ["Titular", subscriber ? <RowLink key="t" href={`/admin/lojistas/${subscription.subscriber_id}`}>{subscriber.name}</RowLink> : "—"],
              ]} />
            ) : <p className="text-sm text-muted">Sem assinatura cobrindo esta loja.</p>}
          </Section>
          <Section title="Auditoria da loja"><AuditTrail rows={audit} actors={people} /></Section>
        </div>
      </div>
    </div>
  );
}
