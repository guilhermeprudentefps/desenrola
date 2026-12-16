import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, MapPin, MessageCircle, Phone, ShieldCheck } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Avatar } from "@/components/ui/avatar";
import { StatusBadge } from "@/components/ui/badge";
import { Card, CardTitle } from "@/components/ui/card";
import { getCurrentStore } from "@/features/account/queries";
import { ContactActions } from "@/features/contacts/contact-actions";
import { signCourierPhotos } from "@/features/courier/queries";
import type { CourierCardData } from "@/features/couriers/courier-card";
import { BillingGate } from "@/features/lojista/billing-gate";
import { requireRole } from "@/lib/auth/dal";
import { ONBOARDING_ROUTE } from "@/lib/auth/routes";
import { createClient } from "@/lib/supabase/server";
import { formatRelativeTime } from "@/lib/utils/text";

export const metadata: Metadata = { title: "Perfil do motoboy — Lojista" };

const isUuid = (v: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);

/** Perfil do motoboy para o lojista (`get_courier_card`: exige acesso pago; nunca expõe data de nascimento). */
export default async function Page({ params, searchParams }: PageProps<"/lojista/motoboys/[id]">) {
  await requireRole("lojista");
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  if (!isUuid(id)) notFound();
  const { stores, current: store } = await getCurrentStore();
  if (!store) redirect(ONBOARDING_ROUTE);
  const fromQueue = sp.origem === "fila";
  const back = fromQueue ? { href: "/lojista/interessados", label: "Interessados" } : { href: "/lojista/motoboys", label: "Buscar motoboys" };
  const backLink = <Link href={back.href} className="inline-flex items-center gap-1 text-sm font-medium text-muted hover:text-ink"><ArrowLeft className="size-4" aria-hidden /> {back.label}</Link>;

  if (!stores.some((s) => s.paid)) {
    return (
      <div className="flex flex-col gap-6">
        {backLink}
        <PageHeader title="Perfil do motoboy" />
        <BillingGate action="ver perfis e solicitar contato" storeCount={stores.length} storesHref="/lojista/lojas" />
      </div>
    );
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("get_courier_card", { p_user_id: id });
  if (error) console.error(`[perfil motoboy] erro ${error.code ?? "desconhecido"}`);
  const c = (data?.[0] ?? null) as CourierCardData | null;
  if (!c) notFound();
  const photoUrl = c.photo_path ? (await signCourierPhotos([c.photo_path])).get(c.photo_path) ?? null : null;

  return (
    <div className="flex flex-col gap-6">
      {backLink}
      <PageHeader title={c.display_name} description={`${c.neighborhood}, ${c.city}/${c.state}`} />

      <div className="grid gap-6 lg:grid-cols-[1fr_22rem]">
        <Card className="flex flex-col gap-5">
          <div className="flex items-center gap-4">
            <Avatar name={c.display_name} src={photoUrl} online={c.is_available} size="lg" />
            <div className="min-w-0">
              <p className="text-lg font-bold">{c.display_name}</p>
              <p className="text-sm text-muted">{c.age !== null ? `${c.age} anos` : "Idade não informada"}</p>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <StatusBadge active={c.is_available} activeLabel="Disponível agora" inactiveLabel="Indisponível" />
                <span className="text-xs text-muted">desde {formatRelativeTime(c.availability_changed_at)}</span>
              </div>
            </div>
          </div>
          <dl className="grid gap-4 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wide text-muted">Região</dt>
              <dd className="mt-1 flex items-center gap-1.5 font-medium"><MapPin className="size-4 text-brand" aria-hidden /> {c.neighborhood}, {c.city}/{c.state}</dd>
            </div>
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wide text-muted">Canais autorizados</dt>
              <dd className="mt-1 flex flex-wrap gap-3 font-medium">
                {c.has_whatsapp && <span className="flex items-center gap-1.5"><MessageCircle className="size-4 text-status-700" aria-hidden /> WhatsApp</span>}
                {c.has_phone && <span className="flex items-center gap-1.5"><Phone className="size-4" aria-hidden /> Telefone</span>}
                {!c.has_whatsapp && !c.has_phone && <span className="text-muted">Nenhum</span>}
              </dd>
            </div>
          </dl>
          <div>
            <h2 className="text-xs font-semibold uppercase tracking-wide text-muted">Habilidades</h2>
            {c.skills.length > 0 ? (
              <ul className="mt-2 flex flex-wrap gap-1.5">
                {c.skills.map((s) => <li key={s} className="rounded-full bg-ice px-2.5 py-1 text-xs font-medium">{s}</li>)}
              </ul>
            ) : <p className="mt-1 text-sm text-muted">Nenhuma habilidade informada.</p>}
          </div>
        </Card>

        <Card className="flex h-fit flex-col gap-4 lg:sticky lg:top-6">
          <CardTitle>Falar com {c.display_name.split(" ")[0]}</CardTitle>
          <p className="text-sm text-muted">Contato em nome de <strong className="text-ink">{store.name}</strong>.</p>
          <ContactActions courierId={c.user_id} courierName={c.display_name} hasWhatsapp={c.has_whatsapp} hasPhone={c.has_phone} context={fromQueue ? "fila_interesse" : "perfil"} />
          <p className="flex items-start gap-2 border-t border-line pt-3 text-xs text-muted">
            <ShieldCheck className="mt-0.5 size-4 shrink-0" aria-hidden />
            O Desenrola não intermedeia a contratação. Combine os detalhes diretamente com o motoboy.
          </p>
        </Card>
      </div>
    </div>
  );
}
