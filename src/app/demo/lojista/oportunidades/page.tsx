import type { Metadata } from "next";
import { Plus } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { ButtonLink } from "@/components/ui/button";
import { DemoNotice } from "@/features/demo/demo-notice";
import { PublishedList } from "@/features/lojista/published-list";

export const metadata: Metadata = { title: "Oportunidades — Lojista" };

export default function Page() {
  return (
    <>
      <PageHeader
        title="Oportunidades publicadas"
        description="Oportunidades da loja ativa. Encerradas e expiradas não reabrem; republicar cria uma nova."
        action={<ButtonLink href="/demo/lojista/oportunidades/nova"><Plus className="size-4" aria-hidden /> Nova oportunidade</ButtonLink>}
      />
      <DemoNotice />
      <PublishedList />
    </>
  );
}
