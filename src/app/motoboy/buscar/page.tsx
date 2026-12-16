import type { Metadata } from "next";
import { Search, SearchX, UserRoundSearch } from "lucide-react";
import { redirect } from "next/navigation";
import { PublicStoreCard } from "@/features/stores/public-store-card";
import { PageHeader } from "@/components/layout/page-header";
import { Button, ButtonLink } from "@/components/ui/button";
import { EmptyState, ErrorState } from "@/components/ui/states";
import { InputField } from "@/components/ui/field";
import { getMyCourierProfile } from "@/features/account/queries";
import { signStoreMedia } from "@/features/stores/media-queries";
import { requireRole } from "@/lib/auth/dal";
import { ONBOARDING_ROUTE } from "@/lib/auth/routes";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Buscar lojas — Motoboy" };

const PAGE_SIZE = 24;
const inputValue = (value: string | string[] | undefined, max = 80) =>
  typeof value === "string" ? value.trim().slice(0, max) : "";
const likeTerm = (value: string) => value.replace(/[\\%_]/g, "\\$&");
type PublicStore = {
  id: string;
  name: string;
  description: string | null;
  logo_path: string | null;
  state: string;
  city: string;
  neighborhood: string;
  is_searching: boolean;
};

function hasPublicStoreFields(store: { id: string | null; name: string | null; state: string | null; city: string | null; neighborhood: string | null; is_searching: boolean | null }): store is typeof store & PublicStore {
  return Boolean(store.id && store.name && store.state && store.city && store.neighborhood && store.is_searching !== null);
}

export default async function Page({ searchParams }: PageProps<"/motoboy/buscar">) {
  const { profile } = await requireRole("motoboy");
  const courier = await getMyCourierProfile(profile.id);
  if (!courier) redirect(ONBOARDING_ROUTE);

  const params = await searchParams;
  const city = inputValue(params.cidade) || courier.city;
  const neighborhood = inputValue(params.bairro);
  const onlySearching = params.procurando === "1";
  const page = Math.max(0, Math.min(100, Number.parseInt(inputValue(params.pagina, 4) || "0", 10) || 0));

  const supabase = await createClient();
  let query = supabase
    .from("public_stores")
    .select("id, name, description, logo_path, state, city, neighborhood, is_searching")
    .ilike("city", `%${likeTerm(city)}%`)
    .order("is_searching", { ascending: false })
    .order("name", { ascending: true })
    .range(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);
  if (neighborhood) query = query.ilike("neighborhood", `%${likeTerm(neighborhood)}%`);
  if (onlySearching) query = query.eq("is_searching", true);

  const { data, error } = await query;
  if (error) console.error(`[busca lojas] erro ${error.code ?? "desconhecido"}`);

  const pageRows = (data ?? []).filter(hasPublicStoreFields);
  const hasMore = pageRows.length > PAGE_SIZE;
  const stores = pageRows.slice(0, PAGE_SIZE);
  const ids = stores.map((store) => store.id);
  const { data: photos, error: photosError } = ids.length > 0
    ? await supabase.from("store_photos").select("id, store_id, storage_path, position").in("store_id", ids).order("position")
    : { data: [], error: null };

  if (photosError) console.error(`[busca lojas] mídia indisponível: ${photosError.code ?? "desconhecido"}`);
  const photoRows = photos ?? [];
  const mediaUrls = await signStoreMedia([
    ...stores.map((store) => store.logo_path).filter((path): path is string => Boolean(path)),
    ...photoRows.map((photo) => photo.storage_path),
  ]);
  const pageHref = (nextPage: number) => {
    const search = new URLSearchParams({ cidade: city, ...(neighborhood && { bairro: neighborhood }), ...(onlySearching && { procurando: "1" }), pagina: String(nextPage) });
    return `/motoboy/buscar?${search.toString()}`;
  };

  return (
    <>
      <PageHeader title="Buscar lojas" description="Encontre lojas da sua região e veja quem está procurando motoboys." />

      <form role="search" method="get" className="mb-6 grid gap-3 rounded-card border border-line bg-white p-4 shadow-card sm:grid-cols-2 lg:grid-cols-[1fr_1fr_auto_auto] lg:items-end">
        <InputField label="Cidade" name="cidade" defaultValue={city} placeholder="Ex.: Campinas" required />
        <InputField label="Bairro" name="bairro" defaultValue={neighborhood} placeholder="Todos os bairros" />
        <label className="flex min-h-12 items-center gap-2 text-sm font-medium sm:col-span-2 lg:col-span-1">
          <input type="checkbox" name="procurando" value="1" defaultChecked={onlySearching} className="size-4 accent-brand" />
          Procurando motoboys
        </label>
        <Button type="submit" className="sm:col-span-2 lg:col-span-1"><Search className="size-4" aria-hidden /> Buscar</Button>
      </form>

      {error || photosError ? (
        <div className="rounded-card border border-line bg-white">
          <ErrorState icon={SearchX} title="Não foi possível carregar as lojas" description="Confira sua conexão e tente novamente." action={<ButtonLink href={pageHref(page)} variant="secondary">Tentar novamente</ButtonLink>} />
        </div>
      ) : stores.length === 0 ? (
        <div className="rounded-card border border-line bg-white">
          <EmptyState icon={UserRoundSearch} title="Nenhuma loja encontrada" description="Tente outra cidade ou bairro, ou desmarque o filtro de lojas procurando motoboys." />
        </div>
      ) : (
        <>
          <p className="mb-4 text-sm text-muted" aria-live="polite">{stores.length} {stores.length === 1 ? "loja encontrada" : "lojas encontradas"}{hasMore ? " nesta página" : ""}</p>
          <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {stores.map((store) => {
              const storePhotos = photoRows.filter((photo) => photo.store_id === store.id).slice(0, 4);
              const logoUrl = store.logo_path ? mediaUrls.get(store.logo_path) : undefined;
              const photoUrls = storePhotos.flatMap((photo) => { const url = mediaUrls.get(photo.storage_path); return url ? [{ id: photo.id, url }] : []; });
              return (
                <li key={store.id}>
                  <PublicStoreCard store={store} logoUrl={logoUrl} photoUrls={photoUrls} />
                </li>
              );
            })}
          </ul>
          {(page > 0 || hasMore) && (
            <nav aria-label="Paginação da busca" className="mt-6 flex justify-between gap-3">
              {page > 0 ? <ButtonLink href={pageHref(page - 1)} variant="ghost" size="sm">Anterior</ButtonLink> : <span />}
              {hasMore && <ButtonLink href={pageHref(page + 1)} variant="secondary" size="sm">Próxima página</ButtonLink>}
            </nav>
          )}
        </>
      )}
      <p className="mt-6 text-xs text-muted">A busca mostra somente lojas públicas. Telefones, WhatsApp e dados dos responsáveis não são exibidos aqui.</p>
    </>
  );
}
