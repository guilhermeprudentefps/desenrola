import type { Metadata } from "next";
import { Suspense } from "react";
import { Plus } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { ButtonLink } from "@/components/ui/button";
import { DemoPublishedList } from "@/features/lojista/demo/demo-published-list";
import { PublishedList } from "@/features/lojista/published-list";

export const metadata: Metadata = { title: "Minhas oportunidades — Demonstração" };

export default function Page() {
  return (
    <>
      <PageHeader
        title="Minhas oportunidades"
        description="Oportunidades da loja ativa, por status. Encerradas e expiradas não reabrem; republicar cria uma nova."
        action={<ButtonLink href="/demo/lojista/oportunidades/nova"><Plus className="size-4" aria-hidden /> Criar oportunidade</ButtonLink>}
      />
      <Suspense fallback={<PublishedList />}><DemoPublishedList /></Suspense>
    </>
  );
}
