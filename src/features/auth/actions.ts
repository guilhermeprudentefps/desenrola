"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { authCallbackUrl } from "@/lib/auth/site-url";
import { DASHBOARD_ROUTER, LOGIN_ROUTE, safeNextPath } from "@/lib/auth/routes";
import { normalizePhone } from "@/lib/validations/common";
import {
  accountSchema, consentSchema, emailSchema, loginSchema, newPasswordSchema,
} from "@/lib/validations/auth";

/**
 * Server Actions de autenticação. Toda entrada é revalidada aqui com os mesmos
 * schemas Zod do formulário (o navegador não é confiável).
 * Usam apenas a chave pública + sessão do usuário: nenhuma chave secreta no app.
 */
export type ActionResult = { ok: true; message?: string } | { ok: false; message: string; code?: string };

const genericError = "Não foi possível concluir agora. Tente novamente em instantes.";

function authErrorMessage(code: string | undefined, fallback = genericError) {
  switch (code) {
    case "invalid_credentials":
      return "E-mail ou senha incorretos.";
    case "email_not_confirmed":
      return "Confirme seu e-mail antes de entrar. Procure a mensagem do Desenrola na sua caixa de entrada (e no spam).";
    case "over_email_send_rate_limit":
    case "over_request_rate_limit":
      return "Muitas tentativas em pouco tempo. Aguarde alguns minutos e tente de novo.";
    case "weak_password":
      return "Senha fraca. Use pelo menos 8 caracteres com letras e números.";
    case "same_password":
      return "A nova senha precisa ser diferente da atual.";
    case "signup_disabled":
      return "Novos cadastros estão temporariamente desativados.";
    case "user_banned":
      return "Esta conta está bloqueada. Fale com o suporte.";
    default:
      return fallback;
  }
}

const signUpInput = z.object({
  role: z.enum(["motoboy", "lojista"]),
  account: accountSchema,
  consent: consentSchema,
});

/** Cria a conta no Supabase Auth. O gatilho `handle_new_user` cria `profiles` com o papel informado. */
export async function signUpAction(input: z.input<typeof signUpInput>): Promise<ActionResult> {
  const parsed = signUpInput.safeParse(input);
  if (!parsed.success) return { ok: false, message: "Confira os dados do formulário." };
  const { role, account } = parsed.data;

  const supabase = await createClient();
  const { error } = await supabase.auth.signUp({
    email: account.email,
    password: account.password,
    options: {
      emailRedirectTo: authCallbackUrl(DASHBOARD_ROUTER),
      // Lidos SOMENTE pelo gatilho de cadastro. "admin" é recusado pelo banco.
      data: { role, full_name: account.fullName.trim(), phone: normalizePhone(account.phone) },
    },
  });

  if (error) {
    // Erro do gatilho/constraints chega como erro genérico de banco: não vaze detalhes.
    return { ok: false, code: error.code, message: authErrorMessage(error.code) };
  }
  // Com confirmação de e-mail ativa, o Supabase responde igual para e-mail novo ou já
  // cadastrado (evita enumeração de contas). A tela sempre pede para checar o e-mail.
  return { ok: true };
}

export async function signInAction(input: z.input<typeof loginSchema> & { next?: string }): Promise<ActionResult> {
  const parsed = loginSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: "Informe e-mail e senha." };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) return { ok: false, code: error.code, message: authErrorMessage(error.code, "Não foi possível entrar. Tente novamente.") };

  // Descarta telas guardadas no cache do navegador de uma sessão anterior.
  revalidatePath("/", "layout");
  redirect(safeNextPath(input.next));
}

export async function resendConfirmationAction(input: { email: string }): Promise<ActionResult> {
  const parsed = emailSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: "Informe um e-mail válido." };

  const supabase = await createClient();
  const { error } = await supabase.auth.resend({
    type: "signup",
    email: parsed.data.email,
    options: { emailRedirectTo: authCallbackUrl(DASHBOARD_ROUTER) },
  });
  if (error && (error.code === "over_email_send_rate_limit" || error.code === "over_request_rate_limit")) {
    return { ok: false, code: error.code, message: authErrorMessage(error.code) };
  }
  // Resposta neutra: não revela se o e-mail existe ou já foi confirmado.
  return { ok: true, message: "Se houver um cadastro pendente para este e-mail, enviamos um novo link." };
}

export async function requestPasswordResetAction(input: { email: string }): Promise<ActionResult> {
  const parsed = emailSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: "Informe um e-mail válido." };

  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo: authCallbackUrl("/redefinir-senha"),
  });
  if (error && (error.code === "over_email_send_rate_limit" || error.code === "over_request_rate_limit")) {
    return { ok: false, code: error.code, message: authErrorMessage(error.code) };
  }
  return { ok: true, message: "Se existir uma conta com este e-mail, você vai receber um link para criar uma nova senha." };
}

/** Define a nova senha. Exige a sessão aberta pelo link de recuperação (ou um login normal). */
export async function updatePasswordAction(input: z.input<typeof newPasswordSchema>): Promise<ActionResult> {
  const parsed = newPasswordSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: "Confira a nova senha." };

  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) return { ok: false, message: "Seu link expirou. Peça um novo link de recuperação." };

  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) return { ok: false, code: error.code, message: authErrorMessage(error.code) };

  redirect(DASHBOARD_ROUTER);
}

export async function signOutAction() {
  const supabase = await createClient();
  // scope "local": encerra esta sessão (os outros aparelhos continuam logados).
  await supabase.auth.signOut({ scope: "local" });
  revalidatePath("/", "layout");
  redirect(`${LOGIN_ROUTE}?aviso=saiu`);
}
