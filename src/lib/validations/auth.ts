import { z } from "zod";
import { phoneSchema, regionSchema } from "./common";

export const loginSchema = z.object({
  email: z.email("Informe um e-mail válido"),
  password: z.string().min(1, "Informe sua senha"),
});
export type LoginValues = z.infer<typeof loginSchema>;

/** Regra de senha (cadastro e redefinição). Máx. 72: limite do bcrypt no Supabase Auth. */
export const passwordSchema = z
  .string()
  .min(8, "Mínimo de 8 caracteres")
  .max(72, "Máximo de 72 caracteres")
  .refine((v) => /[A-Za-z]/.test(v) && /\d/.test(v), "Use letras e números");

/** Etapa 1 do cadastro (motoboy e lojista): dados da conta. `full_name` e `phone` vão para `profiles`. */
export const accountSchema = z
  .object({
    fullName: z.string().trim().min(2, "Informe seu nome completo").max(120, "Máximo de 120 caracteres"),
    phone: phoneSchema,
    email: z.email("Informe um e-mail válido"),
    password: passwordSchema,
    passwordConfirm: z.string(),
  })
  .refine((d) => d.password === d.passwordConfirm, { path: ["passwordConfirm"], message: "As senhas não coincidem" });
export type AccountValues = z.infer<typeof accountSchema>;

/**
 * Perfil profissional do motoboy (`courier_profiles` + `courier_private`).
 * Idade mínima é PENDENTE (DECISIONS, item 11): só a regra "data não futura" do banco.
 */
export const courierProfileSchema = regionSchema.extend({
  displayName: z.string().trim().min(2, "Informe como quer aparecer").max(80, "Máximo de 80 caracteres"),
  birthDate: z
    .string()
    .min(1, "Informe sua data de nascimento")
    .refine((v) => v >= "1900-01-01", "Data inválida")
    .refine((v) => v <= new Date().toISOString().slice(0, 10), "A data não pode estar no futuro"),
  showPhone: z.boolean(),
  showWhatsapp: z.boolean(),
});
export type CourierProfileValues = z.infer<typeof courierProfileSchema>;

/** Aceite dos termos (`terms_acceptances`). Textos oficiais pendentes (DECISIONS, item 12). */
export const consentSchema = z.object({
  acceptTerms: z.boolean().refine((v) => v, "É preciso aceitar para continuar"),
});
export type ConsentValues = z.infer<typeof consentSchema>;

export const emailSchema = z.object({ email: z.email("Informe um e-mail válido") });
export type EmailValues = z.infer<typeof emailSchema>;

/** Mesma regra de senha do cadastro (recuperação de senha). */
export const newPasswordSchema = z.object({ password: passwordSchema, passwordConfirm: z.string() }).refine(
  (d) => d.password === d.passwordConfirm,
  { path: ["passwordConfirm"], message: "As senhas não coincidem" },
);
export type NewPasswordValues = z.infer<typeof newPasswordSchema>;
