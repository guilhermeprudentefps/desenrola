import type { Metadata } from "next";
import { Heart, History } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { ButtonLink } from "@/components/ui/button";
import { Card, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/states";
import { getMyInterests } from "@/features/interests/queries";
import { LeaveQueueButton } from "@/features/interests/live-browser";
import { requireRole } from "@/lib/auth/dal";

export const metadata: Metadata = { title: "Interesses — Motoboy" };

const date = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short" });

export default async function Page() {
  const { profile } = await requireRole("motoboy");
  const interests = await getMyInterests(profile.id);
  const active = interests.filter((i) => !i.removed_at);
  const past = interests.filter((i) => i.removed_at);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Filas de interesse" description="Lojas em que você demonstrou interesse. Você é avisado quando elas publicam novas oportunidades." />
      {active.length === 0 ? (
        <div className="rounded-card border border-line bg-white">
          <EmptyState
            icon={Heart}
            title="Você não está em nenhuma fila"
            description="Abra uma oportunidade e toque em “Tenho interesse” para entrar na fila da loja."
            action={<ButtonLink href="/motoboy/oportunidades" size="sm">Ver oportunidades</ButtonLink>}
          />
        </div>
      ) : (
        <ul className="grid gap-3 md:grid-cols-2">
          {active.map((i) => (
            <li key={i.id}>
              <Card className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate font-semibold">{i.storeName ?? "Loja indisponível no momento"}</p>
                  <p className="text-xs text-muted">Na fila desde {date.format(new Date(i.created_at))}</p>
                </div>
                <LeaveQueueButton storeId={i.store_id} />
              </Card>
            </li>
          ))}
        </ul>
      )}
      {past.length > 0 && (
        <Card className="flex flex-col gap-3">
          <CardTitle className="flex items-center gap-2"><History className="size-5 text-brand" aria-hidden /> Histórico</CardTitle>
          <ul className="flex flex-col divide-y divide-line text-sm">
            {past.map((i) => (
              <li key={i.id} className="flex flex-wrap justify-between gap-2 py-2">
                <span className="font-medium">{i.storeName ?? "Loja indisponível"}</span>
                <span className="text-xs text-muted">{date.format(new Date(i.created_at))} → saiu em {date.format(new Date(i.removed_at!))}</span>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
