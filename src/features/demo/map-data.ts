/**
 * DADOS DEMONSTRATIVOS DOS MAPAS — tudo fictício, nada vem do Supabase nem é gravado.
 *
 * Coordenadas: centroides APROXIMADOS de bairros, só para ilustrar distâncias nesta demonstração.
 * Não são base oficial e não devem ser copiados para a aplicação real: lá, a origem das coordenadas
 * precisa ser uma base confiável aprovada (docs/PROPOSTA-MAPAS-RANKING.md).
 * Bairro sem coordenada nesta tabela = localização indisponível (nunca se inventa uma posição).
 */
import { activeTier, hasAnnualBadge, type SubscriptionSnapshot } from "@/lib/billing/annual-badge";
import type { LatLng } from "@/lib/geo/distance";
import { normalizeSearch } from "@/lib/utils/text";

/**
 * "Agora" fixo da demonstração. Datas de assinatura são avaliadas contra ele, para que a
 * demonstração seja estável (e para não ler o relógio durante a pré-renderização).
 */
export const DEMO_NOW = new Date("2026-12-17T12:00:00-03:00");

type Centroid = { state: string; city: string; neighborhood: string } & LatLng;

const CENTROIDS: Centroid[] = [
  { state: "SP", city: "São Paulo", neighborhood: "Pinheiros", lat: -23.567, lng: -46.692 },
  { state: "SP", city: "São Paulo", neighborhood: "Vila Madalena", lat: -23.5535, lng: -46.689 },
  { state: "SP", city: "São Paulo", neighborhood: "Butantã", lat: -23.571, lng: -46.708 },
  { state: "SP", city: "São Paulo", neighborhood: "Perdizes", lat: -23.537, lng: -46.678 },
  { state: "SP", city: "São Paulo", neighborhood: "Lapa", lat: -23.523, lng: -46.703 },
  { state: "SP", city: "São Paulo", neighborhood: "Moema", lat: -23.601, lng: -46.666 },
  { state: "SP", city: "São Paulo", neighborhood: "Itaim Bibi", lat: -23.585, lng: -46.68 },
  { state: "SP", city: "São Paulo", neighborhood: "Jardim Paulista", lat: -23.57, lng: -46.661 },
  { state: "SP", city: "São Paulo", neighborhood: "Santana", lat: -23.5, lng: -46.629 },
  { state: "SP", city: "Osasco", neighborhood: "Centro", lat: -23.532, lng: -46.779 },
  { state: "SP", city: "Guarulhos", neighborhood: "Centro", lat: -23.463, lng: -46.533 },
  { state: "SP", city: "Mogi das Cruzes", neighborhood: "Centro", lat: -23.523, lng: -46.188 },
  { state: "RJ", city: "Rio de Janeiro", neighborhood: "Copacabana", lat: -22.9711, lng: -43.1822 },
  { state: "RJ", city: "Rio de Janeiro", neighborhood: "Botafogo", lat: -22.9519, lng: -43.184 },
];

const key = (state: string, city: string, neighborhood: string) =>
  `${state.toUpperCase()}|${normalizeSearch(city)}|${normalizeSearch(neighborhood)}`;
const byKey = new Map(CENTROIDS.map((c) => [key(c.state, c.city, c.neighborhood), { lat: c.lat, lng: c.lng }]));

/** Centroide demonstrativo do bairro, ou `null` (localização indisponível). */
export function demoCentroid(state: string, city: string, neighborhood: string): LatLng | null {
  return byKey.get(key(state, city, neighborhood)) ?? null;
}

// ------------------------------------------------------------------ Restaurantes (mapa do motoboy)

export type DemoMapStore = {
  id: string;
  name: string;
  description: string;
  state: string;
  city: string;
  neighborhood: string;
  showPhone: boolean;
  showWhatsapp: boolean;
  /** Estado da assinatura que cobre a loja (fictício). Define visibilidade, selo e ranking. */
  subscription: SubscriptionSnapshot | null;
};

const until = (iso: string) => new Date(iso);

