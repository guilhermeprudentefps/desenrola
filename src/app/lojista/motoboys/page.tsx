import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { MapPin, Search, SearchX } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Button, ButtonLink } from "@/components/ui/button";
import { InputField } from "@/components/ui/field";
import { EmptyState } from "@/components/ui/states";
import { getCurrentStore } from "@/features/account/queries";
import { ContactActions } from "@/features/contacts/contact-actions";
import { signCourierPhotos } from "@/features/courier/queries";
import { CourierCard, type CourierCardData } from "@/features/couriers/courier-card";
import { BillingGate } from "@/features/lojista/billing-gate";
import { CourierMapResults, type MapCourier } from "@/features/lojista/courier-map-results";
import { requireRole } from "@/lib/auth/dal";
import { ONBOARDING_ROUTE } from "@/lib/auth/routes";
import { searchCouriersNearby } from "@/lib/supabase/geo-rpc";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Motoboys — Lojista" };

const PAGE = 24;
const one = (v: string | string[] | undefined) => (typeof v === "string" ? v.trim().slice(0, 80) : "");

/**
 * Busca real (`search_couriers`): cidade obrigatória, bairro opcional; exige acesso pago no banco.
 * Acima dela, com a migration `20261217000100_geo_ranking` aplicada, o mapa de disponíveis em até
 * 30 km da loja ativa (`search_couriers_nearby`). Sem a migration, a seção não aparece.
 */
