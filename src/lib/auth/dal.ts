import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { logServerError } from "@/lib/observability/log";
import { DASHBOARD_ROUTER, LOGIN_ROUTE, ONBOARDING_ROUTE, activeSessionUrl, roleHome, type AppRole } from "./routes";

type ServerClient = Awaited<ReturnType<typeof createClient>>;

/**
 * Camada de acesso a dados da autenticação (Data Access Layer).
 * Fonte da verdade do papel: `public.profiles.role` lido com a sessão do usuário (RLS),
 * NUNCA o user_metadata (editável pelo próprio usuário).
 * Sem `use cache`: o resultado depende do cookie e precisa refletir logout/suspensão na hora.
 * `cache()` do React só deduplica dentro de uma mesma renderização.
 */
export type Profile = {
  id: string;
  role: AppRole;
  fullName: string;
  phone: string | null;
  status: "ativo" | "suspenso" | "exclusao_pendente" | "excluido";
};

export type Session = {
  authUserId: string;
  email: string | null;
  /** `null` quando não há perfil acessível (sem papel, conta suspensa ou em exclusão). */
  profile: Profile | null;
};

/** Perfil do titular da sessão. Erro de consulta é lançado (tela de erro com nova tentativa), não vira "sem perfil". */
async function loadProfile(supabase: ServerClient, authUserId: string): Promise<Profile | null> {
  // RLS: o titular só enxerga o próprio perfil, e só com status 'ativo'
  // (private.current_profile_id). Admin enxerga todos, por isso o filtro explícito.
  const { data: row, error } = await supabase
    .from("profiles")
    .select("id, role, full_name, phone, status")
    .eq("auth_user_id", authUserId)
    .maybeSingle();
  if (error) {
    logServerError("dal.profile", error);
    throw new Error("Falha ao carregar o perfil da sessão.");
  }
  return row ? { id: row.id, role: row.role, fullName: row.full_name, phone: row.phone, status: row.status } : null;
}

export const getSession = cache(async (): Promise<Session | null> => {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  if (error || !data?.claims?.sub) {
    // Sem sessão é o caso normal; outros erros (rede, chave de assinatura) ficam registrados.
    if (error && error.name !== "AuthSessionMissingError") logServerError("dal.getClaims", error);
    return null;
  }

  const authUserId = data.claims.sub;
  return {
    authUserId,
    email: typeof data.claims.email === "string" ? data.claims.email : null,
    profile: await loadProfile(supabase, authUserId),
  };
});

/** Exige sessão; sem sessão vai para o login. */
export async function requireSession(next?: string) {
  const session = await getSession();
  if (!session) redirect(next ? `${LOGIN_ROUTE}?next=${encodeURIComponent(next)}` : LOGIN_ROUTE);
  return session;
}

/** Exige sessão com perfil ativo. */
export async function requireProfile() {
  const session = await requireSession();
  if (!session.profile || session.profile.status !== "ativo") redirect(DASHBOARD_ROUTER);
  return { ...session, profile: session.profile };
}

/** Situação do cadastro complementar (perfil profissional ou primeira loja). */
async function onboardingStateWith(supabase: ServerClient, profile: Profile) {
  if (profile.role === "motoboy") {
    const [courier, priv] = await Promise.all([
      supabase.from("courier_profiles").select("user_id").eq("user_id", profile.id).maybeSingle(),
      supabase.from("courier_private").select("user_id").eq("user_id", profile.id).maybeSingle(),
    ]);
    const error = courier.error ?? priv.error;
    if (error) {
      logServerError("dal.onboarding.motoboy", error);
      throw new Error("Falha ao verificar o cadastro do motoboy.");
    }
    return { complete: Boolean(courier.data && priv.data), hasCourierProfile: Boolean(courier.data) };
  }
  if (profile.role === "lojista") {
    const { data: stores, error } = await supabase.rpc("list_my_stores").select("id").limit(1);
    if (error) {
      logServerError("dal.onboarding.lojista", error);
      throw new Error("Falha ao verificar as lojas do lojista.");
    }
    return { complete: (stores?.length ?? 0) > 0, hasCourierProfile: false };
  }
  return { complete: true, hasCourierProfile: false };
}

export const getOnboardingState = cache(async (profile: Profile) => onboardingStateWith(await createClient(), profile));

/**
 * Destino depois do login, decidido com o papel REAL (banco) e o cadastro complementar.
 * Recebe o cliente que acabou de autenticar (a sessão nova ainda não veio do navegador).
 * Sem perfil ativo, devolve o roteador do painel, que explica a situação ao usuário.
 */
export async function resolveHomePath(supabase: ServerClient, authUserId: string): Promise<string> {
  const profile = await loadProfile(supabase, authUserId);
  if (!profile || profile.status !== "ativo") return DASHBOARD_ROUTER;
  if (profile.role === "admin") return roleHome.admin;
  const onboarding = await onboardingStateWith(supabase, profile);
  return onboarding.complete ? roleHome[profile.role] : ONBOARDING_ROUTE;
}

/**
 * Exige um papel específico (lido do banco). Papel diferente volta para o roteador do painel;
 * cadastro incompleto vai para o onboarding.
 */
export async function requireRole(role: AppRole) {
  const session = await requireProfile();
  // Área de outro perfil: o painel explica que cada conta tem um único perfil.
  if (session.profile.role !== role) redirect(activeSessionUrl(role));
  if (role !== "admin") {
    const onboarding = await getOnboardingState(session.profile);
    if (!onboarding.complete) redirect(ONBOARDING_ROUTE);
  }
  return session;
}
