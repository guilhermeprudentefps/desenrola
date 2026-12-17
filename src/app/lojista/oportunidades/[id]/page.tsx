import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, History, Repeat, Users } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { ButtonLink } from "@/components/ui/button";
import { Card, CardDescription, CardTitle } from "@/components/ui/card";
import { getMyStores } from "@/features/account/queries";
import { CloseOpportunityButton, EditOpportunityForm } from "@/features/opportunities/live-forms";
import { OpportunityCard, OpportunityStatusBadge } from "@/features/opportunities/opportunity-card";
import { getOpportunity, getOpportunityRevisions, getStoreOpportunities, toOpportunity } from "@/features/opportunities/queries";
import { getInterestCountsByOpportunity } from "@/features/interests/queries";
import { PickupAddressForm } from "@/features/opportunities/pickup-form";
import { requireRole } from "@/lib/auth/dal";
import { getPickupAddress } from "@/lib/supabase/geo-rpc";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Oportunidade — Lojista" };

const fieldLabels: Record<string, string> = {
  state: "UF", city: "Cidade", neighborhood: "Bairro", modality: "Modalidade", shift: "Turno",
  remuneration: "Remuneração", pay_daily: "Diária", pay_per_km: "Valor por km", description: "Descrição",
  expires_at: "Prazo", status: "Status", closed_at: "Encerrada em",
};
const dateTime = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short" });
const show = (v: unknown) => (v === null || v === undefined || v === "" ? "—" : String(v));

