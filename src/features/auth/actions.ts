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
    case "user_already_exists":
    case "email_exists":
      return "Já existe uma conta com este e-mail. Entre com sua senha ou use “Esqueci minha senha”.";
    case "email_address_invalid":
      return "Este endereço de e-mail não pode ser usado. Confira o e-mail ou use outro.";
    case "email_address_not_authorized":
      return "Não conseguimos enviar o e-mail de confirmação para este endereço agora. Tente mais tarde ou use outro e-mail.";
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
const unavailableError = "O envio de e-mails do Desenrola está indisponível no momento. Tente novamente mais tarde.";

/** Link de retorno dos e-mails de autenticação; sem URL configurada, registra e devolve null. */
function callbackOrLog(scope: string, next: string) {
  const url = authCallbackUrl(next);
  if (!url) {
    logServerError(scope, new Error("URL pública do site desconhecida: defina NEXT_PUBLIC_SITE_URL no ambiente e refaça o build."), { stage: "siteUrl" });
  }
  return url;
}

/** Erros esperados no cadastro (validação/limite do Auth): não são falhas do sistema. */
// Limite de envio e e-mail não autorizado são do PROJETO (SMTP), não do usuário: ficam no log.
const expectedSignUpCodes = new Set(["weak_password", "over_request_rate_limit", "email_address_invalid", "user_already_exists", "email_exists"]);

/**
 * Cria a conta no Supabase Auth. O gatilho `handle_new_user` cria `profiles` com o papel
 * informado NA MESMA TRANSAÇÃO do usuário do Auth: ou existem os dois, ou nenhum.
 * Repetir o envio com o mesmo e-mail não duplica nada (e-mail único no Auth): para conta
 * ainda não confirmada o Supabase só reenvia o link. O perfil profissional/loja é criado
 * no primeiro acesso (`/bem-vindo`), para onde o painel sempre leva quem não concluiu.
 */
/** `redirectTo` presente: o projeto não exige confirmação de e-mail e a sessão já foi aberta. */
export type SignUpResult = { ok: true; redirectTo?: string } | { ok: false; message: string; code?: string };

export async function signUpAction(input: z.input<typeof signUpInput>): Promise<SignUpResult> {
  const parsed = signUpInput.safeParse(input);
  if (!parsed.success) return { ok: false, message: "Confira os dados do formulário." };
  const { role, account } = parsed.data;

  let stage = "siteUrl";
  try {
    // Só é usado se o projeto exigir confirmação por e-mail; sem confirmação, nenhum e-mail sai.
    const emailRedirectTo = callbackOrLog("auth.signUp", DASHBOARD_ROUTER) ?? undefined;

    stage = "client";
    const supabase = await createClient();
    stage = "signUp";
    const { data, error } = await supabase.auth.signUp({
      email: account.email,
      password: account.password,
      options: {
        emailRedirectTo,
        // Lidos SOMENTE pelo gatilho de cadastro. "admin" é recusado pelo banco.
        data: { role, full_name: account.fullName.trim(), phone: normalizePhone(account.phone) },
      },
    });

    if (error) {
      // Erro do gatilho/constraints ou do envio de e-mail chega como erro genérico: registra
      // os detalhes técnicos no servidor e não vaza nada para a tela.
      if (!expectedSignUpCodes.has(error.code ?? "")) logServerError("auth.signUp", error, { stage, role });
      return { ok: false, code: error.code, message: authErrorMessage(error.code) };
    }
    if (data.session && data.user) {
      // Confirmação de e-mail desativada no projeto: a sessão já está nos cookies desta
      // resposta. Segue direto para o cadastro complementar (papel lido do banco).
      stage = "resolveHome";
      try {
        return { ok: true, redirectTo: await resolveHomePath(supabase, data.user.id) };
      } catch (err) {
        logServerError("auth.signUp", err, { stage, role });
        return { ok: true, redirectTo: DASHBOARD_ROUTER };
      }
    }
    if (!emailRedirectTo) {
      // Confirmação exigida e sem URL pública: o link do e-mail sairia quebrado.
      logServerError("auth.signUp", new Error("Conta criada aguardando confirmação, mas sem URL pública para o link."), { stage: "siteUrl", role });
    }
    // Com confirmação de e-mail ativa, o Supabase responde igual para e-mail novo ou já
    // cadastrado (evita enumeração de contas). A tela pede para checar o e-mail.
    return { ok: true };
  } catch (err) {
    logServerError("auth.signUp", err, { stage, role });
    return { ok: false, message: genericError };
  }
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

  try {
    const emailRedirectTo = callbackOrLog("auth.resend", DASHBOARD_ROUTER);
    if (!emailRedirectTo) return { ok: false, code: "site_url_missing", message: unavailableError };
    const supabase = await createClient();
    const { error } = await supabase.auth.resend({ type: "signup", email: parsed.data.email, options: { emailRedirectTo } });
    if (error && (error.code === "over_email_send_rate_limit" || error.code === "over_request_rate_limit")) {
      return { ok: false, code: error.code, message: authErrorMessage(error.code) };
    }
    if (error) logServerError("auth.resend", error);
  } catch (err) {
    logServerError("auth.resend", err);
    return { ok: false, message: genericError };
  }
  // Resposta neutra: não revela se o e-mail existe ou já foi confirmado.
  return { ok: true, message: "Se houver um cadastro pendente para este e-mail, enviamos um novo link." };
}

export async function requestPasswordResetAction(input: { email: string }): Promise<ActionResult> {
  const parsed = emailSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: "Informe um e-mail válido." };

  try {
    const redirectTo = callbackOrLog("auth.resetPassword", "/redefinir-senha");
    if (!redirectTo) return { ok: false, code: "site_url_missing", message: unavailableError };
    const supabase = await createClient();
    const { error } = await supabase.auth.resetPasswordForEmail(parsed.data.email, { redirectTo });
    if (error && (error.code === "over_email_send_rate_limit" || error.code === "over_request_rate_limit")) {
      return { ok: false, code: error.code, message: authErrorMessage(error.code) };
    }
    if (error) logServerError("auth.resetPassword", error);
  } catch (err) {
    logServerError("auth.resetPassword", err);
    return { ok: false, message: genericError };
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
