import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/page-header";
import { DemoNotice } from "@/features/demo/demo-notice";
import { OpportunityForm } from "@/features/lojista/opportunity-form";

export const metadata: Metadata = { title: "Publicar oportunidade — Lojista" };

export default function Page() {
  return (
    <>
      <PageHeader title="Publicar oportunidade" description="Motoboys da região veem a oportunidade com a remuneração informada." />
      <DemoNotice>A publicação vale só nesta sessão e não é enviada ao servidor.</DemoNotice>
      <OpportunityForm />
    </>
  );
}
