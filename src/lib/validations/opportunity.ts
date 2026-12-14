import { z } from "zod";
import { optionalMoneySchema, regionSchema } from "./common";

/**
 * Oportunidade (`opportunities`). Remuneração em texto é obrigatória; diária e valor por km são opcionais.
 * Prazo padrão de expiração é PENDENTE (DECISIONS, item 1): nenhum prazo é presumido.
 */
export const opportunitySchema = regionSchema.extend({
  modality: z.enum(["fixo", "freelancer"], "Escolha a modalidade"),
  shift: z.string().trim().min(2, "Descreva o turno").max(120, "Máximo de 120 caracteres"),
  remuneration: z.string().trim().min(3, "Descreva a remuneração").max(300, "Máximo de 300 caracteres"),
  payDaily: optionalMoneySchema,
  payPerKm: optionalMoneySchema,
  description: z.string().trim().max(2000, "Máximo de 2000 caracteres"),
});
export type OpportunityValues = z.infer<typeof opportunitySchema>;
