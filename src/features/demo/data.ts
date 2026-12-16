/**
 * DADOS DEMONSTRATIVOS — FASE 04 (interface navegável).
 *
 * Tudo neste arquivo é fictício: pessoas, lojas, CNPJs e oportunidades não existem.
 * Não há telefones nem e-mails. Nada aqui vem do Supabase nem é gravado nele.
 * Este é o ÚNICO módulo de dados fictícios; quando as consultas reais entrarem
 * (Fases 05–09), os componentes passam a receber dados do servidor e este arquivo sai.
 */
import type { Opportunity } from "@/features/opportunities/model";

export type DemoCourierProfile = {
  /** Previa local na demonstração; em produção será signed URL derivada de courier_profiles.photo_path. */
  photoUrl?: string | null;
  fullName: string;
  displayName: string;
  age: number;
  state: string;
  city: string;
  neighborhood: string;
  skills: string[];
  isAvailable: boolean;
  availabilityLabel: string;
  showPhone: boolean;
  showWhatsapp: boolean;
};

export const demoCourier: DemoCourierProfile = {
  fullName: "Rafael Demo",
  displayName: "Rafael D.",
  age: 27,
  state: "SP",
  city: "São Paulo",
  neighborhood: "Pinheiros",
  skills: ["Moto própria", "Baú térmico", "Conhece a zona oeste", "Turno da noite"],
  isAvailable: true,
  availabilityLabel: "há 40 min",
  showPhone: false,
  showWhatsapp: true,
};

/** Oportunidades vistas pelo motoboy demonstrativo (região: São Paulo/SP). */
export const demoOpportunities: Opportunity[] = [
  {
    id: "demo-op-1", storeId: "demo-ext-1", storeName: "Cantina Exemplo", state: "SP", city: "São Paulo", neighborhood: "Pinheiros",
    modality: "fixo", shift: "Seg. a sáb., 18h às 23h", remuneration: "Diária de R$ 120,00 + R$ 1,50 por km rodado",
    payDaily: 120, payPerKm: 1.5, description: "Entregas em raio de até 5 km. Baú fornecido pela loja.",
    status: "aberta", publishedLabel: "há 2 horas", republishedFrom: null, rootOpportunityId: null,
  },
  {
    id: "demo-op-2", storeId: "demo-ext-2", storeName: "Hamburgueria Fictícia", state: "SP", city: "São Paulo", neighborhood: "Vila Madalena",
    modality: "freelancer", shift: "Sex. e sáb., 19h às 01h", remuneration: "R$ 2,00 por km, mínimo de R$ 90,00 por noite",
    payDaily: null, payPerKm: 2, description: "Pico de pedidos no fim de semana. Pagamento ao final do turno.",
    status: "aberta", publishedLabel: "há 5 horas", republishedFrom: null, rootOpportunityId: null,
  },
  {
    id: "demo-op-3", storeId: "demo-ext-3", storeName: "Farmácia Modelo", state: "SP", city: "São Paulo", neighborhood: "Butantã",
    modality: "fixo", shift: "Seg. a sex., 8h às 17h", remuneration: "Diária de R$ 110,00",
    payDaily: 110, payPerKm: null, description: "Entregas leves, sem necessidade de baú grande.",
    status: "aberta", publishedLabel: "ontem", republishedFrom: null, rootOpportunityId: null,
  },
  {
    id: "demo-op-4", storeId: "demo-ext-4", storeName: "Mercadinho Teste", state: "SP", city: "São Paulo", neighborhood: "Perdizes",
    modality: "freelancer", shift: "Domingos, 9h às 15h", remuneration: "R$ 85,00 pelo turno + R$ 1,20 por km",
    payDaily: 85, payPerKm: 1.2, description: "",
    status: "aberta", publishedLabel: "há 2 dias", republishedFrom: null, rootOpportunityId: null,
  },
  {
    id: "demo-op-5", storeId: "demo-ext-5", storeName: "Sushi Imaginário", state: "SP", city: "São Paulo", neighborhood: "Pinheiros",
    modality: "fixo", shift: "Ter. a dom., 18h às 23h", remuneration: "Diária de R$ 130,00",
    payDaily: 130, payPerKm: null, description: "Vaga já preenchida.",
    status: "encerrada", publishedLabel: "há 6 dias", republishedFrom: null, rootOpportunityId: null,
  },
  {
    id: "demo-op-6", storeId: "demo-ext-6", storeName: "Padaria Ilustrativa", state: "SP", city: "São Paulo", neighborhood: "Lapa",
    modality: "freelancer", shift: "Sábados, 6h às 11h", remuneration: "R$ 70,00 pelo turno",
    payDaily: 70, payPerKm: null, description: "",
    status: "expirada", publishedLabel: "há 12 dias", republishedFrom: null, rootOpportunityId: null,
  },
];

