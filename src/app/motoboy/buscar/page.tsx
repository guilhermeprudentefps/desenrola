import type { Metadata } from "next";
import { FilterX, Search, SearchX, UserRoundSearch } from "lucide-react";
import { redirect } from "next/navigation";
import { PublicStoreCard } from "@/features/stores/public-store-card";
import { StoreMapResults, type MapStore } from "@/features/motoboy/store-map-results";
import { PageHeader } from "@/components/layout/page-header";
import { Button, ButtonLink } from "@/components/ui/button";
import { EmptyState, ErrorState } from "@/components/ui/states";
import { InputField, SelectField } from "@/components/ui/field";
import { getMyCourierProfile } from "@/features/account/queries";
import { signStoreMedia } from "@/features/stores/media-queries";
import { requireRole } from "@/lib/auth/dal";
import { ONBOARDING_ROUTE } from "@/lib/auth/routes";
import { parseNeighborhoodParams } from "@/lib/geo/neighborhoods";
import { searchStoresRanked } from "@/lib/supabase/geo-rpc";
import { createClient } from "@/lib/supabase/server";
import { normalizeSearch } from "@/lib/utils/text";
import { UFS } from "@/lib/validations/common";

export const metadata: Metadata = { title: "Buscar lojas — Motoboy" };

const PAGE_SIZE = 24;
/** Teto de oportunidades lidas para montar o filtro "com oportunidades abertas" (uma cidade). */
const OPEN_OPPORTUNITIES_SCAN = 1000;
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

/**
 * Busca de lojas públicas (só lojas com acesso pago). Filtros: UF, cidade e um ou VÁRIOS
 * bairros, aplicados no servidor. Por padrão, só lojas com oportunidade aberta.
 *
 * Com a migration `20261217000100_geo_ranking` aplicada, usa `search_stores_ranked`: mapa
 * aproximado por bairro, distância, selo "Assinante Anual" e ordem anual → mensal → distância,
 * tudo decidido no banco. Sem ela (função inexistente), cai no caminho anterior: sem mapa,
 * ordem "procurando" + nome (docs/PROPOSTA-MAPAS-RANKING.md).
 */
