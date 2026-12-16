import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Users } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/states";
import { getCurrentStore } from "@/features/account/queries";
import { ContactActions } from "@/features/contacts/contact-actions";
import { signCourierPhotos } from "@/features/courier/queries";
import { CourierCard } from "@/features/couriers/courier-card";
import { getStoreQueue } from "@/features/interests/queries";
import { BillingGate } from "@/features/lojista/billing-gate";
import { getStoreOpportunities } from "@/features/opportunities/queries";
import { requireRole } from "@/lib/auth/dal";
import { ONBOARDING_ROUTE } from "@/lib/auth/routes";
import { cn } from "@/lib/utils/cn";
import { formatRelativeTime } from "@/lib/utils/text";

export const metadata: Metadata = { title: "Interessados — Lojista" };

/**
 * Fila de interesse da loja, com filtro pela vaga de origem (`interests.source_opportunity_id`).
 * A fila é da LOJA: o motoboy continua na fila mesmo que a vaga de origem seja encerrada.
 */
export default async function Page({ searchParams }: PageProps<"/lojista/interessados">) {
  await requireRole("lojista");
  const { stores, current: store } = await getCurrentStore();
  if (!store) redirect(ONBOARDING_ROUTE);

  const header = <PageHeader title="Interessados" description={`Motoboys na fila de interesse de ${store.name}. A fila não tem prioridade por ordem de entrada, e demonstrar interesse não é contratação.`} />;
  if (!store.paid) return <>{header}<BillingGate storeName={store.name} action="ver os interessados" storeCount={stores.length} storesHref="/lojista/lojas" /></>;

  const { vaga } = await searchParams;
  const [queue, opportunities] = await Promise.all([getStoreQueue(store.id), getStoreOpportunities(store.id, store.name)]);
  const photos = await signCourierPhotos(queue.map((q) => q.card?.photo_path));
  const counts = new Map<string, number>();
  for (const q of queue) if (q.source_opportunity_id) counts.set(q.source_opportunity_id, (counts.get(q.source_opportunity_id) ?? 0) + 1);
  const withQueue = opportunities.filter((o) => counts.has(o.id));
  const selected = typeof vaga === "string" ? withQueue.find((o) => o.id === vaga) : undefined;
  const list = selected ? queue.filter((q) => q.source_opportunity_id === selected.id) : queue;
  const chip = (active: boolean) => cn("shrink-0 rounded-full border px-3 py-1.5 text-sm font-medium transition-colors", active ? "border-ink bg-ink text-white" : "border-line bg-white text-ink/80 hover:border-ink/40");

  return (
    <>
      {header}
      {withQueue.length > 0 && (
        <nav aria-label="Filtrar por oportunidade" className="-mx-4 mb-5 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
          <Link href="/lojista/interessados" className={chip(!selected)} aria-current={!selected ? "page" : undefined}>Todos ({queue.length})</Link>
          {withQueue.map((o) => (
            <Link key={o.id} href={`/lojista/interessados?vaga=${o.id}`} className={chip(selected?.id === o.id)} aria-current={selected?.id === o.id ? "page" : undefined}>
              {o.shift} ({counts.get(o.id)}){o.status !== "aberta" && <span className="ml-1 opacity-70">· {o.status}</span>}
            </Link>
          ))}
        </nav>
      )}
      {list.length === 0 ? (
        <div className="rounded-card border border-line bg-white">
          <EmptyState
            icon={Users}
            title="Ninguém na fila ainda"
            description="Motoboys entram na fila ao demonstrar interesse nas suas oportunidades."
            action={<ButtonLink href="/lojista/oportunidades" size="sm" variant="outline">Ver oportunidades</ButtonLink>}
          />
        </div>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {list.map((q) => {
            if (!q.card) return null;
            const origin = q.source_opportunity_id ? opportunities.find((o) => o.id === q.source_opportunity_id) : undefined;
            return (
              <li key={q.id}>
                <CourierCard
                  courier={q.card}
                  photoUrl={q.card.photo_path ? photos.get(q.card.photo_path) : null}
                  href={`/lojista/motoboys/${q.card.user_id}?origem=fila`}
                  footer={<span className="text-xs text-muted">Entrou {formatRelativeTime(q.created_at)}{origin ? ` · via “${origin.shift}”` : ""}</span>}
                  actions={<ContactActions courierId={q.card.user_id} courierName={q.card.display_name} hasWhatsapp={q.card.has_whatsapp} hasPhone={q.card.has_phone} context="fila_interesse" compact />}
                />
              </li>
            );
          })}
        </ul>
      )}
      {queue.some((q) => !q.card) && <p className="mt-4 text-xs text-muted">Alguns interessados não aparecem porque a conta deles não está ativa.</p>}
    </>
  );
}
