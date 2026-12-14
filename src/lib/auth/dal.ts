import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { DASHBOARD_ROUTER, LOGIN_ROUTE, ONBOARDING_ROUTE, type AppRole } from "./routes";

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

export const getSession = cache(async (): Promise<Session | null> => {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  if (error || !data?.claims?.sub) return null;

  const authUserId = data.claims.sub;
  // RLS: o titular só enxerga o próprio perfil, e só com status 'ativo'
  // (private.current_profile_id). Admin enxerga todos, por isso o filtro explícito.
  const { data: row } = await supabase
    .from("profiles")
    .select("id, role, full_name, phone, status")
    .eq("auth_user_id", authUserId)
    .maybeSingle();

  return {
    authUserId,
    email: typeof data.claims.email === "string" ? data.claims.email : null,
    profile: row
      ? { id: row.id, role: row.role, fullName: row.full_name, phone: row.phone, status: row.status }
      : null,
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
export const getOnboardingState = cache(async (profile: Profile) => {
  const supabase = await createClient();
  if (profile.role === "motoboy") {
    const [{ data: courier }, { data: priv }] = await Promise.all([
      supabase.from("courier_profiles").select("user_id").eq("user_id", profile.id).maybeSingle(),
      supabase.from("courier_private").select("user_id").eq("user_id", profile.id).maybeSingle(),
    ]);
    return { complete: Boolean(courier && priv), hasCourierProfile: Boolean(courier) };
  }
  if (profile.role === "lojista") {
    const { data: stores } = await supabase.rpc("list_my_stores").select("id").limit(1);
    return { complete: (stores?.length ?? 0) > 0, hasCourierProfile: false };
  }
  return { complete: true, hasCourierProfile: false };
});

/**
 * Exige um papel específico (lido do banco). Papel diferente volta para o roteador do painel;
 * cadastro incompleto vai para o onboarding.
 */
export async function requireRole(role: AppRole) {
  const session = await requireProfile();
  if (session.profile.role !== role) redirect(DASHBOARD_ROUTER);
  if (role !== "admin") {
    const onboarding = await getOnboardingState(session.profile);
    if (!onboarding.complete) redirect(ONBOARDING_ROUTE);
  }
  return session;
}
