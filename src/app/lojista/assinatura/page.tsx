import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PageHeader } from "@/components/layout/page-header";
import { getCurrentStore } from "@/features/account/queries";
import { getMyBilling } from "@/features/billing/queries";
import { SubscriptionOverview } from "@/features/billing/subscription-overview";
import { requireRole } from "@/lib/auth/dal";
import { ONBOARDING_ROUTE } from "@/lib/auth/routes";

export const metadata: Metadata = { title: "Planos e assinatura — Lojista" };

export default async function Page() {
  await requireRole("lojista");
  const { stores, current } = await getCurrentStore();
  if (!current) redirect(ONBOARDING_ROUTE);
  const data = await getMyBilling();
  return (
    <>
      <PageHeader title="Planos e assinatura" description="Situação do plano de cada loja, planos disponíveis e histórico de cobrança." />
      <SubscriptionOverview
        currentStoreId={current.id}
        stores={stores.map((s) => ({ id: s.id, name: s.name, paid: s.paid, accessStatus: s.accessStatus, plan: s.plan, periodEnd: s.periodEnd, demoUntil: s.demoUntil, trialUntil: s.trialUntil }))}
        data={data}
      />
    </>
  );
}
