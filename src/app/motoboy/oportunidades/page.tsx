import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PageHeader } from "@/components/layout/page-header";
import { getMyCourierProfile } from "@/features/account/queries";
import { getActiveQueueStoreIds } from "@/features/interests/queries";
import { LiveOpportunityBrowser } from "@/features/interests/live-browser";
import { getOpenOpportunities } from "@/features/opportunities/queries";
import { requireRole } from "@/lib/auth/dal";
import { ONBOARDING_ROUTE } from "@/lib/auth/routes";

export const metadata: Metadata = { title: "Oportunidades — Motoboy" };

export default async function Page() {
  const { profile } = await requireRole("motoboy");
  const courier = await getMyCourierProfile(profile.id);
  if (!courier) redirect(ONBOARDING_ROUTE);
  const [opportunities, queue] = await Promise.all([
    getOpenOpportunities({ state: courier.state, city: courier.city }),
    getActiveQueueStoreIds(profile.id),
  ]);

  return (
    <>
      <PageHeader title="Oportunidades" description={`Oportunidades abertas em ${courier.city}/${courier.state}. Para mudar a cidade, edite sua região no perfil.`} />
      <LiveOpportunityBrowser opportunities={opportunities} queueStoreIds={queue} regionLabel={`${courier.city}/${courier.state}`} />
    </>
  );
}
