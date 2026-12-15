"use server";

import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { resolveHomePath } from "@/lib/auth/dal";
import { authCallbackUrl } from "@/lib/auth/site-url";
import { logServerError } from "@/lib/observability/log";
import { DASHBOARD_ROUTER, safeNextPath } from "@/lib/auth/routes";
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

export type SignInResult = { ok: true; redirectTo: string } | { ok: false; message: string; code?: string };

/** Erros esperados do Auth (credenciais, confirmação, limite): não são falhas do sistema. */
const expectedSignInCodes = new Set([
  "invalid_credentials", "email_not_confirmed", "over_request_rate_limit", "over_email_send_rate_limit", "user_banned",
]);

/**
 * Login. NÃO usa redirect() aqui: o redirecionamento dentro de Server Action faz o servidor
 * buscar a página de destino em uma requisição interna para a própria origem e transmiti-la
 * junto com a resposta da action, encadeando /painel → área do papel dentro de uma transição
 * do cliente. Em hospedagem serverless (Netlify) e no Safari do iPhone, qualquer falha nessa
 * cadeia virava a tela "Algo deu errado". Agora a action só grava os cookies de sessão e
 * devolve o destino final (papel lido do banco); o navegador abre o destino com uma
 * navegação completa, já com os cookies gravados.
 */
export async function signInAction(input: z.input<typeof loginSchema> & { next?: string }): Promise<SignInResult> {
  const parsed = loginSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: "Informe e-mail e senha." };

  let stage = "client";
  try {
    const supabase = await createClient();
    stage = "signInWithPassword";
    const { data, error } = await supabase.auth.signInWithPassword(parsed.data);
    if (error) {
      if (!expectedSignInCodes.has(error.code ?? "")) logServerError("auth.signIn", error, { stage });
      return { ok: false, code: error.code, message: authErrorMessage(error.code, "Não foi possível entrar. Tente novamente.") };
    }

    const requested = safeNextPath(input.next, "");
    if (requested) return { ok: true, redirectTo: requested };

    stage = "resolveHome";
    try {
      return { ok: true, redirectTo: await resolveHomePath(supabase, data.user.id) };
    } catch (err) {
      // A sessão já está gravada: o roteador do painel tenta de novo na próxima página.
      logServerError("auth.signIn", err, { stage });
      return { ok: true, redirectTo: DASHBOARD_ROUTER };
    }
  } catch (err) {
    logServerError("auth.signIn", err, { stage });
    return { ok: false, message: genericError };
  }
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
export async function updatePasswordAction(input: z.input<typeof newPasswordSchema>): Promise<SignInResult> {
  const parsed = newPasswordSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: "Confira a nova senha." };

  try {
    const supabase = await createClient();
    const { data } = await supabase.auth.getClaims();
    if (!data?.claims) return { ok: false, message: "Seu link expirou. Peça um novo link de recuperação." };

    const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
    if (error) {
      if (error.code !== "weak_password" && error.code !== "same_password") logServerError("auth.updatePassword", error);
      return { ok: false, code: error.code, message: authErrorMessage(error.code) };
    }
  } catch (err) {
    logServerError("auth.updatePassword", err);
    return { ok: false, message: genericError };
  }
  // Mesmo motivo do login: o navegador abre o painel com navegação completa.
  return { ok: true, redirectTo: DASHBOARD_ROUTER };
}
