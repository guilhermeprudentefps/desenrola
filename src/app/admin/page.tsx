import type { Metadata } from "next";
import {
  AlertTriangle, Bike, BadgeCheck, Briefcase, Flag, Handshake, ListChecks, Store, UserPlus, UserRoundX, Users, Zap,
} from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Notice } from "@/components/ui/notice";
import { Stat } from "@/components/ui/stat";
import { getBillingAlerts, getOverviewMetrics, getProfileNames, listAudit, listReports, pageOf } from "@/features/admin/queries";
import { AuditTrail, ReportsMini, RowLink, Section } from "@/features/admin/ui";
import { requireRole } from "@/lib/auth/dal";

export const metadata: Metadata = { title: "Visão geral — Administração" };

const n = (v: number | null) => (v === null ? "—" : v.toLocaleString("pt-BR"));

/** Métricas reais (contagens via RLS de admin). "—" = leitura indisponível, nunca número inventado. */
export default async function Page() {
  await requireRole("admin");
  const first = pageOf("0");
  const [m, alerts, reports, audit] = await Promise.all([
    getOverviewMetrics(),
    getBillingAlerts(),
    listReports({ status: "", page: first, pendingOnly: true }),
    listAudit({ entity: "", action: "", page: first }),
  ]);
  const recentAudit = audit.rows.slice(0, 8);
  const actors = await getProfileNames(recentAudit.map((r) => r.actor_id));
  const billingIssues = (alerts.conflitos ?? 0) + (alerts.pagamentosConflito ?? 0) + (alerts.revisao ?? 0);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Visão geral" description="Dados reais da plataforma, lidos com a sua sessão de administrador." />

      {billingIssues > 0 && (
        <Notice tone="warning" title="Cobrança precisa de revisão" action={<RowLink href="/admin/assinaturas">Ver assinaturas</RowLink>}>
          {alerts.conflitos ?? 0} conflito(s) de assinatura, {alerts.pagamentosConflito ?? 0} de pagamento e {alerts.revisao ?? 0} assinatura(s) marcadas para revisão.
        </Notice>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat icon={Flag} label="Denúncias pendentes" value={n(m.denunciasAbertas)} hint="Abertas ou em análise" tone="brand" />
        <Stat icon={Bike} label="Motoboys" value={n(m.motoboys)} hint={`${n(m.motoboysAtivos)} com perfil completo`} />
        <Stat icon={Zap} label="Disponíveis agora" value={n(m.disponiveis)} />
        <Stat icon={Users} label="Lojistas" value={n(m.lojistas)} />
        <Stat icon={Store} label="Estabelecimentos" value={n(m.lojas)} />
        <Stat icon={BadgeCheck} label="Assinaturas ativas" value={n(m.assinaturasAtivas)} hint="Com período vigente" />
        <Stat icon={Briefcase} label="Oportunidades abertas" value={n(m.oportunidadesAbertas)} />
        <Stat icon={ListChecks} label="Interesses ativos" value={n(m.filasAtivas)} hint="Motoboys em filas" />
        <Stat icon={Handshake} label="Contatos (30 dias)" value={n(m.contatos30)} />
        <Stat icon={UserPlus} label="Cadastros (30 dias)" value={n(m.cadastros30)} />
        <Stat icon={UserRoundX} label="Contas suspensas" value={n(m.suspensos)} />
        <Stat icon={AlertTriangle} label="Alertas de cobrança" value={n(billingIssues)} />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Section title="Denúncias pendentes" description="Abertas ou em análise, das mais recentes." action={<RowLink href="/admin/denuncias">Ver todas</RowLink>}>
          <ReportsMini rows={reports.rows.slice(0, 6)} />
        </Section>
        <Section title="Auditoria recente" description="Ações registradas pelo banco." action={<RowLink href="/admin/auditoria">Ver tudo</RowLink>}>
          <AuditTrail rows={recentAudit} actors={actors} />
        </Section>
      </div>
    </div>
  );
}