export default async function Page({ params }: PageProps<"/lojista/oportunidades/[id]">) {
  await requireRole("lojista");
  const { id } = await params;
  const row = await getOpportunity(id);
  const store = row ? (await getMyStores()).find((s) => s.id === row.store_id) : undefined;
  if (!row || !store) notFound(); // só oportunidades das lojas do usuário

  const opportunity = toOpportunity(row, store.name);
  const [revisions, storeOpps, interestCounts] = await Promise.all([getOpportunityRevisions(id), getStoreOpportunities(store.id, store.name), store.paid ? getInterestCountsByOpportunity(store.id) : Promise.resolve({} as Record<string, number>)]);
  const interested = interestCounts[id] ?? 0;
  const root = opportunity.rootOpportunityId ?? opportunity.id;
  const chain = storeOpps.filter((o) => o.id === root || o.rootOpportunityId === root).sort((a, b) => a.publishedAt.localeCompare(b.publishedAt));
  const editable = opportunity.status === "aberta" && store.paid;
  // Endereço de retirada: só com a migration 20261217000100 aplicada (senão `unavailable` e o cartão some).
  const pickup = editable ? await getPickupAddress(await createClient(), opportunity.id) : null;

  return (
    <div className="flex flex-col gap-6">
      <Link href="/lojista/oportunidades" className="inline-flex items-center gap-1 text-sm font-medium text-muted hover:text-ink"><ArrowLeft className="size-4" aria-hidden /> Oportunidades</Link>
      <PageHeader
        title={opportunity.shift}
        description={`${store.name} · publicada em ${dateTime.format(new Date(opportunity.publishedAt))}${opportunity.closedAt ? ` · encerrada em ${dateTime.format(new Date(opportunity.closedAt))}` : ""}`}
        action={
          opportunity.status === "aberta"
            ? <CloseOpportunityButton id={opportunity.id} />
            : store.paid ? <ButtonLink href={`/lojista/oportunidades/nova?republicar=${opportunity.id}`} variant="secondary"><Repeat className="size-4" aria-hidden /> Republicar</ButtonLink> : undefined
        }
      />

      {store.paid && (
        <Link href={`/lojista/interessados?vaga=${opportunity.id}`} className="flex w-fit items-center gap-2 rounded-full border border-line bg-white px-4 py-2 text-sm font-semibold shadow-card hover:border-brand/50">
          <Users className="size-4 text-brand" aria-hidden />
          {interested === 0 ? "Nenhum motoboy entrou na fila por esta oportunidade" : `${interested} ${interested === 1 ? "motoboy entrou" : "motoboys entraram"} na fila por esta vaga`}
        </Link>
      )}

      {editable ? (
        <EditOpportunityForm
          id={opportunity.id}
          storeId={store.id}
          storeName={store.name}
          defaultValues={{
            modality: opportunity.modality, shift: opportunity.shift, remuneration: opportunity.remuneration,
            payDaily: opportunity.payDaily === null ? "" : opportunity.payDaily.toFixed(2).replace(".", ","),
            payPerKm: opportunity.payPerKm === null ? "" : opportunity.payPerKm.toFixed(2).replace(".", ","),
            description: opportunity.description, state: opportunity.state, city: opportunity.city, neighborhood: opportunity.neighborhood,
          }}
        />
      ) : (
        <div className="max-w-xl">
          <OpportunityCard opportunity={opportunity} showStore={false} />
          {opportunity.status === "aberta" && !store.paid && <p className="mt-3 text-sm text-muted">Editar exige assinatura ativa. Encerrar continua permitido.</p>}
        </div>
      )}

      {pickup?.status === "ok" && (
        <Card className="flex max-w-xl flex-col gap-4">
          <div>
            <CardTitle>Retirada</CardTitle>
            <CardDescription>Motoboys veem o endereço comercial da loja ao abrir a oportunidade. Informe outro local só se a retirada for em outro endereço.</CardDescription>
          </div>
          <PickupAddressForm opportunityId={opportunity.id} initial={pickup.data} />
        </Card>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="flex flex-col gap-4">
          <div>
            <CardTitle className="flex items-center gap-2"><History className="size-5 text-brand" aria-hidden /> Histórico de alterações</CardTitle>
            <CardDescription>Registrado automaticamente a cada edição ou mudança de status.</CardDescription>
          </div>
          {revisions.length === 0 ? (
            <p className="text-sm text-muted">Nenhuma alteração desde a publicação.</p>
          ) : (
            <ol className="flex flex-col gap-3">
              {revisions.map((r) => {
                const changes = Object.entries((r.changes ?? {}) as Record<string, { de: unknown; para: unknown }>).filter(([k]) => k in fieldLabels);
                return (
                  <li key={r.id} className="rounded-control border border-line p-3 text-sm">
                    <p className="text-xs font-semibold text-muted">{dateTime.format(new Date(r.changed_at))}</p>
                    <ul className="mt-1 flex flex-col gap-1">
                      {changes.map(([k, v]) => (
                        <li key={k}><span className="font-medium">{fieldLabels[k]}:</span> <span className="text-muted line-through">{show(v.de)}</span> → {show(v.para)}</li>
                      ))}
                    </ul>
                  </li>
                );
              })}
            </ol>
          )}
        </Card>

        <Card className="flex flex-col gap-4">
          <div>
            <CardTitle className="flex items-center gap-2"><Repeat className="size-5 text-brand" aria-hidden /> Republicações</CardTitle>
            <CardDescription>Cada republicação é uma nova oportunidade ligada à original.</CardDescription>
          </div>
          {chain.length <= 1 ? (
            <p className="text-sm text-muted">Esta oportunidade não tem republicações.</p>
          ) : (
            <ol className="flex flex-col gap-2">
              {chain.map((o, i) => (
                <li key={o.id} className="flex items-center justify-between gap-3 rounded-control border border-line p-3 text-sm">
                  <span>
                    <span className="font-medium">{i === 0 ? "Original" : `Republicação ${i}`}</span>
                    <span className="ml-2 text-xs text-muted">{dateTime.format(new Date(o.publishedAt))}</span>
                  </span>
                  <span className="flex items-center gap-2">
                    <OpportunityStatusBadge status={o.status} />
                    {o.id !== opportunity.id && <Link href={`/lojista/oportunidades/${o.id}`} className="text-xs font-semibold text-brand hover:text-brand-700">Abrir</Link>}
                  </span>
                </li>
              ))}
            </ol>
          )}
        </Card>
      </div>
    </div>
  );
}
