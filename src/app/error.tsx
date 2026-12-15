"use client";

import { RecoverableError } from "@/components/layout/recoverable-error";

/** Erros fora das áreas logadas (e de layouts das áreas). Oferece saídas além de repetir. */
export default function Error({ error, retry }: { error: unknown; retry: () => void }) {
  return (
    <main className="flex flex-1 items-center justify-center p-6">
      <RecoverableError error={error} retry={retry} showSignOut />
    </main>
  );
}
