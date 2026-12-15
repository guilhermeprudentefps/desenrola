"use client";

import { RecoverableError } from "@/components/layout/recoverable-error";

/** Roteador do painel e cadastro complementar (logo após o login): repetir, recarregar ou sair. */
export default function Error({ error, retry }: { error: unknown; retry: () => void }) {
  return <RecoverableError error={error} retry={retry} home="/painel" showSignIn={false} showSignOut />;
}
