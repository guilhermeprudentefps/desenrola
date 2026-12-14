import { z } from "zod";
import { isValidCnpj } from "./cnpj";
import { optionalPhoneSchema, regionSchema } from "./common";

/** Loja (`stores` + `store_private`). Endereço completo é privado; o que vira público é PENDENTE (DECISIONS, item 3). */
export const storeSchema = regionSchema.extend({
  name: z.string().trim().min(2, "Informe o nome da loja").max(100, "Máximo de 100 caracteres"),
  description: z.string().trim().max(1000, "Máximo de 1000 caracteres"),
  cnpj: z.string().refine((v) => v.trim() === "" || isValidCnpj(v), "CNPJ inválido (confira os dígitos)"),
  storePhone: optionalPhoneSchema,
  storeWhatsapp: optionalPhoneSchema,
  showPhone: z.boolean(),
  showWhatsapp: z.boolean(),
});
export type StoreValues = z.infer<typeof storeSchema>;

export const emptyStore: StoreValues = {
  name: "", description: "", cnpj: "", state: "", city: "", neighborhood: "",
  storePhone: "", storeWhatsapp: "", showPhone: false, showWhatsapp: false,
};
