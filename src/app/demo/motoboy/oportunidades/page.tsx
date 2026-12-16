import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/page-header";
import { DemoNotice } from "@/features/demo/demo-notice";
import { OpportunityBrowser } from "@/features/motoboy/opportunity-browser";

export const metadata: Metadata = { title: "Oportunidades — Motoboy" };

export default function Page() {
  return (
    <>
      <PageHeader title="Oportunidades" description="Oportunidades fixas e freelancer publicadas por lojas da sua região." />
      <DemoNotice />
      <OpportunityBrowser />
    </>
  );
}
