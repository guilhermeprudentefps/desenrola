"use client";

import { RotateCcw } from "lucide-react";
import { Button, ButtonLink } from "@/components/ui/button";
import { ErrorState } from "@/components/ui/states";
import { useOffline } from "next/offline";

/** Erro dentro de uma área logada: mantém a navegação e oferece nova tentativa (busca os dados de novo). */
export function AreaError({ retry, home }: { retry: () => void; home: string }) {
  const offline = useOffline();
  return (
    <div className="rounded-card border border-line bg-white">
      <ErrorState
        title={offline ? "Sem conexão" : "Não foi possível carregar"}
        description={offline ? "Assim que a internet voltar, tente de novo. Nada do que está na tela foi perdido." : "Pode ser uma instabilidade momentânea. Tente novamente."}
        action={
          <div className="flex flex-wrap justify-center gap-2">
            <Button onClick={() => retry()}><RotateCcw className="size-4" aria-hidden /> Tentar novamente</Button>
            <ButtonLink href={home} variant="ghost">Voltar ao início</ButtonLink>
          </div>
        }
      />
    </div>
  );
}
