import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { LOGIN_ROUTE, safeNextPath } from "@/lib/auth/routes";

const otpTypes: EmailOtpType[] = ["signup", "invite", "magiclink", "recovery", "email_change", "email"];

/**
 * Destino dos links enviados por e-mail (confirmação de cadastro e recuperação de senha).
 * Aceita os dois formatos do Supabase:
 *  - `?code=` (PKCE, modelo de e-mail padrão): exige o mesmo navegador que pediu o link;
 *  - `?token_hash=&type=` (modelo de e-mail customizado): funciona em qualquer aparelho.
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const next = safeNextPath(searchParams.get("next"));
  const isRecovery = next.startsWith("/redefinir-senha");
  const fail = (aviso: string) =>
    NextResponse.redirect(new URL(isRecovery ? `/esqueci-senha?aviso=${aviso}` : `${LOGIN_ROUTE}?aviso=${aviso}`, origin));

  // O Supabase devolve o erro na própria URL (ex.: link expirado ou já usado).
  if (searchParams.get("error") || searchParams.get("error_code")) return fail("link-expirado");

  const supabase = await createClient();
  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;

  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    // Falha típica: link aberto em outro navegador. O e-mail já foi confirmado pelo
    // Supabase nesse caso; basta entrar com a senha.
    if (error) return fail(isRecovery ? "link-expirado" : "confirme-e-entre");
  } else if (tokenHash && type && otpTypes.includes(type)) {
    const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type });
    if (error) return fail("link-expirado");
  } else {
    return fail("link-invalido");
  }

  const response = NextResponse.redirect(new URL(next, origin));
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}
