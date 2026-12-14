import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";
import { AccountStatusControl } from "@/features/admin/forms";
import { getAuditFor, getContactEvents, getCourierDetail, getProfile, getProfileNames, getReportsFor, getStoreNamesAdmin } from "@/features/admin/queries";
import { AuditTrail, BackLink, ContactEventsList, DetailList, ReportsMini, Section, StatusPill, fmtDate, isUuid } from "@/features/admin/ui";
import { requireRole } from "@/lib/auth/dal";

export const metadata: Metadata = { title: "Motoboy — Administração" };

export default async function Page({ params }: PageProps<"/admin/motoboys/[id]">) {
  await requireRole("admin");
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const profile = await getProfile(id);
  if (!profile || profile.role !== "motoboy") notFound();

  const [{ courier, birthDate, activeQueues }, reports, audit, contacts] = await Promise.all([
    getCourierDetail(id), getReportsFor({ kind: "motoboy", id }), getAuditFor("profile", id), getContactEvents({ courierId: id }),
  ]);
  const [actors, contactStores] = await Promise.all([
    getProfileNames([...audit.map((a) => a.actor_id), ...contacts.rows.map((c) => c.actor_id)]),
    getStoreNamesAdmin(contacts.rows.map((c) => c.actor_store_id)),
  ]);
  const skills = Array.isArray(courier?.skills) ? (courier.skills as string[]) : [];

  return (
    <div className="flex flex-col gap-6">
      <BackLink href="/admin/motoboys" label="Motoboys" />
      <PageHeader title={profile.full_name} description={`Motoboy · cadastro em ${fmtDate(profile.created_at, false)}`} action={<StatusPill status={profile.status} />} />

      <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
        <div className="flex flex-col gap-6">
          <Section title="Conta">
            <DetailList items={[
              ["Nome completo", profile.full_name], ["Telefone", profile.phone ?? "—"],
              ["Situação", <StatusPill key="s" status={profile.status} />], ["Atualizado em", fmtDate(profile.updated_at)],
              ["Data de nascimento", birthDate ? fmtDate(`${birthDate}T12:00:00`, false) : "—"],
            ]} />
          </Section>
          <Section title="Perfil profissional">
            {courier ? (
              <DetailList items={[
                ["Nome de exibição", courier.display_name], ["Região", `${courier.neighborhood}, ${courier.city}/${courier.state}`],
                ["Disponibilidade", courier.is_available ? "Disponível" : "Indisponível"],
                ["Disponibilidade alterada", fmtDate(courier.availability_changed_at)],
                ["Contato visível", [courier.show_phone && "Telefone", courier.show_whatsapp && "WhatsApp"].filter(Boolean).join(" e ") || "Nenhum"],
                ["Filas ativas", String(activeQueues)],
                ["Habilidades", skills.length ? <span key="k" className="flex flex-wrap gap-1">{skills.map((s) => <Badge key={s}>{s}</Badge>)}</span> : "—"],
              ]} />
            ) : <p className="text-sm text-muted">Perfil profissional ainda não preenchido.</p>}
          </Section>
          <Section title="Contatos recebidos" description={`${contacts.total} solicitação(ões) registradas por request_contact.`}>
            <ContactEventsList rows={contacts.rows} total={contacts.total} people={actors} stores={contactStores} show="store" />
          </Section>
          <Section title="Denúncias contra este motoboy"><ReportsMini rows={reports} /></Section>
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