export const demoMapStores: DemoMapStore[] = [
  { id: "demo-ext-1", name: "Cantina Exemplo", description: "Massas e pratos executivos.", state: "SP", city: "São Paulo", neighborhood: "Pinheiros", showPhone: false, showWhatsapp: true, subscription: { plan: "mensal", status: "ativa", currentPeriodEnd: until("2027-01-05T00:00:00-03:00") } },
  { id: "demo-ext-2", name: "Hamburgueria Fictícia", description: "Hambúrgueres artesanais, pico no fim de semana.", state: "SP", city: "São Paulo", neighborhood: "Vila Madalena", showPhone: true, showWhatsapp: true, subscription: { plan: "anual", status: "ativa", currentPeriodEnd: until("2027-08-30T00:00:00-03:00") } },
  { id: "demo-ext-3", name: "Farmácia Modelo", description: "Entregas leves durante o dia.", state: "SP", city: "São Paulo", neighborhood: "Butantã", showPhone: true, showWhatsapp: false, subscription: { plan: "mensal", status: "ativa", currentPeriodEnd: until("2027-01-10T00:00:00-03:00") } },
  { id: "demo-ext-4", name: "Mercadinho Teste", description: "Mercado de bairro com entregas aos domingos.", state: "SP", city: "São Paulo", neighborhood: "Perdizes", showPhone: false, showWhatsapp: true, subscription: { plan: "anual", status: "ativa", currentPeriodEnd: until("2027-05-02T00:00:00-03:00") } },
  // Assinante anual, mas sem oportunidade aberta (só encerrada): não aparece no mapa.
  { id: "demo-ext-5", name: "Sushi Imaginário", description: "Culinária japonesa.", state: "SP", city: "São Paulo", neighborhood: "Pinheiros", showPhone: false, showWhatsapp: true, subscription: { plan: "anual", status: "ativa", currentPeriodEnd: until("2027-03-01T00:00:00-03:00") } },
  // Mensal ativa, mas a única oportunidade expirou: não aparece.
  { id: "demo-ext-6", name: "Padaria Ilustrativa", description: "Pães e cafés.", state: "SP", city: "São Paulo", neighborhood: "Lapa", showPhone: false, showWhatsapp: false, subscription: { plan: "mensal", status: "ativa", currentPeriodEnd: until("2027-01-02T00:00:00-03:00") } },
  { id: "demo-ext-7", name: "Pastelaria Demonstrativa", description: "Pastéis e almoço executivo.", state: "SP", city: "São Paulo", neighborhood: "Moema", showPhone: false, showWhatsapp: true, subscription: { plan: "anual", status: "ativa", currentPeriodEnd: until("2027-11-20T00:00:00-03:00") } },
  { id: "demo-ext-8", name: "Marmitaria Exemplar", description: "Marmitas no almoço, dias úteis.", state: "SP", city: "São Paulo", neighborhood: "Itaim Bibi", showPhone: true, showWhatsapp: true, subscription: { plan: "mensal", status: "ativa", currentPeriodEnd: until("2027-01-14T00:00:00-03:00") } },
  // Plano anual VENCIDO (período terminou): loja não é pública, sem selo, fora do mapa e da lista.
  { id: "demo-ext-9", name: "Empório Amostra", description: "Empório e rotisseria.", state: "SP", city: "São Paulo", neighborhood: "Santana", showPhone: false, showWhatsapp: true, subscription: { plan: "anual", status: "ativa", currentPeriodEnd: until("2026-12-01T00:00:00-03:00") } },
  { id: "demo-ext-10", name: "Quiosque Carioca", description: "Sucos e lanches na orla.", state: "RJ", city: "Rio de Janeiro", neighborhood: "Copacabana", showPhone: false, showWhatsapp: true, subscription: { plan: "anual", status: "ativa", currentPeriodEnd: until("2027-06-15T00:00:00-03:00") } },
  // Mensal INADIMPLENTE: sem acesso pago, não aparece.
  { id: "demo-ext-11", name: "Bistrô Botafogo", description: "Bistrô de bairro.", state: "RJ", city: "Rio de Janeiro", neighborhood: "Botafogo", showPhone: true, showWhatsapp: false, subscription: { plan: "mensal", status: "inadimplente", currentPeriodEnd: until("2027-01-03T00:00:00-03:00") } },
  { id: "demo-ext-12", name: "Cafeteria Ensaio", description: "Cafés especiais e entregas pela manhã.", state: "RJ", city: "Rio de Janeiro", neighborhood: "Botafogo", showPhone: false, showWhatsapp: true, subscription: { plan: "mensal", status: "ativa", currentPeriodEnd: until("2027-01-08T00:00:00-03:00") } },
  // Bairro sem coordenada na tabela demonstrativa: aparece na lista, sem posição no mapa.
  { id: "demo-ext-13", name: "Doceria Exemplo", description: "Bolos e doces sob encomenda.", state: "SP", city: "São Paulo", neighborhood: "Vila Nova Conceição", showPhone: false, showWhatsapp: true, subscription: { plan: "mensal", status: "ativa", currentPeriodEnd: until("2027-01-20T00:00:00-03:00") } },
];

/** Plano que vale para ranking e visibilidade (null = loja não pública). */
export const demoStoreTier = (s: DemoMapStore) => activeTier(s.subscription, DEMO_NOW);
/** Selo "Assinante Anual" pela regra única (anual + ativa + período vigente). */
export const demoStoreHasAnnualBadge = (s: DemoMapStore) => hasAnnualBadge(s.subscription, DEMO_NOW);
