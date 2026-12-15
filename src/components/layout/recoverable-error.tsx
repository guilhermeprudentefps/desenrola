"use client";

import { useEffect } from "react";
import { House, LogIn, LogOut, RefreshCw, RotateCcw } from "lucide-react";
import { useOffline } from "next/offline";
import { Button } from "@/components/ui/button";
import { ErrorState } from "@/components/ui/states";

/** Código curto do erro (digest do servidor) para o suporte cruzar com os logs. Nunca a mensagem. */
export function errorDigest(error: unknown): string | undefined {
  if (typeof error === "object" && error !== null && "digest" in error && typeof error.digest === "string") return error.digest;
  return undefined;
}

const linkClasses =
  "inline-flex items-center gap-2 rounded-control px-4 py-2.5 text-sm font-semibold text-ink transition-colors hover:bg-ink/5";

/**
 * Tela de erro com saídas reais: repetir, recarregar a página inteira (descarta o estado do
 * roteador), entrar de novo, sair da conta ou voltar ao início. Os links são navegações
 * completas de propósito: funcionam mesmo se o roteador do cliente estiver num estado ruim.
 */
export function RecoverableError({
  error,
  retry,
  home = "/",
  showSignIn = true,
  showSignOut = false,
}: {
  error: unknown;
  retry: () => void;
  home?: string;
  showSignIn?: boolean;
  showSignOut?: boolean;
}) {
  const offline = useOffline();
  const digest = errorDigest(error);

  useEffect(() => {
    // Só o tipo e o código: a mensagem pode conter dados e já está registrada no servidor.
    console.error("[desenrola] erro ao carregar a página", { name: error instanceof Error ? error.name : typeof error, digest });
  }, [error, digest]);

  return (
    <ErrorState
      title={offline ? "Sem conexão" : "Algo deu errado"}
      description={
        offline
          ? "Assim que a internet voltar, tente de novo. Nada do que você salvou foi perdido."
          : "Não foi possível carregar esta página. Tente novamente; se continuar, recarregue a página ou entre de novo."
      }
      action={
        <div className="flex flex-col items-center gap-3">
          <div className="flex flex-wrap justify-center gap-2">
            <Button onClick={() => retry()}><RotateCcw className="size-4" aria-hidden /> Tentar novamente</Button>
            <Button variant="secondary" onClick={() => window.location.reload()}><RefreshCw className="size-4" aria-hidden /> Recarregar página</Button>
          </div>
          <div className="flex flex-wrap justify-center gap-1">
            <a href={home} className={linkClasses}><House className="size-4" aria-hidden /> Voltar ao início</a>
            {showSignIn && <a href="/entrar" className={linkClasses}><LogIn className="size-4" aria-hidden /> Entrar de novo</a>}
            {showSignOut && (
              <form action="/auth/sair" method="post">
                <button type="submit" className={linkClasses}><LogOut className="size-4" aria-hidden /> Sair da conta</button>
              </form>
            )}
          </div>
          {digest && <p className="text-xs text-muted">Código para o suporte: <span className="font-mono">{digest}</span></p>}
        </div>
      }
    />
  );
}
