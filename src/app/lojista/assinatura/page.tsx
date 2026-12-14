import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PageHeader } from "@/components/layout/page-header";
import { getCurrentStore } from "@/features/account/queries";
import { getMyBilling } from "@/features/billing/queries";
import { SubscriptionOverview } from "@/features/billing/subscription-overview";
import { requireRole } from "@/lib/auth/dal";
import { ONBOARDING_ROUTE } from "@/lib/auth/routes";

export const metadata: Metadata = { title: "Assinatura — Lojista" };

export default async function Page() {
  await requireRole("lojista");
  const { stores, current } = await getCurrentStore();
  if (!current) redirect(ONBOARDING_ROUTE);
  const data = await getMyBilling();
  return (
    <>
      <PageHeader title="Assinatura" description="Situação do plano, recursos liberados e histórico de cobrança das suas lojas." />
      <SubscriptionOverview
        currentStoreId={current.id}
        stores={stores.map((s) => ({ id: s.id, name: s.name, paid: s.paid, plan: s.plan, periodEnd: s.periodEnd }))}
        data={data}
      />
    </>
  );
}