export default async function Page({ searchParams }: PageProps<"/lojista/motoboys">) {
  await requireRole("lojista");
  const { stores, current: store } = await getCurrentStore();
  if (!store) redirect(ONBOARDING_ROUTE);
  if (!stores.some((s) => s.paid)) {
    return (
      <>
        <PageHeader title="Buscar motoboys" description="Motoboys por cidade e bairro, com disponibilidade em tempo real." />
        <BillingGate action="buscar motoboys" storeCount={stores.length} storesHref="/lojista/lojas" />
      </>
    );
  }

  const sp = await searchParams;
  const city = one(sp.cidade) || store.city;
  const neighborhood = one(sp.bairro);
  const onlyAvailable = sp.disponiveis === "1";
  const page = Math.max(0, Math.min(50, Number.parseInt(one(sp.pagina) || "0", 10) || 0));

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("search_couriers", {
    p_state: store.state, p_city: city, p_neighborhood: neighborhood || undefined,
    p_only_available: onlyAvailable, p_limit: PAGE + 1, p_offset: page * PAGE,
  });
  if (error) console.error(`[busca] erro ${error.code ?? "desconhecido"}`);
  // Mapa de 30 km só na primeira página da busca e só para loja com acesso pago (o banco confere de novo).
  const nearby = page === 0 && store.paid ? await searchCouriersNearby(supabase, store.id) : null;
  if (nearby?.status === "error") console.error(`[busca 30 km] erro ${nearby.code}`);
  const nearbyRows = nearby?.status === "ok" ? nearby.data ?? [] : null;
  const nearbyPhotos = nearbyRows ? await signCourierPhotos(nearbyRows.map((c) => c.photo_path)) : new Map<string, string>();
  const mapCouriers: MapCourier[] = (nearbyRows ?? []).map((c) => ({
    id: c.user_id, displayName: c.display_name, age: c.age, photoUrl: c.photo_path ? nearbyPhotos.get(c.photo_path) ?? null : null,
    neighborhood: c.neighborhood, city: c.city, state: c.state, servedNeighborhoods: c.served_neighborhoods ?? [], skills: c.skills ?? [],
    hasPhone: c.has_phone, hasWhatsapp: c.has_whatsapp,
    distanceKm: c.distance_km === null ? null : Number(c.distance_km),
    position: c.lat !== null && c.lng !== null ? { lat: c.lat, lng: c.lng } : null,
  }));
  const nearbyOrigin = nearbyRows?.[0] && nearbyRows[0].origin_lat !== null && nearbyRows[0].origin_lng !== null
    ? { lat: nearbyRows[0].origin_lat, lng: nearbyRows[0].origin_lng } : null;
  const rows = (data ?? []) as CourierCardData[];
  const results = rows.slice(0, PAGE);
  const hasMore = rows.length > PAGE;
  const photos = await signCourierPhotos(results.map((c) => c.photo_path));
  const qs = (p: number) => `?${new URLSearchParams({ cidade: city, ...(neighborhood && { bairro: neighborhood }), ...(onlyAvailable && { disponiveis: "1" }), pagina: String(p) })}`;

  return (
    <>
      <PageHeader title="Buscar motoboys" description={`Região da loja ativa: ${store.state}. Disponíveis aparecem primeiro.`} action={<ButtonLink href="/lojista/regiao" variant="ghost" size="sm"><MapPin className="size-4" aria-hidden /> Motoboys por bairro</ButtonLink>} />
      {nearbyRows && (
        <CourierMapResults
          couriers={mapCouriers}
          origin={nearbyOrigin}
          originPrecision={nearbyRows[0]?.origin_precision ?? null}
          storeName={store.name}
          storeNeighborhood={store.neighborhood}
        />
      )}
      {nearbyRows && <h2 className="mb-3 text-lg font-bold">Buscar por cidade e bairro</h2>}
      <form role="search" method="get" className="mb-6 grid gap-3 rounded-card border border-line bg-white p-4 shadow-card min-[360px]:grid-cols-2 md:grid-cols-[1fr_1fr_auto_auto] md:items-end">
        <InputField label={`Cidade (${store.state})`} name="cidade" defaultValue={city} required />
        <InputField label="Bairro" name="bairro" defaultValue={neighborhood} placeholder="Todos os bairros" />
        <label className="flex items-center gap-2 py-3 text-sm font-medium min-[360px]:col-span-2 md:col-span-1">
          <input type="checkbox" name="disponiveis" value="1" defaultChecked={onlyAvailable} className="size-4 accent-brand" /> Só disponíveis agora
        </label>
        <Button type="submit" className="min-[360px]:col-span-2 md:col-span-1"><Search className="size-4" aria-hidden /> Buscar</Button>
      </form>

      {error ? (
        <div className="rounded-card border border-line bg-white"><EmptyState icon={SearchX} title="Busca indisponível" description="Não foi possível buscar agora. Confira se a assinatura está ativa e tente de novo." /></div>
      ) : results.length === 0 ? (
        <div className="rounded-card border border-line bg-white"><EmptyState icon={SearchX} title="Nenhum motoboy nesta região" description="Tente outro bairro ou desligue o filtro de disponibilidade." /></div>
      ) : (
        <>
          <p className="mb-4 text-sm font-medium" aria-live="polite">
            {results.length} {results.length === 1 ? "motoboy" : "motoboys"} nesta página
            <span className="text-muted"> · {results.filter((c) => c.is_available).length} disponíveis agora</span>
          </p>
          <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {results.map((c) => (
              <li key={c.user_id}>
                <CourierCard
                  courier={c}
                  photoUrl={c.photo_path ? photos.get(c.photo_path) : null}
                  href={`/lojista/motoboys/${c.user_id}`}
                  actions={<ContactActions courierId={c.user_id} courierName={c.display_name} hasWhatsapp={c.has_whatsapp} hasPhone={c.has_phone} context="busca" compact />}
                />
              </li>
            ))}
          </ul>
          <div className="mt-6 flex justify-between gap-3">
            {page > 0 ? <ButtonLink href={qs(page - 1)} variant="ghost" size="sm">Anterior</ButtonLink> : <span />}
            {hasMore && <ButtonLink href={qs(page + 1)} variant="secondary" size="sm">Próxima página</ButtonLink>}
          </div>
        </>
      )}
      <p className="mt-6 text-xs text-muted">Cada solicitação de contato fica registrada com data, hora, loja e canal. O número só aparece nos canais que o motoboy autorizou.</p>
    </>
  );
}
