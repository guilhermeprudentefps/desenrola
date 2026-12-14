import type { Metadata } from "next";
import { CreditCard } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Notice } from "@/components/ui/notice";
import { DemoNotice } from "@/features/demo/demo-notice";

export const metadata: Metadata = { title: "Pagamentos — Demonstração" };

export default function Page() {
  return (
    <>
      <PageHeader title="Planos e pagamentos" description="Acompanhe a situação da contratação no DESENROLA." />
      <DemoNotice>Esta página é demonstrativa e não acessa informações de cobrança.</DemoNotice>
      <Notice tone="warning" title="Pagamentos ainda não disponíveis">
        A contratação e a cobrança online ainda estão em preparação. Nenhum valor será cobrado nesta demonstração.
      </Notice>
      <div className="mt-6 rounded-card border border-line bg-white p-5 text-sm text-muted shadow-card sm:p-6">
        <p className="flex items-center gap-2 font-semibold text-ink"><CreditCard className="size-4 text-brand" aria-hidden /> O que isso significa</p>
        <p className="mt-2">Os planos exibidos no site são apenas referência. Esta demonstração não cria assinatura nem processa pagamento.</p>
      </div>
    </>
  );
}
