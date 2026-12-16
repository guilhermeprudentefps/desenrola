import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PageHeader } from "@/components/layout/page-header";
import { Notice } from "@/components/ui/notice";
import { getCurrentStore } from "@/features/account/queries";
import { ContactHistory } from "@/features/contacts/contact-history";
import { requireRole } from "@/lib/auth/dal";
import { ONBOARDING_ROUTE } from "@/lib/auth/routes";

export const metadata: Metadata = { title: "Contatos — Lojista" };

export default async function Page() {
  await requireRole("lojista");
  const { current: store } = await getCurrentStore();
  if (!store) redirect(ONBOARDING_ROUTE);

  return (
    <div className="flex flex-col gap-5">
      <PageHeader title="Contatos" description={`Motoboys que você contatou pelo Desenrola em nome de ${store.name}.`} />
      <Notice tone="info" title="Histórico deste aparelho">
        Todo pedido de contato fica registrado no servidor. Por enquanto, a lista abaixo mostra só os pedidos feitos neste aparelho;
        o histórico completo de todos os aparelhos depende de uma liberação ainda pendente. Números de telefone não são guardados aqui.
      </Notice>
      <ContactHistory storeId={store.id} />
    </div>
  );
}
