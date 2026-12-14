import type { Metadata } from "next";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/layout/page-header";
import { StoreCreateForm } from "@/features/account/profile-forms";
import { requireRole } from "@/lib/auth/dal";

export const metadata: Metadata = { title: "Nova loja — Lojista" };

export default async function Page() {
  await requireRole("lojista");
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Nova loja" description="Cada loja tem região, canais e, se quiser, CNPJ próprios." />
      <Card className="max-w-2xl">
        <StoreCreateForm redirectTo="/lojista/lojas" note="O plano é contratado por loja, numa próxima etapa." />
      </Card>
    </div>
  );
}