export default async function Page({ searchParams }: PageProps<"/motoboy/buscar">) {
  const { profile } = await requireRole("motoboy");
  const courier = await getMyCourierProfile(profile.id);
  if (!courier) redirect(ONBOARDING_ROUTE);

  const params = await searchParams;
  const requestedUf = inputValue(params.estado, 2).toUpperCase();
  const state = (UFS as readonly string[]).includes(requestedUf) ? requestedUf : courier.state;
  const city = inputValue(params.cidade) || courier.city;
  const neighborhoods = parseNeighborhoodParams(params.bairro);
  const onlySearching = params.procurando === "1";
  const includeWithoutOpen = params.todas === "1";
  const page = Math.max(0, Math.min(100, Number.parseInt(inputValue(params.pagina, 4) || "0", 10) || 0));
  const filtered = state !== courier.state || normalizeSearch(city) !== normalizeSearch(courier.city) || neighborhoods.length > 0 || onlySearching || includeWithoutOpen;

  const supabase = await createClient();
  const cityTerm = `%${likeTerm(city)}%`;

  // Caminho com mapa/ranking (depende da migration). `unavailable` = função inexistente ou
  // desligada. Qualquer erro do ranking também cai no caminho anterior (a busca nunca some).
  const ranked = await searchStoresRanked(supabase, {
    state, city, neighborhoods, onlyOpen: !includeWithoutOpen, onlySearching, limit: PAGE_SIZE, offset: page * PAGE_SIZE,
  });
  if (ranked.status === "error") console.error(`[busca lojas] ranking indisponível: ${ranked.code}`);
  const geo = ranked.status === "ok" ? ranked.data : null;

  // Bairros que têm lojas públicas nesta cidade (opções do filtro).
  const { data: neighborhoodRows, error: neighborhoodsError } = await supabase
    .from("public_stores")
    .select("neighborhood")
    .eq("state", state)
    .ilike("city", cityTerm)
    .limit(500);
  if (neighborhoodsError) console.error(`[busca lojas] bairros indisponíveis: ${neighborhoodsError.code ?? "desconhecido"}`);
  const optionMap = new Map<string, string>();
  for (const row of neighborhoodRows ?? []) if (row.neighborhood) optionMap.set(normalizeSearch(row.neighborhood), row.neighborhood);
  for (const n of neighborhoods) if (!optionMap.has(normalizeSearch(n))) optionMap.set(normalizeSearch(n), n);
  const neighborhoodOptions = [...optionMap.values()].sort((a, b) => a.localeCompare(b, "pt-BR"));
  const selectedKeys = new Set(neighborhoods.map(normalizeSearch));

  // Lojas com oportunidade aberta (view pública: a RLS já limita a lojas públicas e vagas disponíveis).
  let openStoreIds: string[] | null = null;
  let openError: { code?: string } | null = null;
  if (!geo && !openError && !includeWithoutOpen) {
    const { data: openRows, error } = await supabase
      .from("public_opportunities")
      .select("store_id")
      .eq("is_available", true)
      .eq("state", state)
      .ilike("city", cityTerm)
      .limit(OPEN_OPPORTUNITIES_SCAN);
    openError = error;
    if (error) console.error(`[busca lojas] oportunidades indisponíveis: ${error.code ?? "desconhecido"}`);
    openStoreIds = [...new Set((openRows ?? []).map((r) => r.store_id).filter((id): id is string => Boolean(id)))];
  }

  let data: Parameters<typeof hasPublicStoreFields>[0][] | null = [];
  let error: { code?: string } | null = openError;
  if (geo) {
    data = geo;
  } else if (!openError && (openStoreIds === null || openStoreIds.length > 0)) {
    let query = supabase
      .from("public_stores")
      .select("id, name, description, logo_path, state, city, neighborhood, is_searching")
      .eq("state", state)
      .ilike("city", cityTerm)
      .order("is_searching", { ascending: false })
      .order("name", { ascending: true })
      .range(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);
    // Vários bairros: igualdade sem diferenciar maiúsculas. Valores já limpos (sem vírgula, aspas,
    // parênteses, % ou _), entre aspas para o filtro `or` do PostgREST.
    if (neighborhoods.length > 0) query = query.or(neighborhoods.map((n) => `neighborhood.ilike."${n}"`).join(","));
    if (onlySearching) query = query.eq("is_searching", true);
    if (openStoreIds) query = query.in("id", openStoreIds);
    const result = await query;
    data = result.data;
    error = result.error;
  }
  if (error && error !== openError) console.error(`[busca lojas] erro ${error.code ?? "desconhecido"}`);

  const pageRows = (data ?? []).filter(hasPublicStoreFields);
  const hasMore = geo ? Number(geo[0]?.total_count ?? 0) > (page + 1) * PAGE_SIZE : pageRows.length > PAGE_SIZE;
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
  const geoById = new Map((geo ?? []).map((row) => [row.id, row]));
  const origin = geo?.[0] && geo[0].origin_lat !== null && geo[0].origin_lng !== null ? { lat: geo[0].origin_lat, lng: geo[0].origin_lng } : null;
  const mapStores: MapStore[] = stores.map((store) => {
    const row = geoById.get(store.id);
    const logoUrl = store.logo_path ? mediaUrls.get(store.logo_path) : undefined;
    const photoUrls = photoRows.filter((photo) => photo.store_id === store.id).slice(0, 4)
      .flatMap((photo) => { const url = mediaUrls.get(photo.storage_path); return url ? [{ id: photo.id, url }] : []; });
    return {
      ...store,
      annual: row?.is_annual === true,
      openOpportunities: row?.open_opportunities ?? 0,
      distanceKm: row?.distance_km === null || row?.distance_km === undefined ? null : Number(row.distance_km),
      position: row && row.lat !== null && row.lng !== null ? { lat: row.lat, lng: row.lng } : null,
      logoUrl,
      photoUrls,
    };
  });
  const pageHref = (nextPage: number) => {
    const search = new URLSearchParams({ estado: state, cidade: city });
    for (const n of neighborhoods) search.append("bairro", n);
    if (onlySearching) search.set("procurando", "1");
    if (includeWithoutOpen) search.set("todas", "1");
    search.set("pagina", String(nextPage));
    return `/motoboy/buscar?${search.toString()}`;
  };

  return (
    <>
      <PageHeader title="Buscar lojas" description="Encontre lojas com oportunidades abertas por estado, cidade e bairros." />

      <form role="search" method="get" className="mb-6 flex flex-col gap-4 rounded-card border border-line bg-white p-4 shadow-card">
        <div className="grid gap-3 min-[420px]:grid-cols-[7rem_1fr]">
          <SelectField label="Estado" name="estado" defaultValue={state}>
            {UFS.map((uf) => <option key={uf} value={uf}>{uf}</option>)}
          </SelectField>
          <InputField label="Cidade" name="cidade" defaultValue={city} placeholder="Ex.: Campinas" required />
        </div>
        <fieldset>
          <legend className="text-sm font-medium">Bairros <span className="font-normal text-muted">(um ou vários; nenhum = todos)</span></legend>
          {neighborhoodOptions.length > 0 ? (
            <div className="mt-2 flex flex-wrap gap-2" data-filtro-bairros>
              {neighborhoodOptions.map((n) => (
                <label key={n} className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-line px-3 py-1.5 text-sm font-medium has-[:checked]:border-ink has-[:checked]:bg-ink has-[:checked]:text-white">
                  <input type="checkbox" name="bairro" value={n} defaultChecked={selectedKeys.has(normalizeSearch(n))} className="size-4 accent-brand" />
                  {n}
                </label>
              ))}
            </div>
          ) : (
            <p className="mt-2 text-sm text-muted">Nenhum bairro com lojas públicas nesta cidade. Busque para atualizar a lista após trocar a cidade.</p>
          )}
        </fieldset>
        <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:gap-x-6">
          <label className="flex min-h-10 items-center gap-2 text-sm font-medium">
            <input type="checkbox" name="procurando" value="1" defaultChecked={onlySearching} className="size-4 accent-brand" />
            Procurando motoboys
          </label>
          <label className="flex min-h-10 items-center gap-2 text-sm font-medium">
            <input type="checkbox" name="todas" value="1" defaultChecked={includeWithoutOpen} className="size-4 accent-brand" />
            Incluir lojas sem oportunidade aberta
          </label>
        </div>
        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-line pt-3">
          {filtered && <ButtonLink href="/motoboy/buscar" variant="ghost" size="sm"><FilterX className="size-4" aria-hidden /> Limpar filtros</ButtonLink>}
          <Button type="submit"><Search className="size-4" aria-hidden /> Buscar</Button>
        </div>
      </form>

      {error || photosError ? (
        <div className="rounded-card border border-line bg-white">
          <ErrorState icon={SearchX} title="Não foi possível carregar as lojas" description="Confira sua conexão e tente novamente." action={<ButtonLink href={pageHref(page)} variant="secondary">Tentar novamente</ButtonLink>} />
        </div>
      ) : stores.length === 0 ? (
        <div className="rounded-card border border-line bg-white">
          <EmptyState icon={UserRoundSearch} title="Nenhuma loja encontrada" description={includeWithoutOpen ? "Tente outra cidade ou outros bairros." : "Nenhuma loja com oportunidade aberta nesses filtros. Tente outros bairros ou inclua lojas sem oportunidade aberta."} />
        </div>
      ) : (
        <>
          <p className="mb-4 text-sm text-muted" aria-live="polite">{stores.length} {stores.length === 1 ? "loja encontrada" : "lojas encontradas"}{hasMore ? " nesta página" : ""}</p>
          {geo ? (
            <StoreMapResults
              stores={mapStores}
              origin={origin}
              originLabel={origin ? `seu bairro (${courier.neighborhood})` : "seu bairro"}
              firstRank={page * PAGE_SIZE + 1}
            />
          ) : (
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
          )}
          {(page > 0 || hasMore) && (
            <nav aria-label="Paginação da busca" className="mt-6 flex justify-between gap-3">
              {page > 0 ? <ButtonLink href={pageHref(page - 1)} variant="ghost" size="sm">Anterior</ButtonLink> : <span />}
              {hasMore && <ButtonLink href={pageHref(page + 1)} variant="secondary" size="sm">Próxima página</ButtonLink>}
            </nav>
          )}
        </>
      )}
      {geo && !origin && stores.length > 0 && (
        <p className="mt-4 rounded-control bg-ice p-3 text-sm text-ink/80">Ainda não há posição para o bairro do seu perfil ({courier.neighborhood}). As distâncias ficam indisponíveis e a ordem considera só o plano da loja.</p>
      )}
      <p className="mt-6 text-xs text-muted">
        A busca mostra somente lojas públicas. Telefones, WhatsApp e dados dos responsáveis não são exibidos aqui.
        {geo ? " Mapa e distâncias são aproximados pelo centro de cada bairro; lojas de bairros ainda sem posição aparecem só na lista." : " O mapa e a distância até as lojas ainda não estão disponíveis."}
      </p>
    </>
  );
}
