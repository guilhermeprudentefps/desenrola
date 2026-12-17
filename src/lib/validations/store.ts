import { z } from "zod";
import { isValidCnpj } from "./cnpj";
import { optionalPhoneSchema, regionSchema } from "./common";

/**
 * Loja (`stores` + `store_private`). Endereço comercial (rua, número, complemento, CEP) fica em
 * `store_private`; com a migration `20261217000100_geo_ranking`, motoboys ativos o veem no detalhe
 * de uma oportunidade ABERTA da loja (`get_opportunity_address`). Campos opcionais.
 */
export const storeSchema = regionSchema.extend({
  name: z.string().trim().min(2, "Informe o nome da loja").max(100, "Máximo de 100 caracteres"),
  description: z.string().trim().max(1000, "Máximo de 1000 caracteres"),
  cnpj: z.string().refine((v) => v.trim() === "" || isValidCnpj(v), "CNPJ inválido (confira os dígitos)"),
  storePhone: optionalPhoneSchema,
  storeWhatsapp: optionalPhoneSchema,
  showPhone: z.boolean(),
  showWhatsapp: z.boolean(),
  street: z.string().trim().max(120, "Máximo de 120 caracteres").optional(),
  streetNumber: z.string().trim().max(20, "Máximo de 20 caracteres").optional(),
  complement: z.string().trim().max(80, "Máximo de 80 caracteres").optional(),
  postalCode: z.string().trim().refine((v) => v === "" || /^\d{5}-?\d{3}$/.test(v), "CEP inválido (8 dígitos)").optional(),
});
export type StoreValues = z.infer<typeof storeSchema>;

export const emptyStore: StoreValues = {
  name: "", description: "", cnpj: "", state: "", city: "", neighborhood: "",
  storePhone: "", storeWhatsapp: "", showPhone: false, showWhatsapp: false,
  street: "", streetNumber: "", complement: "", postalCode: "",
};

/** Colunas de endereço de `store_private` a partir do formulário (`undefined` = campo ausente, não altera). */
export function storeAddressColumns(v: Pick<StoreValues, "street" | "streetNumber" | "complement" | "postalCode">) {
  const clean = (x: string | undefined) => (x === undefined ? undefined : x.trim() || null);
  return {
    street: clean(v.street),
    street_number: clean(v.streetNumber),
    complement: clean(v.complement),
    postal_code: v.postalCode === undefined ? undefined : v.postalCode.replace(/\D/g, "") || null,
  };
}
