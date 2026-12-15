"use client";

import { RecoverableError } from "./recoverable-error";

/** Erro dentro de uma área logada: mantém a navegação e oferece repetir, recarregar, voltar ou sair. */
export function AreaError({ error, retry, home }: { error: unknown; retry: () => void; home: string }) {
  return (
    <div className="rounded-card border border-line bg-white">
      <RecoverableError error={error} retry={retry} home={home} showSignIn={false} showSignOut />
    </div>
  );
}
