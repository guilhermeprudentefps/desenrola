import { z } from "zod";

/** Unidades federativas (região = UF + cidade + bairro; ver DECISIONS). */
export const UFS = [
  "AC", "AL", "AP", "AM", "BA", "CE", "DF", "ES", "GO", "MA", "MT", "MS", "MG", "PA",
  "PB", "PR", "PE", "PI", "RJ", "RN", "RS", "RO", "RR", "SC", "SP", "SE", "TO",
] as const;

/** Remove espaços, parênteses e hífens; o banco aceita `^\+?[0-9]{10,15}$`. */
export function normalizePhone(value: string) {
  return value.replace(/[\s()-]/g, "");
}

export const phoneSchema = z
  .string()
  .trim()
  .refine((v) => /^\+?[0-9]{10,15}$/.test(normalizePhone(v)), "Informe DDD + número (10 a 15 dígitos)");

export const optionalPhoneSchema = z
  .string()
  .trim()
  .refine((v) => v === "" || /^\+?[0-9]{10,15}$/.test(normalizePhone(v)), "Informe DDD + número (10 a 15 dígitos)");

export const regionSchema = z.object({
  state: z.string().refine((v) => (UFS as readonly string[]).includes(v), "Selecione a UF"),
  city: z.string().trim().min(2, "Informe a cidade").max(80, "Máximo de 80 caracteres"),
  neighborhood: z.string().trim().min(2, "Informe o bairro").max(80, "Máximo de 80 caracteres"),
});

/** Valor monetário opcional (> 0, até 2 casas). Aceita vírgula ou ponto. */
export const optionalMoneySchema = z
  .string()
  .trim()
  .refine((v) => v === "" || (/^\d{1,8}([.,]\d{1,2})?$/.test(v) && Number(v.replace(",", ".")) > 0), "Valor inválido (ex.: 120,00)");

export function parseMoney(value: string): number | null {
  return value.trim() === "" ? null : Number(value.replace(",", "."));
}