export type DemoStore = {
  id: string;
  name: string;
  description: string;
  state: string;
  city: string;
  neighborhood: string;
  cnpj: string;
  isSearching: boolean;
  showPhone: boolean;
  showWhatsapp: boolean;
  /** Assinatura POR LOJA nesta demonstração. `null` = loja sem cobertura (sem acesso pago e oculta). */
  billing: { plan: "mensal" | "anual"; status: "ativa"; periodEndLabel: string } | null;
  interestedCount: number;
  /** Contatos digitados na própria demonstração (ficam só na memória do navegador). */
  phone?: string;
  whatsapp?: string;
};

export const demoMerchant = { fullName: "Mariana Demo" };

export const demoStores: DemoStore[] = [
  {
    id: "demo-store-1", name: "Forno da Vila (demo)", description: "Pizzaria de bairro com entregas próprias.",
    state: "SP", city: "São Paulo", neighborhood: "Pinheiros", cnpj: "12.ABC.345/01DE-35",
    isSearching: true, showPhone: false, showWhatsapp: true,
    billing: { plan: "mensal", status: "ativa", periodEndLabel: "renova em 18 dias" }, interestedCount: 4,
  },
  {
    id: "demo-store-2", name: "Açaí da Praça (demo)", description: "Açaiteria com pico nos fins de semana.",
    state: "SP", city: "São Paulo", neighborhood: "Vila Madalena", cnpj: "",
    isSearching: false, showPhone: false, showWhatsapp: false,
    billing: null, interestedCount: 0,
  },
];

export const demoStoreOpportunities: Opportunity[] = [
  {
    id: "demo-sop-1", storeId: "demo-store-1", storeName: "Forno da Vila (demo)", state: "SP", city: "São Paulo", neighborhood: "Pinheiros",
    modality: "fixo", shift: "Ter. a dom., 18h às 23h", remuneration: "Diária de R$ 120,00 + R$ 1,50 por km",
    payDaily: 120, payPerKm: 1.5, description: "Entregas em até 4 km. Refeição no turno.",
    status: "aberta", publishedLabel: "há 3 horas", republishedFrom: null, rootOpportunityId: null,
  },
  {
    id: "demo-sop-2", storeId: "demo-store-1", storeName: "Forno da Vila (demo)", state: "SP", city: "São Paulo", neighborhood: "Pinheiros",
    modality: "freelancer", shift: "Sextas, 19h às 00h", remuneration: "R$ 100,00 pelo turno",
    payDaily: 100, payPerKm: null, description: "",
    status: "aberta", publishedLabel: "há 1 dia", republishedFrom: null, rootOpportunityId: null,
  },
  {
    id: "demo-sop-3", storeId: "demo-store-1", storeName: "Forno da Vila (demo)", state: "SP", city: "São Paulo", neighborhood: "Pinheiros",
    modality: "freelancer", shift: "Sábados, 18h às 23h", remuneration: "R$ 1,80 por km, mínimo de R$ 80,00",
    payDaily: null, payPerKm: 1.8, description: "",
    status: "encerrada", publishedLabel: "há 9 dias", republishedFrom: null, rootOpportunityId: null,
  },
  {
    id: "demo-sop-4", storeId: "demo-store-2", storeName: "Açaí da Praça (demo)", state: "SP", city: "São Paulo", neighborhood: "Vila Madalena",
    modality: "freelancer", shift: "Domingos, 14h às 20h", remuneration: "R$ 90,00 pelo turno",
    payDaily: 90, payPerKm: null, description: "",
    status: "expirada", publishedLabel: "há 20 dias", republishedFrom: null, rootOpportunityId: null,
  },
];

/** Resultado de busca de motoboys (espelha `search_couriers`: sem telefone, só se há canal autorizado). */
export type DemoCourierCard = {
  id: string;
  /** URL autorizada da foto, quando disponível; nunca incluir caminhos privados em respostas públicas. */
  photoUrl?: string | null;
  displayName: string;
  age: number;
  state: string;
  city: string;
  neighborhood: string;
  skills: string[];
  isAvailable: boolean;
  availabilityLabel: string;
  hasPhone: boolean;
  hasWhatsapp: boolean;
};

