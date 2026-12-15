"use client";

import { RecoverableError } from "@/components/layout/recoverable-error";

/** Login, cadastro e recuperação: mantém o layout e permite tentar de novo sem perder a página. */
export default function Error({ error, retry }: { error: unknown; retry: () => void }) {
  return <RecoverableError error={error} retry={retry} />;
}
