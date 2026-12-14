"use client";

import { RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ErrorState } from "@/components/ui/states";

export default function Error({ retry }: { error: Error & { digest?: string }; retry: () => void }) {
  return (
    <main className="flex flex-1 items-center justify-center p-6">
      <ErrorState
        title="Algo deu errado"
        description="Não foi possível carregar esta página. Tente novamente."
        action={<Button onClick={() => retry()}><RotateCcw className="size-4" aria-hidden /> Tentar novamente</Button>}
      />
    </main>
  );
}
