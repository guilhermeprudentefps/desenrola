/** Tipos e rótulos de oportunidade compartilhados pelas áreas (espelham `public.opportunities`). */
export type Modality = "fixo" | "freelancer";
export type OpportunityStatus = "aberta" | "encerrada" | "expirada";

export type Opportunity = {
  id: string;
  storeId: string;
  storeName: string;
  /** Identificador validado no provedor; ausente nos dados demonstrativos. */
  placeId?: string | null;
  /** Foto e atribuição entregues por integração server-side do provedor. */
  placePhotoUrl?: string | null;
  placePhotoAttribution?: string | null;
  state: string;
  city: string;
  neighborhood: string;
  modality: Modality;
  shift: string;
  remuneration: string;
  payDaily: number | null;
  payPerKm: number | null;
  description: string;
  status: OpportunityStatus;
  /** Texto relativo pronto (dados demonstrativos não leem o relógio durante o prerender). */
  publishedLabel: string;
  republishedFrom: string | null;
  rootOpportunityId: string | null;
};

export const modalityLabels: Record<Modality, string> = { fixo: "Fixo", freelancer: "Freelancer" };

export const statusLabels: Record<OpportunityStatus, string> = {
  aberta: "Aberta",
  encerrada: "Encerrada",
  expirada: "Expirada",
};

const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
export const formatBRL = (value: number) => brl.format(value);
