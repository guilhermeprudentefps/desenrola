import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/page-header";
import { OpportunityForm } from "@/features/lojista/opportunity-form";

export const metadata: Metadata = { title: "Criar oportunidade — Demonstração" };

export default function Page() {
  return (
    <>
      <PageHeader title="Criar oportunidade" description="Motoboys da região veem a oportunidade com a remuneração informada. Nesta demonstração, a publicação vale só nesta sessão." />
      <OpportunityForm />
    </>
  );
}