export const demoCouriers: DemoCourierCard[] = [
  { id: "demo-c-1", displayName: "Rafael D.", age: 27, state: "SP", city: "São Paulo", neighborhood: "Pinheiros", skills: ["Moto própria", "Baú térmico", "Turno da noite"], isAvailable: true, availabilityLabel: "disponível há 40 min", hasPhone: false, hasWhatsapp: true },
  { id: "demo-c-2", displayName: "Juliana T.", age: 31, state: "SP", city: "São Paulo", neighborhood: "Pinheiros", skills: ["Moto própria", "Experiência com farmácia"], isAvailable: true, availabilityLabel: "disponível há 2 h", hasPhone: true, hasWhatsapp: true },
  { id: "demo-c-3", displayName: "Carlos M.", age: 24, state: "SP", city: "São Paulo", neighborhood: "Vila Madalena", skills: ["Baú térmico", "Fins de semana"], isAvailable: false, availabilityLabel: "indisponível desde ontem", hasPhone: false, hasWhatsapp: true },
  { id: "demo-c-4", displayName: "Bruno A.", age: 35, state: "SP", city: "São Paulo", neighborhood: "Butantã", skills: ["Moto própria", "Turno do dia", "Entregas pesadas"], isAvailable: true, availabilityLabel: "disponível há 15 min", hasPhone: true, hasWhatsapp: false },
  { id: "demo-c-5", displayName: "Patrícia L.", age: 29, state: "SP", city: "São Paulo", neighborhood: "Perdizes", skills: ["Turno da noite", "Conhece a zona oeste"], isAvailable: true, availabilityLabel: "disponível há 1 h", hasPhone: false, hasWhatsapp: false },
  { id: "demo-c-6", displayName: "Diego R.", age: 22, state: "SP", city: "São Paulo", neighborhood: "Lapa", skills: ["Fins de semana"], isAvailable: false, availabilityLabel: "indisponível há 3 dias", hasPhone: false, hasWhatsapp: true },
  { id: "demo-c-7", displayName: "Eduardo P.", age: 41, state: "SP", city: "São Paulo", neighborhood: "Vila Madalena", skills: ["Moto própria", "Baú térmico", "Turno do dia"], isAvailable: true, availabilityLabel: "disponível há 3 h", hasPhone: true, hasWhatsapp: true },
  { id: "demo-c-8", displayName: "Aline S.", age: 26, state: "SP", city: "São Paulo", neighborhood: "Pinheiros", skills: ["Experiência com restaurante"], isAvailable: false, availabilityLabel: "indisponível desde hoje cedo", hasPhone: false, hasWhatsapp: true },
];

/** Bairros presentes nos dados demonstrativos (para filtros). */
export const demoNeighborhoods = ["Butantã", "Lapa", "Perdizes", "Pinheiros", "Vila Madalena"];

// ------------------------------------------------------------------ Área do lojista (redesign)

/** Fila de interesse (espelha `interests`): da LOJA, sem prioridade; `sourceOpportunityId` = vaga de origem. */
export type DemoInterest = { id: string; storeId: string; courierId: string; sourceOpportunityId: string | null; enteredLabel: string };

export const demoInterests: DemoInterest[] = [
  { id: "demo-i-1", storeId: "demo-store-1", courierId: "demo-c-1", sourceOpportunityId: "demo-sop-1", enteredLabel: "há 25 min" },
  { id: "demo-i-2", storeId: "demo-store-1", courierId: "demo-c-2", sourceOpportunityId: "demo-sop-1", enteredLabel: "há 2 horas" },
  { id: "demo-i-3", storeId: "demo-store-1", courierId: "demo-c-7", sourceOpportunityId: "demo-sop-2", enteredLabel: "ontem" },
  { id: "demo-i-4", storeId: "demo-store-1", courierId: "demo-c-4", sourceOpportunityId: null, enteredLabel: "há 3 dias" },
];

/** Pedido de contato (espelha `contact_events`): registra que a conversa começou, não é contratação. */
export type DemoContact = { id: string; storeId: string; courierId: string; channel: "whatsapp" | "telefone"; origin: "busca" | "fila_interesse" | "perfil"; whenLabel: string };

export const demoContacts: DemoContact[] = [
  { id: "demo-ct-1", storeId: "demo-store-1", courierId: "demo-c-2", channel: "whatsapp", origin: "fila_interesse", whenLabel: "ontem, 19:40" },
  { id: "demo-ct-2", storeId: "demo-store-1", courierId: "demo-c-4", channel: "telefone", origin: "busca", whenLabel: "há 4 dias" },
];

export type DemoNotification = { id: string; storeId: string | null; title: string; body: string; whenLabel: string; href: string; read: boolean };

export const demoNotifications: DemoNotification[] = [
  { id: "demo-n-1", storeId: "demo-store-1", title: "Novo interessado", body: "Rafael D. entrou na fila de “Ter. a dom., 18h às 23h”.", whenLabel: "há 25 min", href: "/interessados", read: false },
  { id: "demo-n-2", storeId: "demo-store-1", title: "Novo interessado", body: "Juliana T. entrou na fila de “Ter. a dom., 18h às 23h”.", whenLabel: "há 2 horas", href: "/interessados", read: false },
  { id: "demo-n-3", storeId: "demo-store-2", title: "Loja oculta para motoboys", body: "Açaí da Praça (demo) está sem assinatura e não aparece nas buscas.", whenLabel: "ontem", href: "/assinatura", read: false },
  { id: "demo-n-4", storeId: "demo-store-1", title: "Assinatura renovada", body: "Plano mensal de Forno da Vila (demo) renovado. Exemplo fictício: nenhuma cobrança acontece na demonstração.", whenLabel: "há 12 dias", href: "/assinatura", read: true },
];

/** Planos aprovados (mesmos valores da área real): mesmas funcionalidades, muda a forma de pagamento. */
export const demoPlans = [
  { code: "mensal", name: "Mensal", price: 59.99, months: 1 },
  { code: "anual", name: "Anual", price: 480, months: 12 },
] as const;
